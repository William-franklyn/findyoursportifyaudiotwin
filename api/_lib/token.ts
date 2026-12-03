// Phase 3: the private "manage" link. A random token is handed to the owner once, and only its
// SHA-256 hash is ever stored (AGENTS.md section 6), so a leaked database can't be used to
// manage anyone's entry or chat.
import { randomBytes, createHash } from "crypto";

export function generateManageToken(): string {
  return randomBytes(24).toString("base64url");
}

export function hashManageToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
