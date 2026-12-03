// Phase 5 (AGENTS.md section 7b + 11): report a match. REPORTS_TO_HIDE reports against the same
// entry set findable = false automatically, pending review.
import type { VercelRequest, VercelResponse } from "@vercel/node";
import { z } from "zod";
import { REPORTS_TO_HIDE } from "../shared/config.js";
import { sql } from "./_lib/db.js";
import { entryIdForToken, tokenFromRequest } from "./_lib/auth.js";
import { checkRateLimit, clientIp } from "./_lib/rateLimit.js";
import { safeHandler } from "./_lib/safeHandler.js";

const bodySchema = z.object({ matchId: z.string().uuid(), reason: z.string().max(500).optional() });

async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") {
    res.status(405).json({ ok: false, reason: "Use POST." });
    return;
  }
  if (!(await checkRateLimit("report", clientIp(req.headers), 20, "1 h"))) {
    res.status(429).json({ ok: false, reason: "Too many reports from this IP. Try again later." });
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

  await sql`insert into reports (match_id, reported_by, reason) values (${parsed.data.matchId}, ${entryId}, ${parsed.data.reason ?? null})`;
  const updated = (await sql`
    update entries set report_count = report_count + 1 where id = ${otherId} returning report_count
  `) as { report_count: number }[];

  if ((updated[0]?.report_count ?? 0) >= REPORTS_TO_HIDE) {
    await sql`update entries set findable = false where id = ${otherId}`;
  }

  res.status(200).json({ ok: true });
}

export default safeHandler(handler);
