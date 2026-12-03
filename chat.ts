// Phase 5 (AGENTS.md section 7b): accept chat, list messages, send a message. Every message
// goes through shared/moderation.ts and the safety classifier BEFORE it is saved as delivered.
//
// Chat opens only once three gates are met: both people confirmed "yes that's me" (action
// "confirm"), both opted in to chat at signup (consent 5, checked from entries.wants_chat), and
// both tapped "Start chat" for this specific match (action "start").
import type { VercelRequest, VercelResponse } from "@vercel/node";
import { z } from "zod";
import { checkMessage } from "../shared/moderation.js";
import { classifyMessage } from "./_lib/moderationModel.js";
import { sql } from "./_lib/db.js";
import { entryIdForToken, tokenFromRequest } from "./_lib/auth.js";
import { checkRateLimit } from "./_lib/rateLimit.js";
import { safeHandler } from "./_lib/safeHandler.js";

const STRIKES_TO_HIDE = 3; // AGENTS.md section 7b: "3 strikes -> chat closed and entry hidden"

interface MatchRow {
  id: string;
  entry_a: string;
  entry_b: string;
  a_confirmed_me: boolean;
  b_confirmed_me: boolean;
  a_wants_chat: boolean;
  b_wants_chat: boolean;
  chat_closed: boolean;
  a_wants_chat_signup: boolean;
  b_wants_chat_signup: boolean;
}

interface MessageRow {
  id: string;
  sender: string;
  body: string;
  created_at: string;
  delivered: boolean;
}

async function loadMatch(matchId: string, entryId: string): Promise<MatchRow | null> {
  const rows = (await sql`
    select m.id, m.entry_a, m.entry_b, m.a_confirmed_me, m.b_confirmed_me, m.a_wants_chat, m.b_wants_chat, m.chat_closed,
           ea.wants_chat as a_wants_chat_signup, eb.wants_chat as b_wants_chat_signup
    from matches m
    join entries ea on ea.id = m.entry_a
    join entries eb on eb.id = m.entry_b
    where m.id = ${matchId} and (m.entry_a = ${entryId} or m.entry_b = ${entryId})
  `) as MatchRow[];
  return rows[0] ?? null;
}

function chatState(match: MatchRow, entryId: string) {
  const isA = match.entry_a === entryId;
  const myConfirmed = isA ? match.a_confirmed_me : match.b_confirmed_me;
  const theirConfirmed = isA ? match.b_confirmed_me : match.a_confirmed_me;
  const myWantsChat = isA ? match.a_wants_chat : match.b_wants_chat;
  const theirWantsChat = isA ? match.b_wants_chat : match.a_wants_chat;
  const bothOptedInAtSignup = match.a_wants_chat_signup && match.b_wants_chat_signup;
  const chatOpen = myConfirmed && theirConfirmed && myWantsChat && theirWantsChat && bothOptedInAtSignup && !match.chat_closed;
  return { myConfirmed, theirConfirmed, myWantsChat, theirWantsChat, chatOpen, chatClosed: match.chat_closed };
}

const actionSchema = z.object({
  matchId: z.string().uuid(),
  action: z.enum(["confirm", "start", "send", "close"]),
  body: z.string().max(1000).optional(),
});

