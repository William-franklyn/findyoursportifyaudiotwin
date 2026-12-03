// Phase 1 (AGENTS.md section 4): the matching engine. Pure functions, no I/O, fully tested.
// The "How you're connected" card is the fingerprint: both twins see the same one, so it is the
// only thing two entries are compared on (section 4.1). Twin cards describe the OTHER person and
// are never compared against each other.
import type { Connection, EntryInput, MatchResult, PartName, Tier } from "./types.js";
import { normalizeArtists, normalizeText, sameArtistSet, sameFuzzy } from "./normalize.js";

// An exact key for a connection card, for the database index (AGENTS.md section 6). This is NOT
// fuzzy: a vision-model misread can give two different fingerprints for what is really the same
// card. compareConnections, which is fuzzy, is the real matching engine.
export function fingerprint(connection: Connection): string {
  return JSON.stringify({
    song: normalizeText(connection.sharedSong),
    songArtists: normalizeArtists(connection.songArtists),
    hopArtists: normalizeArtists(connection.hopArtists),
    sharedTopArtists: connection.sharedTopArtists,
  });
}

interface PartCheck {
  part: PartName;
  same: boolean;
  sameReason: string;
  diffReason: string;
}

// Compares the four parts of two connection cards (section 4.3) and decides a tier (section 4.4).
export function compareConnections(a: Connection, b: Connection): MatchResult {
  const checks: PartCheck[] = [
    {
      part: "song",
      same: sameFuzzy(a.sharedSong, b.sharedSong),
      sameReason: `Same song: ${a.sharedSong}`,
      diffReason: `Different song: ${a.sharedSong} vs ${b.sharedSong}`,
    },
    {
      part: "songArtists",
      same: sameArtistSet(a.songArtists, b.songArtists),
      sameReason: `Same song artists: ${a.songArtists.join(", ")}`,
      diffReason: `Song artists differ: ${a.songArtists.join(", ")} vs ${b.songArtists.join(", ")}`,
    },
    {
      part: "hop",
      same: sameArtistSet(a.hopArtists, b.hopArtists),
      sameReason: `Same artist hop: ${a.hopArtists.join(" and ")}`,
      diffReason: `Artist hop differs: ${a.hopArtists.join(" and ")} vs ${b.hopArtists.join(" and ")}`,
    },
    {
      part: "count",
      same: a.sharedTopArtists === b.sharedTopArtists,
      sameReason: `Same shared artist count: ${a.sharedTopArtists}`,
      diffReason: `Shared artists differ: ${a.sharedTopArtists} vs ${b.sharedTopArtists} (maybe a misread)`,
    },
  ];

  const same = checks.filter((c) => c.same).map((c) => c.part);
  const different = checks.filter((c) => !c.same).map((c) => c.part);
  const reasons = checks.map((c) => (c.same ? c.sameReason : c.diffReason));

  const songSame = same.includes("song");
  const hopSame = same.includes("hop");

  // match: all 4 parts the same. possible: song and hop (the strongest signal) both the same,
  // plus one of the other two (a misread number or name). Anything else: none.
  let tier: Tier;
  if (different.length === 0) {
    tier = "match";
  } else if (songSame && hopSame && different.length === 1) {
    tier = "possible";
  } else {
    tier = "none";
  }

  return { tier, same, different, reasons };
}

// True if two entries are so alike (same twin card AND same connection) that they are probably
// the same person's screenshots uploaded twice, not two different twins (section 4.4). Exported
// so api/entries.ts can also use it to flag likely COPIED screenshots (section 7): the two cases
// look identical from here, so the API layer is the one that decides to surface a flagged
// "possibly copied" match instead of silently skipping the pair the way findMatches does.
export function isLikelyDuplicateUpload(a: EntryInput, b: EntryInput): boolean {
  return deepEqual(a.twin, b.twin) && deepEqual(a.connection, b.connection);
}

function deepEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) return false;
  const bRecord = b as Record<string, unknown>;
  const aEntries = Object.entries(a as Record<string, unknown>);
  if (aEntries.length !== Object.keys(bRecord).length) return false;
  return aEntries.every(([key, value]) => key in bRecord && deepEqual(value, bRecord[key]));
}

// All candidates worth showing this entry, best first (section 4.5). Skips likely duplicate
// uploads and anything that compares to "none". The caller narrows `others` by song_key first.
export function findMatches(entry: EntryInput, others: EntryInput[]): MatchResult[] {
  return others
    .filter((other) => !isLikelyDuplicateUpload(entry, other))
    .map((other) => compareConnections(entry.connection, other.connection))
    .filter((result) => result.tier !== "none")
    .sort((a, b) => (a.tier === b.tier ? 0 : a.tier === "match" ? -1 : 1));
}
