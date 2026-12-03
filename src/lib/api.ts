// Phase 4: calls to the /api functions. Centralized here so every page talks to the API the
// same way, and so the manage token always travels as a Bearer header, never in a URL.
import type { Connection, Consent, Tier, TwinCard } from "../../shared/types";

export interface Confidence {
  [field: string]: "high" | "low";
}

export type ReadResult<T> = { ok: true; data: T; confidence: Confidence } | { ok: false; reason: string };

// Every endpoint in this app replies with JSON, including on its own errors (400s, etc). But a
// platform-level failure in front of our code -- for example a request body that's too large --
// can return a plain-text or HTML error page instead. Falling back to a message that includes
// the HTTP status turns "Unexpected token '<'..." into something a person can act on.
async function parseJsonResponse<T>(res: Response): Promise<T> {
  const text = await res.text();
  try {
    return JSON.parse(text) as T;
  } catch {
    return { ok: false, reason: `Server error (HTTP ${res.status}). Try a smaller image, or try again in a moment.` } as T;
  }
}

async function postJson<T>(path: string, body: unknown, token?: string): Promise<T> {
  const res = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body),
  });
  return parseJsonResponse<T>(res);
}

async function getJson<T>(path: string, token: string): Promise<T> {
  const res = await fetch(path, { headers: { Authorization: `Bearer ${token}` } });
  return parseJsonResponse<T>(res);
}

export function readScreenshot(kind: "twin", imageDataUrl: string): Promise<ReadResult<TwinCard>>;
export function readScreenshot(kind: "connection", imageDataUrl: string): Promise<ReadResult<Connection>>;
export function readScreenshot(kind: "twin" | "connection", imageDataUrl: string) {
  return postJson<ReadResult<TwinCard> | ReadResult<Connection>>("/api/read-screenshot", { kind, image: imageDataUrl });
}

export interface MatchOut {
  matchId: string;
  tier: Tier;
  possiblyCopied: boolean;
  theirTwin: TwinCard;
  detailsHidden: boolean;
  reasons: string[] | null;
}

export interface CreateEntryResponse {
  ok: boolean;
  reason?: string;
  manageToken?: string;
  entryId?: string;
  matches?: MatchOut[];
}

export function createEntry(twin: TwinCard, connection: Connection, consent: Consent) {
  return postJson<CreateEntryResponse>("/api/entries", { twin, connection, consent });
}

export interface MyMatch extends MatchOut {
  chatClosed: boolean;
  myConfirmed: boolean;
  theirConfirmed: boolean;
  myWantsChat: boolean;
  theirWantsChat: boolean;
  readyToStartChat: boolean;
  chatOpen: boolean;
}

export interface MyEntryResponse {
  ok: boolean;
  reason?: string;
  entry?: { id: string; findable: boolean; reportCount: number; strikes: number; twin: TwinCard; connection: Connection };
  matches?: MyMatch[];
}

export function getMyEntry(token: string) {
  return getJson<MyEntryResponse>("/api/entry", token);
}

export function deleteEntry(token: string) {
  return postJson<{ ok: boolean; reason?: string }>("/api/delete", {}, token);
}

export function setFindable(token: string, findable: boolean) {
  return postJson<{ ok: boolean; reason?: string }>("/api/visibility", { findable }, token);
}

export function reportMatch(token: string, matchId: string, reason: string) {
  return postJson<{ ok: boolean; reason?: string }>("/api/report", { matchId, reason }, token);
}

export function blockMatch(token: string, matchId: string) {
  return postJson<{ ok: boolean; reason?: string }>("/api/block", { matchId }, token);
}

export interface ChatMessage {
  id: string;
  mine: boolean;
  body: string;
  createdAt: string;
  delivered: boolean;
}

export interface ChatState {
  ok: boolean;
  reason?: string;
  messages?: ChatMessage[];
  myConfirmed?: boolean;
  theirConfirmed?: boolean;
  myWantsChat?: boolean;
  theirWantsChat?: boolean;
  chatOpen?: boolean;
  chatClosed?: boolean;
  blocked?: boolean;
  notice?: string;
}

export function getChat(token: string, matchId: string) {
  return getJson<ChatState>(`/api/chat?matchId=${encodeURIComponent(matchId)}`, token);
}

export function chatAction(token: string, matchId: string, action: "confirm" | "start" | "send" | "close", body?: string) {
  return postJson<ChatState>("/api/chat", { matchId, action, body }, token);
}