async function handler(req: VercelRequest, res: VercelResponse) {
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

  if (req.method === "GET") {
    const matchId = typeof req.query.matchId === "string" ? req.query.matchId : null;
    if (!matchId) {
      res.status(400).json({ ok: false, reason: "Missing matchId." });
      return;
    }
    const match = await loadMatch(matchId, entryId);
    if (!match) {
      res.status(404).json({ ok: false, reason: "That match doesn't exist." });
      return;
    }
    const state = chatState(match, entryId);
    const messageRows = (state.chatOpen || state.chatClosed
      ? await sql`select id, sender, body, created_at, delivered from messages where match_id = ${matchId} order by created_at asc`
      : []) as MessageRow[];
    const messages = messageRows
      .filter((m) => m.delivered || m.sender === entryId)
      .map((m) => ({ id: m.id, mine: m.sender === entryId, body: m.body, createdAt: m.created_at, delivered: m.delivered }));
    res.status(200).json({ ok: true, ...state, messages });
    return;
  }

  if (req.method !== "POST") {
    res.status(405).json({ ok: false, reason: "Use GET or POST." });
    return;
  }

  const parsed = actionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ ok: false, reason: "Invalid request." });
    return;
  }
  const { matchId, action, body } = parsed.data;

  const match = await loadMatch(matchId, entryId);
  if (!match) {
    res.status(404).json({ ok: false, reason: "That match doesn't exist." });
    return;
  }
  const isA = match.entry_a === entryId;

  if (action === "confirm") {
    if (isA) await sql`update matches set a_confirmed_me = true where id = ${matchId}`;
    else await sql`update matches set b_confirmed_me = true where id = ${matchId}`;
  } else if (action === "start") {
    if (!chatState(match, entryId).myConfirmed) {
      res.status(403).json({ ok: false, reason: "Confirm it's really you before starting a chat." });
      return;
    }
    if (isA) await sql`update matches set a_wants_chat = true where id = ${matchId}`;
    else await sql`update matches set b_wants_chat = true where id = ${matchId}`;
  } else if (action === "close") {
    await sql`update matches set chat_closed = true where id = ${matchId}`;
  } else if (action === "send") {
    if (!chatState(match, entryId).chatOpen) {
      res.status(403).json({ ok: false, reason: "Chat isn't open yet." });
      return;
    }
    if (!(await checkRateLimit("chat-send", entryId, 20, "1 m"))) {
      res.status(429).json({ ok: false, reason: "Too many messages. Slow down a little." });
      return;
    }
    if (!body) {
      res.status(400).json({ ok: false, reason: "Missing message." });
      return;
    }

    const keywordCheck = checkMessage(body);
    let delivered = keywordCheck.allowed;
    let flag: string | null = keywordCheck.reason;

    if (keywordCheck.allowed) {
      const classifier = await classifyMessage(keywordCheck.cleanedBody);
      if (!classifier.safe) {
        delivered = false;
        flag = classifier.categories.join(",") || "classifier_blocked";
      }
    }

    await sql`
      insert into messages (match_id, sender, body, delivered, flag)
      values (${matchId}, ${entryId}, ${delivered ? keywordCheck.cleanedBody : body}, ${delivered}, ${flag})
    `;

    if (!delivered) {
      if (keywordCheck.mentionsMinor) {
        // Zero tolerance (section 7b rule 4): end the chat and hide BOTH entries, pending review.
        await sql`update matches set chat_closed = true where id = ${matchId}`;
        await sql`update entries set findable = false where id in (${match.entry_a}, ${match.entry_b})`;
      } else {
        const strikesRow = (await sql`
          update entries set strikes = strikes + 1 where id = ${entryId} returning strikes
        `) as { strikes: number }[];
        if ((strikesRow[0]?.strikes ?? 0) >= STRIKES_TO_HIDE) {
          await sql`update matches set chat_closed = true where id = ${matchId}`;
          await sql`update entries set findable = false where id = ${entryId}`;
        }
      }
      res.status(200).json({
        ok: true,
        blocked: true,
        reason: "This message wasn't sent. AudioTwin is for talking about music, and sexual or abusive messages aren't allowed.",
      });
      return;
    }

    if (keywordCheck.hasContactDetails) {
      res.status(200).json({
        ok: true,
        delivered: true,
        notice: "You're about to share contact details. Only do this if you trust this person. AudioTwin can't protect you outside the app.",
      });
      return;
    }
  }

  const refreshed = await loadMatch(matchId, entryId);
  res.status(200).json({ ok: true, ...(refreshed ? chatState(refreshed, entryId) : {}) });
}

export default safeHandler(handler);
