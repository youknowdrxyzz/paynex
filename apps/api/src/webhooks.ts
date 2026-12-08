import { Router } from "express";
import type { Pool } from "pg";
import { z } from "zod";

import {
  generateWebhookSecret,
  encryptWebhookSecret
} from "./webhook-utils";

import { authenticateApiKey } from "./api-keys";

export function createWebhookRouter(pool: Pool) {
  const router = Router();

  router.use(authenticateApiKey(pool));

  const createSchema = z.object({
    url: z.string().url().max(2048).refine(
      (value) => {
        try {
          return new URL(value).protocol === "https:";
        } catch {
          return false;
        }
      },
      "Webhook URL must use HTTPS"
    )
  });

  // CREATE WEBHOOK
  router.post("/", async (req, res) => {
    const parsed = createSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        error: "INVALID_WEBHOOK_URL",
        details: parsed.error.flatten()
      });
    }

    try {
      const secret = generateWebhookSecret();
      const encryptedSecret = encryptWebhookSecret(secret);

      const result = await pool.query(
        `INSERT INTO webhook_endpoints (
          merchant_id, url, secret
        )
        VALUES ($1, $2, $3)
        RETURNING id, url, enabled, created_at`,
        [
          res.locals.merchantId,
          parsed.data.url,
          encryptedSecret
        ]
      );

      return res.status(201).json({
        message: "Webhook endpoint created",
        data: {
          ...result.rows[0],
          secret
        },
        warning: "Save this secret securely. It will not be shown again."
      });
    } catch (error) {
      console.error("Create webhook error:", error);

      return res.status(500).json({
        error: "WEBHOOK_CREATE_FAILED"
      });
    }
  });

  // LIST WEBHOOKS
  router.get("/", async (_req, res) => {
    try {
      const result = await pool.query(
        `SELECT id, url, enabled, created_at
         FROM webhook_endpoints
         WHERE merchant_id = $1
         ORDER BY created_at DESC`,
        [res.locals.merchantId]
      );

      return res.json({
        data: result.rows
      });
    } catch (error) {
      console.error("List webhooks error:", error);

      return res.status(500).json({
        error: "WEBHOOK_LIST_FAILED"
      });
    }
  });

  // WEBHOOK DELIVERY HISTORY
  router.get("/deliveries", async (_req, res) => {
    try {
      const result = await pool.query(
        `SELECT id, endpoint_id, transaction_id, event,
         status, attempts, response_code, last_error,
         next_retry_at, created_at, delivered_at
         FROM webhook_deliveries
         WHERE merchant_id = $1
         ORDER BY created_at DESC
         LIMIT 100`,
        [res.locals.merchantId]
      );

      return res.json({
        data: result.rows
      });
    } catch (error) {
      console.error("List webhook deliveries error:", error);

      return res.status(500).json({
        error: "WEBHOOK_DELIVERIES_FAILED"
      });
    }
  });

  // DISABLE WEBHOOK
  router.delete("/:id", async (req, res) => {
    const id = z.string().uuid().safeParse(req.params.id);

    if (!id.success) {
      return res.status(400).json({
        error: "INVALID_WEBHOOK_ID"
      });
    }

    try {
      const result = await pool.query(
        `UPDATE webhook_endpoints
         SET enabled = FALSE
         WHERE id = $1
         AND merchant_id = $2
         AND enabled = TRUE
         RETURNING id`,
        [id.data, res.locals.merchantId]
      );

      if (result.rowCount === 0) {
        return res.status(404).json({
          error: "WEBHOOK_NOT_FOUND"
        });
      }

      return res.json({
        message: "Webhook endpoint disabled"
      });
    } catch (error) {
      console.error("Disable webhook error:", error);

      return res.status(500).json({
        error: "WEBHOOK_DISABLE_FAILED"
      });
    }
  });

  return router;
}
