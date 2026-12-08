
import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import { Pool } from "pg";
import {
  randomUUID,
  timingSafeEqual
} from "node:crypto";
import { z } from "zod";

import {
  generateApiKey,
  authenticateApiKey
} from "./api-keys";
import { createWebhookRouter } from "./webhooks";

const app = express();
const port = Number(process.env.PORT || 4000);

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: {
    rejectUnauthorized: false
  },
  max: 5,
  connectionTimeoutMillis: 10000
});

const merchantId = process.env.PAYNEX_SANDBOX_MERCHANT_ID;

const requireApiKey = authenticateApiKey(pool);

app.use(helmet());
app.use(cors({
  origin: process.env.WEB_ORIGIN || "http://localhost:3000"
}));
app.use(express.json({ limit: "32kb" }));

const paymentSchema = z.object({
  amount: z.number().int().positive().max(100_000_000),
  currency: z.literal("IDR").default("IDR"),
  description: z.string().trim().min(2).max(120),
  customer: z.object({
    name: z.string().trim().min(1).max(80),
    email: z.string().email().max(160)
  })
});

function mapTransaction(row: any) {
  return {
    id: row.provider_reference,
    description: row.description,
    customer: row.customer_name,
    email: row.customer_email,
    amount: Number(row.amount),
    currency: "IDR" as const,
    status: row.status,
    createdAt: new Date(row.created_at).toISOString()
  };
}

function isAdminRequest(req: express.Request): boolean {
  const expected = process.env.PAYNEX_ADMIN_TOKEN;
  const supplied = req.header("x-admin-token") || "";

  if (!expected || !supplied) return false;

  const a = Buffer.from(expected);
  const b = Buffer.from(supplied);

  return a.length === b.length && timingSafeEqual(a, b);
}

// HEALTH CHECK
app.get("/health", async (_req, res) => {
  try {
    await pool.query("SELECT 1");

    return res.json({
      ok: true,
      service: "paynex-sandbox-api",
      mode: "sandbox",
      database: "connected"
    });
  } catch (error) {
    console.error("Database health error:", error);

    return res.status(503).json({
      ok: false,
      service: "paynex-sandbox-api",
      database: "disconnected"
    });
  }
});

// LIST TRANSACTIONS - API KEY REQUIRED
app.get("/v1/transactions", requireApiKey, async (_req, res) => {
  try {
    const result = await pool.query(
      `SELECT provider_reference, description, customer_name,
       customer_email, amount, currency, status, created_at
       FROM transactions
       WHERE merchant_id = $1
       ORDER BY created_at DESC`,
      [res.locals.merchantId]
    );

    return res.json({
      data: result.rows.map(mapTransaction)
    });
  } catch (error) {
    console.error("List transactions error:", error);

    return res.status(500).json({
      error: "DATABASE_ERROR"
    });
  }
});

// CREATE PAYMENT - API KEY REQUIRED
app.post("/v1/payments", requireApiKey, async (req, res) => {
  const parsed = paymentSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({
      error: "INVALID_REQUEST",
      details: parsed.error.flatten()
    });
  }

  const paymentId = `pnx_${randomUUID().replaceAll("-", "").slice(0, 16)}`;

  try {
    const result = await pool.query(
      `INSERT INTO transactions (
        merchant_id, provider_reference, amount, currency,
        status, description, customer_name, customer_email
      )
      VALUES ($1, $2, $3, 'IDR', 'pending', $4, $5, $6)
      RETURNING provider_reference, description, customer_name,
      customer_email, amount, currency, status, created_at`,
      [
        res.locals.merchantId,
        paymentId,
        parsed.data.amount,
        parsed.data.description,
        parsed.data.customer.name,
        parsed.data.customer.email
      ]
    );

    const tx = mapTransaction(result.rows[0]);

    return res.status(201).json({
      message: "Sandbox payment created",
      data: tx,
      next_action: {
        type: "sandbox_settlement",
        url: `/v1/sandbox/transactions/${tx.id}/settle`
      },
      notice: "Simulation only. No real payment has been initiated."
    });
  } catch (error) {
    console.error("Create payment error:", error);

    return res.status(500).json({
      error: "DATABASE_ERROR"
    });
  }
});

