// Phase 5 (AGENTS.md section 6): scheduled job, deletes entries older than RETENTION_DAYS. Runs
// on Vercel Cron (vercel.json) or can be called from a GitHub Actions workflow instead; either
// way the caller must send Authorization: Bearer $CRON_SECRET (Vercel's Cron sends this
// automatically when CRON_SECRET is set as an env var).
import type { VercelRequest, VercelResponse } from "@vercel/node";
import { RETENTION_DAYS } from "../shared/config.js";
import { sql } from "./_lib/db.js";
import { safeHandler } from "./_lib/safeHandler.js";

async function handler(req: VercelRequest, res: VercelResponse) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.authorization !== `Bearer ${secret}`) {
    res.status(401).json({ ok: false, reason: "Unauthorized." });
    return;
  }

  // Computed in JS, not interpolated into a SQL string literal, so it is a normal bound
  // parameter rather than text pasted inside `interval '...'`.
  const cutoff = new Date(Date.now() - RETENTION_DAYS * 24 * 60 * 60 * 1000).toISOString();
  const deleted = (await sql`delete from entries where created_at < ${cutoff} returning id`) as { id: string }[];

  res.status(200).json({ ok: true, deleted: deleted.length });
}

export default safeHandler(handler);
