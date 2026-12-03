// Phase 3: delete your entry, and its matches and messages, immediately (AGENTS.md section 7).
import type { VercelRequest, VercelResponse } from "@vercel/node";
import { sql } from "./_lib/db.js";
import { entryIdForToken, tokenFromRequest } from "./_lib/auth.js";
import { safeHandler } from "./_lib/safeHandler.js";

async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST" && req.method !== "DELETE") {
    res.status(405).json({ ok: false, reason: "Use POST or DELETE." });
    return;
  }
  const token = tokenFromRequest(req);
  if (!token) {
    res.status(401).json({ ok: false, reason: "Missing manage link." });
    return;
  }
  const entryId = await entryIdForToken(token);
  if (!entryId) {
    res.status(404).json({ ok: false, reason: "That manage link no longer works." });
    return;
  }

  // The foreign keys in db/schema.sql cascade: this also removes the entry's matches, messages
  // and blocks. No screenshots to delete, because none were ever stored.
  await sql`delete from entries where id = ${entryId}`;
  res.status(200).json({ ok: true });
}

export default safeHandler(handler);