// SANDBOX SETTLEMENT - API KEY REQUIRED
app.post(
  "/v1/sandbox/transactions/:id/settle",
  requireApiKey,
  async (req, res) => {
    try {
      const result = await pool.query(
        `UPDATE transactions
         SET status = 'success', updated_at = NOW()
         WHERE provider_reference = $1
         AND merchant_id = $2
         AND status = 'pending'
         RETURNING provider_reference, description, customer_name,
         customer_email, amount, currency, status, created_at`,
        [req.params.id, res.locals.merchantId]
      );

      if (result.rowCount === 0) {
        const existing = await pool.query(
          `SELECT provider_reference, description, customer_name,
           customer_email, amount, currency, status, created_at
           FROM transactions
           WHERE provider_reference = $1
           AND merchant_id = $2`,
          [req.params.id, res.locals.merchantId]
        );

        if (existing.rowCount === 0) {
          return res.status(404).json({
            error: "TRANSACTION_NOT_FOUND"
          });
        }

        return res.status(409).json({
          error: "TRANSACTION_NOT_PENDING",
          data: mapTransaction(existing.rows[0])
        });
      }

      return res.json({
        message: "Sandbox transaction settled",
        data: mapTransaction(result.rows[0]),
        notice: "No real funds moved."
      });
    } catch (error) {
      console.error("Settlement error:", error);

      return res.status(500).json({
        error: "DATABASE_ERROR"
      });
    }
  }
);

// CREATE API KEY - ADMIN ONLY
app.post("/v1/keys", async (req, res) => {
  if (!isAdminRequest(req)) {
    return res.status(401).json({
      error: "ADMIN_UNAUTHORIZED"
    });
  }

  if (!merchantId) {
    return res.status(503).json({
      error: "MERCHANT_NOT_CONFIGURED"
    });
  }

  const name =
    typeof req.body?.name === "string"
      ? req.body.name.trim()
      : "Default API Key";

  if (!name || name.length > 80) {
    return res.status(400).json({
      error: "INVALID_KEY_NAME"
    });
  }

  if (
    req.body?.environment &&
    req.body.environment !== "test"
  ) {
    return res.status(400).json({
      error: "LIVE_ENVIRONMENT_NOT_AVAILABLE"
    });
  }

  try {
    const key = generateApiKey("test");

    const result = await pool.query(
      `INSERT INTO api_keys (
        merchant_id, public_key, key_prefix,
        secret_hash, environment, name
      )
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING id, public_key, key_prefix,
      environment, name, created_at`,
      [
        merchantId,
        key.publicKey,
        key.keyPrefix,
        key.secretHash,
        key.environment,
        name
      ]
    );

    return res.status(201).json({
      message: "API key created",
      data: {
        ...result.rows[0],
        secret_key: key.secretKey
      },
      warning: "Store your secret key securely. It will not be shown again."
    });
  } catch (error) {
    console.error("Create API key error:", error);

    return res.status(500).json({
      error: "API_KEY_CREATE_FAILED"
    });
  }
});

// LIST API KEYS - ADMIN ONLY
app.get("/v1/keys", async (req, res) => {
  if (!isAdminRequest(req)) {
    return res.status(401).json({
      error: "ADMIN_UNAUTHORIZED"
    });
  }

  if (!merchantId) {
    return res.status(503).json({
      error: "MERCHANT_NOT_CONFIGURED"
    });
  }

  try {
    const result = await pool.query(
      `SELECT id, public_key, key_prefix,
       environment, name, created_at, last_used_at, revoked_at
       FROM api_keys
       WHERE merchant_id = $1
       ORDER BY created_at DESC`,
      [merchantId]
    );

    return res.json({
      data: result.rows
    });
  } catch (error) {
    console.error("List API keys error:", error);

    return res.status(500).json({
      error: "API_KEY_LIST_FAILED"
    });
  }
});

// REVOKE API KEY - ADMIN ONLY
app.delete("/v1/keys/:id", async (req, res) => {
  if (!isAdminRequest(req)) {
    return res.status(401).json({
      error: "ADMIN_UNAUTHORIZED"
    });
  }

  if (!merchantId) {
    return res.status(503).json({
      error: "MERCHANT_NOT_CONFIGURED"
    });
  }

  try {
    const result = await pool.query(
      `UPDATE api_keys
       SET revoked_at = NOW()
       WHERE id = $1
       AND merchant_id = $2
       AND revoked_at IS NULL
       RETURNING id`,
      [req.params.id, merchantId]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({
        error: "API_KEY_NOT_FOUND"
      });
    }

    return res.json({
      message: "API key revoked"
    });
  } catch (error) {
    console.error("Revoke API key error:", error);

    return res.status(500).json({
      error: "API_KEY_REVOKE_FAILED"
    });
  }
});

app.use("/v1/webhooks", createWebhookRouter(pool));

// 404
app.use((_req, res) => {
  return res.status(404).json({
    error: "NOT_FOUND"
  });
});

app.listen(port, () => {
  console.log(
    `PAYNEX sandbox API listening on http://localhost:${port}`
  );
});
