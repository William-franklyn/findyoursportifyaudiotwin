// Phase 5 (AGENTS.md section 7b): block a person. Closes the chat for this match and records
// the block.
import type { VercelRequest, VercelResponse } from "@vercel/node";
import { z } from "zod";
import { sql } from "./_lib/db.js";
import { entryIdForToken, tokenFromRequest } from "./_lib/auth.js";
import { safeHandler } from "./_lib/safeHandler.js";

const bodySchema = z.object({ matchId: z.string().uuid() });

async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") {
    res.status(405).json({ ok: false, reason: "Use POST." });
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
  const parsed = bodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ ok: false, reason: "Missing matchId." });
    return;
  }

  const rows = (await sql`
    select entry_a, entry_b from matches where id = ${parsed.data.matchId} and (entry_a = ${entryId} or entry_b = ${entryId})
  `) as { entry_a: string; entry_b: string }[];
  const match = rows[0];
  if (!match) {
    res.status(404).json({ ok: false, reason: "That match doesn't exist." });
    return;
  }
  const otherId = match.entry_a === entryId ? match.entry_b : match.entry_a;

  await sql`update matches set chat_closed = true where id = ${parsed.data.matchId}`;
  await sql`insert into blocks (blocker, blocked) values (${entryId}, ${otherId}) on conflict do nothing`;

  res.status(200).json({ ok: true });
}

export default safeHandler(handler);
