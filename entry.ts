// Phase 3: GET your own entry and its matches, using the private manage token (api/_lib/auth.ts).
// Powers the Result page (right after upload) and the Manage page (coming back later).
import type { VercelRequest, VercelResponse } from "@vercel/node";
import type { ListeningTime, Tier, TwinCard } from "../shared/types.js";
import { sql } from "./_lib/db.js";
import { entryIdForToken, tokenFromRequest } from "./_lib/auth.js";
import { safeHandler } from "./_lib/safeHandler.js";

interface EntryRow {
  id: string;
  findable: boolean;
  report_count: number;
  strikes: number;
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
}

interface MatchRow {
  id: string;
  tier: Tier;
  reasons: string[];
  possibly_copied: boolean;
  chat_closed: boolean;
  a_confirmed_me: boolean;
  b_confirmed_me: boolean;
  a_wants_chat: boolean;
  b_wants_chat: boolean;
  entry_a: string;
  entry_b: string;
  twin_city: string;
  twin_country: string;
  twin_age: number | null;
  twin_star_sign: string | null;
  twin_listening_time: string;
  twin_joined_month: string | null;
  shows_details: boolean;
  other_wants_chat_at_signup: boolean;
}

async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "GET") {
    res.status(405).json({ ok: false, reason: "Use GET." });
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

  const entryRows = (await sql`
    select id, findable, report_count, strikes,
           twin_city, twin_country, twin_age, twin_star_sign, twin_listening_time, twin_joined_month,
           shared_song, song_artists, shared_top_artists, hop_artists, played_at_least
    from entries where id = ${entryId}
  `) as EntryRow[];
  const entry = entryRows[0];
  if (!entry) {
    res.status(404).json({ ok: false, reason: "That entry no longer exists." });
    return;
  }

  const matchRows = (await sql`
    select m.id, m.tier, m.reasons, m.possibly_copied, m.chat_closed,
           m.a_confirmed_me, m.b_confirmed_me, m.a_wants_chat, m.b_wants_chat,
           m.entry_a, m.entry_b,
           other.twin_city, other.twin_country, other.twin_age, other.twin_star_sign,
           other.twin_listening_time, other.twin_joined_month, other.shows_details,
           other.wants_chat as other_wants_chat_at_signup
    from matches m
    join entries other on other.id = (case when m.entry_a = ${entryId} then m.entry_b else m.entry_a end)
    where (m.entry_a = ${entryId} or m.entry_b = ${entryId}) and other.findable
    order by m.created_at desc
  `) as MatchRow[];

  const matches = matchRows.map((m) => {
    const isA = m.entry_a === entryId;
    const myConfirmed = isA ? m.a_confirmed_me : m.b_confirmed_me;
    const theirConfirmed = isA ? m.b_confirmed_me : m.a_confirmed_me;
    const myWantsChat = isA ? m.a_wants_chat : m.b_wants_chat;
    const theirWantsChat = isA ? m.b_wants_chat : m.a_wants_chat;
    const theirTwin: TwinCard = {
      city: m.twin_city,
      country: m.twin_country,
      age: m.twin_age,
      starSign: m.twin_star_sign,
      listeningTime: m.twin_listening_time as ListeningTime,
      joinedMonth: m.twin_joined_month,
    };
    const detailsHidden = !m.possibly_copied && !m.shows_details;
    return {
      matchId: m.id,
      tier: m.tier,
      possiblyCopied: m.possibly_copied,
      chatClosed: m.chat_closed,
      detailsHidden,
      reasons: detailsHidden ? null : m.reasons,
      theirTwin,
      myConfirmed,
      theirConfirmed,
      myWantsChat,
      theirWantsChat,
      // Section 7b's three gates: both confirmed "yes that's me", both opted into chat at
      // signup, and (separately, via api/chat.ts) both tapped "Start chat" for this match.
      readyToStartChat: myConfirmed && theirConfirmed && m.other_wants_chat_at_signup,
      chatOpen: myConfirmed && theirConfirmed && myWantsChat && theirWantsChat && !m.chat_closed,
    };
  });

  res.status(200).json({
    ok: true,
    entry: {
      id: entry.id,
      findable: entry.findable,
      reportCount: entry.report_count,
      strikes: entry.strikes,
      twin: {
        city: entry.twin_city,
        country: entry.twin_country,
        age: entry.twin_age,
        starSign: entry.twin_star_sign,
        listeningTime: entry.twin_listening_time as ListeningTime,
        joinedMonth: entry.twin_joined_month,
      },
      connection: {
        sharedSong: entry.shared_song,
        songArtists: entry.song_artists,
        sharedTopArtists: entry.shared_top_artists,
        hopArtists: entry.hop_artists as [string, string],
        playedAtLeast: entry.played_at_least,
      },
    },
    matches,
  });
}

export default safeHandler(handler);
