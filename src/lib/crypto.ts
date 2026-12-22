// lib/crypto.ts  (replaces the earlier version; adds buffer encryption for ID images)
// Create a key once:   openssl rand -base64 32
// Put it in KYC_ENCRYPTION_KEY on your server. Back it up somewhere safe. If you lose it, the
// encrypted data can't be read again. Never commit it.
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

function key() {
  const k = Buffer.from(process.env.KYC_ENCRYPTION_KEY ?? "", "base64");
  if (k.length !== 32)
    throw new Error("KYC_ENCRYPTION_KEY must be 32 bytes, base64-encoded.");
  return k;
}

/** AES-256-GCM. Output layout: iv (12 bytes) | auth tag (16 bytes) | ciphertext */
export function encryptBuffer(plain: Buffer): Buffer {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(), iv);
  const enc = Buffer.concat([c.update(plain), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), enc]);
}

export function decryptBuffer(payload: Buffer): Buffer {
  const d = createDecipheriv("aes-256-gcm", key(), payload.subarray(0, 12));
  d.setAuthTag(payload.subarray(12, 28));
  return Buffer.concat([d.update(payload.subarray(28)), d.final()]);
}

export const encryptText = (s: string) =>
  encryptBuffer(Buffer.from(s, "utf8")).toString("base64");
export const decryptText = (s: string) =>
  decryptBuffer(Buffer.from(s, "base64")).toString("utf8");
