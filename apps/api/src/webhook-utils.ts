import {
  createHash,
  createCipheriv,
  createDecipheriv,
  createHmac,
  randomBytes
} from "node:crypto";

function getEncryptionKey(): Buffer {
  const masterSecret = process.env.PAYNEX_WEBHOOK_SECRET;

  if (!masterSecret || masterSecret.length < 32) {
    throw new Error("WEBHOOK_SECRET_NOT_CONFIGURED");
  }

  return createHash("sha256")
    .update(masterSecret)
    .digest();
}

export function generateWebhookSecret(): string {
  return `whsec_${randomBytes(32).toString("base64url")}`;
}

export function encryptWebhookSecret(secret: string): string {
  const key = getEncryptionKey();
  const iv = randomBytes(12);

  const cipher = createCipheriv("aes-256-gcm", key, iv);

  const encrypted = Buffer.concat([
    cipher.update(secret, "utf8"),
    cipher.final()
  ]);

  const tag = cipher.getAuthTag();

  return [
    "v1",
    iv.toString("base64url"),
    tag.toString("base64url"),
    encrypted.toString("base64url")
  ].join(".");
}

export function decryptWebhookSecret(value: string): string {
  const [version, ivValue, tagValue, encryptedValue] = value.split(".");

  if (
    version !== "v1" ||
    !ivValue ||
    !tagValue ||
    !encryptedValue
  ) {
    throw new Error("INVALID_ENCRYPTED_WEBHOOK_SECRET");
  }

  const decipher = createDecipheriv(
    "aes-256-gcm",
    getEncryptionKey(),
    Buffer.from(ivValue, "base64url")
  );

  decipher.setAuthTag(Buffer.from(tagValue, "base64url"));

  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(encryptedValue, "base64url")),
    decipher.final()
  ]);

  return decrypted.toString("utf8");
}

export function signWebhookPayload(
  payload: string,
  secret: string
): string {
  const signature = createHmac("sha256", secret)
    .update(payload)
    .digest("hex");

  return `sha256=${signature}`;
}
