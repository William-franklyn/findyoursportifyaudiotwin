// Phase 3 (AGENTS.md sections 6-7): POST a confirmed entry with consent.
// Rejects missing required consent. Saves, runs matching against existing entries, flags likely
// copied screenshots, and returns the result plus a private manage link. The raw token is
// returned ONCE, here only: only its hash is ever stored (api/_lib/token.ts).
import type { VercelRequest, VercelResponse } from "@vercel/node";
import { z } from "zod";
import { consentSchema, connectionSchema, twinCardSchema } from "../shared/schemas.js";
import { compareConnections, fingerprint, isLikelyDuplicateUpload } from "../shared/match.js";
import { normalizeText } from "../shared/normalize.js";
import type { EntryInput, ListeningTime, Tier, TwinCard } from "../shared/types.js";
import { sql } from "./_lib/db.js";
import { generateManageToken, hashManageToken } from "./_lib/token.js";
import { checkRateLimit, clientIp } from "./_lib/rateLimit.js";
import { safeHandler } from "./_lib/safeHandler.js";

const TERMS_VERSION = process.env.TERMS_VERSION ?? "unknown";

const requestSchema = z.object({
  twin: twinCardSchema,
  connection: connectionSchema,
  consent: consentSchema,
});

interface CandidateRow {
  id: string;
  twin_city: string;
  twin_country: string;
  twin_age: number | null;
  twin_star_sign: string | null;
  twin_listening_time: string;
  twin_joined_month: string | null;
  shared_song: string;
  song_artists: string[];
  shared_top_artists: number;
  hop_artists: string[];
  played_at_least: number | null;
  shows_details: boolean;
}

function toEntryInput(row: CandidateRow): EntryInput {
  return {
    twin: {
      city: row.twin_city,
      country: row.twin_country,
      age: row.twin_age,
      starSign: row.twin_star_sign,
      listeningTime: row.twin_listening_time as ListeningTime,
      joinedMonth: row.twin_joined_month,
    },
    connection: {
      sharedSong: row.shared_song,
      songArtists: row.song_artists,
      sharedTopArtists: row.shared_top_artists,
      hopArtists: row.hop_artists as [string, string],
      playedAtLeast: row.played_at_least,
    },
  };
}

interface MatchOut {
  matchId: string;
  tier: Tier;
  possiblyCopied: boolean;
  theirTwin: TwinCard;
  detailsHidden: boolean;
  reasons: string[] | null;
}

async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") {
    res.status(405).json({ ok: false, reason: "Use POST." });
    return;
  }

  const ip = clientIp(req.headers);
  if (!(await checkRateLimit("entries", ip, 5, "1 h"))) {
    res.status(429).json({ ok: false, reason: "Too many entries from this IP. Try again later." });
    return;
  }

  const parsed = requestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ ok: false, reason: "That entry is missing some required details." });
    return;
  }
  const { twin, connection, consent } = parsed.data;

  if (!consent.isAdult || !consent.acceptsTerms || !consent.allowsMatching) {
    res.status(403).json({ ok: false, reason: "You must confirm you're 18+, accept the Terms, and allow matching." });
    return;
  }

  const now = new Date().toISOString();
  const token = generateManageToken();
  const tokenHash = hashManageToken(token);
  const songKey = normalizeText(connection.sharedSong);
  const fp = fingerprint(connection);

  const inserted = (await sql`
    insert into entries (
      terms_version, consent_adult_at, consent_terms_at, consent_matching_at,
      shows_details, wants_chat,
      twin_city, twin_country, twin_age, twin_star_sign, twin_listening_time, twin_joined_month,
      shared_song, song_artists, shared_top_artists, hop_artists, played_at_least,
      song_key, fingerprint, manage_token_hash
    ) values (
      ${TERMS_VERSION}, ${now}, ${now}, ${now},
      ${consent.showsDetails}, ${consent.wantsChat},
      ${twin.city}, ${twin.country}, ${twin.age}, ${twin.starSign}, ${twin.listeningTime}, ${twin.joinedMonth},
      ${connection.sharedSong}, ${connection.songArtists}, ${connection.sharedTopArtists}, ${connection.hopArtists}, ${connection.playedAtLeast},
      ${songKey}, ${fp}, ${tokenHash}
    )
    returning id
  `) as { id: string }[];
  const entryId = inserted[0]!.id;

  // Narrow candidates by song_key first (section 4.5), then run the real engine per candidate.
  const candidateRows = (await sql`
    select id, twin_city, twin_country, twin_age, twin_star_sign, twin_listening_time, twin_joined_month,
           shared_song, song_artists, shared_top_artists, hop_artists, played_at_least, shows_details
    from entries
    where song_key = ${songKey} and findable and id != ${entryId}
  `) as CandidateRow[];

  const entry: EntryInput = { twin, connection };
  const out: MatchOut[] = [];

  for (const row of candidateRows) {
    const other = toEntryInput(row);
    // findMatches (shared/match.ts) would silently skip an exact twin+connection duplicate as
    // "probably the same person uploading twice". Here, where we actually have two different
    // database rows, that same signal more likely means a copied screenshot (section 7), so it
    // is surfaced as a flagged match instead of dropped.
    const copied = isLikelyDuplicateUpload(entry, other);
    const result = compareConnections(entry.connection, other.connection);
    if (!copied && result.tier === "none") continue;

    const tier: Tier = copied ? "match" : result.tier;
    const reasons = copied
      ? ["Identical twin and connection cards: this might be someone else's screenshots, uploaded again."]
      : result.reasons;

    // A stable pair key regardless of upload order, so the two sides' entries.ts calls (today's
    // and the other person's, whenever they uploaded) land on the same row via upsert.
    const [a, b] = entryId < row.id ? [entryId, row.id] : [row.id, entryId];
    const matchRow = (await sql`
      insert into matches (entry_a, entry_b, tier, reasons, possibly_copied)
      values (${a}, ${b}, ${tier}, ${JSON.stringify(reasons)}, ${copied})
      on conflict (entry_a, entry_b) do update set
        tier = excluded.tier, reasons = excluded.reasons, possibly_copied = excluded.possibly_copied
      returning id
    `) as { id: string }[];

    out.push({
      matchId: matchRow[0]!.id,
      tier,
      possiblyCopied: copied,
      theirTwin: other.twin,
      detailsHidden: !row.shows_details,
      reasons: row.shows_details ? reasons : null,
    });
  }

  out.sort((x, y) => (x.tier === y.tier ? 0 : x.tier === "match" ? -1 : 1));

  res.status(200).json({ ok: true, manageToken: token, entryId, matches: out });
}

export default safeHandler(handler);
