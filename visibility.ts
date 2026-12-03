// Phase 3: "Stop being findable" / "Be findable again" (AGENTS.md section 7). The entry stops
// showing up as a candidate for new uploaders but is kept, and any existing matches or chats
// are unaffected.
import type { VercelRequest, VercelResponse } from "@vercel/node";
import { z } from "zod";
import { sql } from "./_lib/db.js";
import { entryIdForToken, tokenFromRequest } from "./_lib/auth.js";
import { safeHandler } from "./_lib/safeHandler.js";

const bodySchema = z.object({ findable: z.boolean() });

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
    res.status(400).json({ ok: false, reason: "Missing 'findable'." });
    return;
  }

  await sql`update entries set findable = ${parsed.data.findable} where id = ${entryId}`;
  res.status(200).json({ ok: true, findable: parsed.data.findable });
}

export default safeHandler(handler);
