
import {
  createHmac,
  randomBytes,
  timingSafeEqual
} from "node:crypto";

import type {
  Request,
  Response,
  NextFunction
} from "express";

import type { Pool } from "pg";

type Environment = "test" | "live";

export function generateApiKey(environment: Environment = "test") {
  const publicKey =
    `pk_${environment}_${randomBytes(18).toString("base64url")}`;

  const secretKey =
    `sk_${environment}_${randomBytes(32).toString("base64url")}`;

  return {
    publicKey,
    secretKey,
    keyPrefix: secretKey.slice(0, 24),
    secretHash: hashSecret(secretKey),
    environment
  };
}

export function hashSecret(secret: string): string {
  const pepper = process.env.PAYNEX_API_KEY_PEPPER;

  if (!pepper || pepper.length < 32) {
    throw new Error("API_KEY_PEPPER_NOT_CONFIGURED");
  }

  return createHmac("sha256", pepper)
    .update(secret)
    .digest("hex");
}

function safeCompare(a: string, b: string): boolean {
  const first = Buffer.from(a);
  const second = Buffer.from(b);

  if (first.length !== second.length) return false;

  return timingSafeEqual(first, second);
}

function getBearerToken(req: Request): string | null {
  const authorization = req.headers.authorization;

  if (!authorization?.startsWith("Bearer ")) {
    return null;
  }

  return authorization.slice(7).trim() || null;
}

export function authenticateApiKey(pool: Pool) {
  return async (
    req: Request,
    res: Response,
    next: NextFunction
  ) => {
    const secret = getBearerToken(req);

    if (!secret) {
      return res.status(401).json({
        error: "API_KEY_REQUIRED"
      });
    }

    const environment: Environment | null =
      secret.startsWith("sk_test_") ? "test" :
      secret.startsWith("sk_live_") ? "live" :
      null;

    if (!environment) {
      return res.status(401).json({
        error: "INVALID_API_KEY"
      });
    }

    try {
      const result = await pool.query(
        `SELECT id, merchant_id, secret_hash
         FROM api_keys
         WHERE key_prefix = $1
         AND environment = $2
         AND revoked_at IS NULL
         LIMIT 1`,
        [secret.slice(0, 24), environment]
      );

      if (result.rowCount === 0) {
        return res.status(401).json({
          error: "INVALID_API_KEY"
        });
      }

      const key = result.rows[0];
      const suppliedHash = hashSecret(secret);

      if (!safeCompare(suppliedHash, key.secret_hash)) {
        return res.status(401).json({
          error: "INVALID_API_KEY"
        });
      }

      await pool.query(
        `UPDATE api_keys
         SET last_used_at = NOW()
         WHERE id = $1`,
        [key.id]
      );

      res.locals.merchantId = key.merchant_id;
      res.locals.apiKeyId = key.id;
      res.locals.environment = environment;

      return next();
    } catch (error) {
      console.error("API authentication error:", error);

      return res.status(500).json({
        error: "AUTHENTICATION_ERROR"
      });
    }
  };
}

