import { createCipheriv, createDecipheriv, createHash, hkdfSync, randomBytes } from "node:crypto";

/**
 * Invitation tokens. The database keeps the token's hash, to find the
 * invitation from a link, and the token encrypted (AES-256-GCM, key derived
 * from AUTH_SECRET), so admins can copy a pending link again. A copy of the
 * database alone reveals no link.
 */

const VERSION = "v1";

function key(): Buffer | null {
  const secret = process.env.AUTH_SECRET;
  if (!secret) return null;
  return Buffer.from(hkdfSync("sha256", secret, "", "ec-viagens invitation link", 32));
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** The token encrypted for storage, or null without AUTH_SECRET. */
export function sealToken(token: string): string | null {
  const secret = key();
  if (!secret) return null;
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", secret, iv);
  const ciphertext = Buffer.concat([cipher.update(token, "utf8"), cipher.final()]);
  return [VERSION, iv, cipher.getAuthTag(), ciphertext].map((part) =>
    typeof part === "string" ? part : part.toString("base64url")).join(".");
}

/** The token back, or null when it cannot be read (e.g. AUTH_SECRET changed). */
export function openToken(sealed: string | null): string | null {
  const secret = key();
  const [version, iv, tag, ciphertext] = sealed?.split(".") ?? [];
  if (!secret || version !== VERSION || !iv || !tag || !ciphertext) return null;
  try {
    const decipher = createDecipheriv("aes-256-gcm", secret, Buffer.from(iv, "base64url"));
    decipher.setAuthTag(Buffer.from(tag, "base64url"));
    const token = Buffer.concat([decipher.update(Buffer.from(ciphertext, "base64url")), decipher.final()]).toString("utf8");
    return /^[a-f0-9]{64}$/.test(token) ? token : null;
  } catch {
    return null;
  }
}

/** A new token with what the database keeps of it. */
export function newInvitationToken() {
  const token = randomBytes(32).toString("hex");
  return { token, tokenHash: hashToken(token), tokenCiphertext: sealToken(token) };
}

/** The invitation's address, or null when NEXT_PUBLIC_APP_URL is not set. */
export function invitationUrl(token: string): string | null {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL;
  return baseUrl ? new URL(`/invite/${token}`, baseUrl).toString() : null;
}
