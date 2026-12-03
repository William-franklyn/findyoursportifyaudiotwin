// Phase 5 (AGENTS.md section 7b): backs the /admin review page.
//
// Note for the owner: this file wasn't in AGENTS.md's original api/ list, but section 7b asks
// for "a simple review page for the owner (/admin...) with Hide and Restore buttons", which
// needs something to call. Added it rather than shipping a page with nothing behind it.
import type { VercelRequest, VercelResponse } from "@vercel/node";
import { z } from "zod";
import { sql } from "./_lib/db.js";
import { isAdminAuthorized } from "./_lib/admin.js";
import { safeHandler } from "./_lib/safeHandler.js";

const actionSchema = z.object({ entryId: z.string().uuid(), findable: z.boolean() });

async function handler(req: VercelRequest, res: VercelResponse) {
  if (!isAdminAuthorized(req)) {
    res.status(401).json({ ok: false, reason: "Unauthorized." });
    return;
  }

  if (req.method === "GET") {
    const flaggedEntries = await sql`
      select id, twin_city, twin_country, findable, report_count, strikes, created_at
      from entries
      where report_count > 0 or strikes > 0 or not findable
      order by created_at desc
      limit 200
    `;
    const reports = await sql`
      select r.id, r.created_at, r.reason, r.match_id, r.reported_by, m.entry_a, m.entry_b
      from reports r
      join matches m on m.id = r.match_id
      order by r.created_at desc
      limit 200
    `;
    const flaggedMessages = await sql`
      select id, match_id, sender, body, created_at, flag
      from messages
      where delivered = false
      order by created_at desc
      limit 200
    `;
    res.status(200).json({ ok: true, flaggedEntries, reports, flaggedMessages });
    return;
  }

  if (req.method === "POST") {
    const parsed = actionSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ ok: false, reason: "Invalid request." });
      return;
    }
    await sql`update entries set findable = ${parsed.data.findable} where id = ${parsed.data.entryId}`;
    res.status(200).json({ ok: true });
    return;
  }

  res.status(405).json({ ok: false, reason: "Use GET or POST." });
}

export default safeHandler(handler);
