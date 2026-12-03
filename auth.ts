// Phase 3: looks up the entry behind a private manage-link token (AGENTS.md section 6). The
// token itself travels in an Authorization header, never in a URL, so it can't end up in a
// server access log the way a query string could.
import type { VercelRequest } from "@vercel/node";
import { sql } from "./db.js";
import { hashManageToken } from "./token.js";

export function tokenFromRequest(req: VercelRequest): string | null {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) return null;
  const token = header.slice("Bearer ".length).trim();
  return token.length > 0 ? token : null;
}

export async function entryIdForToken(token: string): Promise<string | null> {
  const hash = hashManageToken(token);
  const rows = (await sql`select id from entries where manage_token_hash = ${hash}`) as { id: string }[];
  return rows[0]?.id ?? null;
}
