// Zod schemas for the shapes in shared/types.ts. Used to validate every API input and every
// vision-model output (AGENTS.md section 2), so api/read-screenshot.ts and api/entries.ts check
// against exactly the same rules. Pure, no I/O, so it lives in shared/ alongside types.ts.
import { z } from "zod";

export const listeningTimeSchema = z.enum(["morning", "afternoon", "evening", "late night", "unknown"]);

export const twinCardSchema = z.object({
  city: z.string().trim().min(1).max(80),
  country: z.string().trim().min(1).max(80),
  age: z.number().int().min(13).max(100).nullable(),
  starSign: z.string().trim().max(40).nullable(),
  listeningTime: listeningTimeSchema,
  joinedMonth: z.string().regex(/^\d{4}-\d{2}$/).nullable(),
});

export const connectionSchema = z.object({
  sharedSong: z.string().trim().min(1).max(200),
  songArtists: z.array(z.string().trim().min(1).max(100)).min(1).max(5),
  sharedTopArtists: z.number().int().min(0).max(1000),
  hopArtists: z.tuple([z.string().trim().min(1).max(100), z.string().trim().min(1).max(100)]),
  playedAtLeast: z.number().int().min(0).max(100000).nullable(),
});

export const entryInputSchema = z.object({
  twin: twinCardSchema,
  connection: connectionSchema,
});

export const consentSchema = z.object({
  isAdult: z.boolean(),
  acceptsTerms: z.boolean(),
  allowsMatching: z.boolean(),
  showsDetails: z.boolean(),
  wantsChat: z.boolean(),
});

// What the vision model must return for one screenshot (AGENTS.md section 5): the card, whether
// it even looks like the right screen, and a per-field confidence the Check page uses to flag
// doubtful values.
export const confidenceSchema = z.enum(["high", "low"]);

export const twinCardReadingSchema = z.object({
  isTwinCard: z.boolean(),
  data: twinCardSchema,
  confidence: z.record(z.string(), confidenceSchema).default({}),
});

export const connectionReadingSchema = z.object({
  isConnectionCard: z.boolean(),
  data: connectionSchema,
  confidence: z.record(z.string(), confidenceSchema).default({}),
});

export type TwinCardReading = z.infer<typeof twinCardReadingSchema>;
export type ConnectionReading = z.infer<typeof connectionReadingSchema>;
