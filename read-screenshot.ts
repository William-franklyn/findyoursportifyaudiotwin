// Phase 2 (AGENTS.md section 5): screenshot -> TwinCard or Connection JSON via the vision model.
// The image lives only in memory for this request. It is never stored, logged, or forwarded
// anywhere except the one call to the vision model below.
import type { VercelRequest, VercelResponse } from "@vercel/node";
import { z } from "zod";
import { connectionReadingSchema, twinCardReadingSchema, type ConnectionReading, type TwinCardReading } from "../shared/schemas.js";
import { askVisionModel, VisionModelError } from "./_lib/vision.js";
import { checkRateLimit, clientIp } from "./_lib/rateLimit.js";
import { safeHandler } from "./_lib/safeHandler.js";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

const requestSchema = z.object({
  kind: z.enum(["twin", "connection"]),
  image: z.string().startsWith("data:image/"), // a data URL built in the browser, e.g. "data:image/png;base64,...."
});

const EXAMPLES = {
  twin: `{"isTwinCard": true, "data": {"city": "Berlin", "country": "Germany", "age": 22, "starSign": "Capricorn", "listeningTime": "late night", "joinedMonth": "2023-07"}, "confidence": {"age": "high", "starSign": "low"}}`,
  connection: `{"isConnectionCard": true, "data": {"sharedSong": "Jesus Be The Name", "songArtists": ["Elevation Worship", "Tiffany Hudson"], "sharedTopArtists": 23, "hopArtists": ["All Nations Music", "RAYE"], "playedAtLeast": 30}, "confidence": {"sharedTopArtists": "high"}}`,
};

function promptFor(kind: "twin" | "connection", strict: boolean): string {
  const shape =
    kind === "twin"
      ? `{"isTwinCard": boolean, "data": {"city": string, "country": string, "age": number|null, "starSign": string|null, "listeningTime": "morning"|"afternoon"|"evening"|"late night"|"unknown", "joinedMonth": "YYYY-MM"|null}, "confidence": {"<field>": "high"|"low"}}`
      : `{"isConnectionCard": boolean, "data": {"sharedSong": string, "songArtists": string[], "sharedTopArtists": number, "hopArtists": [string, string], "playedAtLeast": number|null}, "confidence": {"<field>": "high"|"low"}}`;
  const screen = kind === "twin" ? `the "Your audio twin is close to" screen` : `the "How you're connected" screen`;
  return [
    `This is a screenshot from Spotify Wrapped's Audio Twin feature. It should show ${screen}.`,
    `First decide if it really is that screen (the "${kind === "twin" ? "isTwinCard" : "isConnectionCard"}" field).`,
    `Then read every field you can see. Use null for anything missing or unreadable.`,
    `Give a "confidence" of "low" for any field you are not sure you read correctly, "high" otherwise.`,
    strict ? "Reply with JSON only. No other text, no markdown fences, no explanation." : "Reply with JSON only, in exactly this shape:",
    shape,
    `Example for a correct ${kind} screenshot: ${EXAMPLES[kind]}`,
  ].join("\n");
}

function parseModelJson(kind: "twin", text: string): TwinCardReading | null;
function parseModelJson(kind: "connection", text: string): ConnectionReading | null;
function parseModelJson(kind: "twin" | "connection", text: string): TwinCardReading | ConnectionReading | null {
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    const json = JSON.parse(match[0]);
    const schema = kind === "twin" ? twinCardReadingSchema : connectionReadingSchema;
    const parsed = schema.safeParse(json);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") {
    res.status(405).json({ ok: false, reason: "Use POST." });
    return;
  }

  const ip = clientIp(req.headers);
  const allowed = await checkRateLimit("read-screenshot", ip, 10, "1 h");
  if (!allowed) {
    res.status(429).json({ ok: false, reason: "Too many screenshots read from this IP. Try again in a while." });
    return;
  }

  const parsedBody = requestSchema.safeParse(req.body);
  if (!parsedBody.success) {
    res.status(400).json({ ok: false, reason: "Missing or invalid image." });
    return;
  }
  const { kind, image } = parsedBody.data;

  const commaIndex = image.indexOf(",");
  const base64Length = image.length - commaIndex - 1;
  const approxBytes = Math.ceil((base64Length * 3) / 4);
  if (approxBytes > MAX_IMAGE_BYTES) {
    res.status(400).json({ ok: false, reason: "That image is larger than 5 MB. Try a smaller screenshot." });
    return;
  }

  let reading: TwinCardReading | ConnectionReading | null = null;
  try {
    if (kind === "twin") {
      reading = parseModelJson("twin", await askVisionModel(image, promptFor("twin", false)));
      if (!reading) reading = parseModelJson("twin", await askVisionModel(image, promptFor("twin", true)));
    } else {
      reading = parseModelJson("connection", await askVisionModel(image, promptFor("connection", false)));
      if (!reading) reading = parseModelJson("connection", await askVisionModel(image, promptFor("connection", true)));
    }
  } catch (e) {
    const reason = e instanceof VisionModelError ? e.message : "Could not read that screenshot. Please try again.";
    res.status(502).json({ ok: false, reason });
    return;
  }

  if (!reading) {
    res.status(200).json({ ok: false, reason: "Take the screenshot again without cropping the text." });
    return;
  }

  const looksRight = kind === "twin" ? (reading as TwinCardReading).isTwinCard : (reading as ConnectionReading).isConnectionCard;
  if (!looksRight) {
    res.status(200).json({
      ok: false,
      reason:
        kind === "twin"
          ? `That doesn't look like the "Your audio twin is close to" screen. Please upload that screenshot.`
          : `That doesn't look like the "How you're connected" screen. Please upload that screenshot.`,
    });
    return;
  }

  res.status(200).json({ ok: true, data: reading.data, confidence: reading.confidence });
}

export default safeHandler(handler);
