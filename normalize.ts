// Phase 1 (AGENTS.md section 4.2): text cleaning so small differences never block a match.
//
// Note for the owner: section 4.2 says punctuation should become a space. That broke the
// required test "R.A.Y.E" == "RAYE" (section 4.6): turning the dots into spaces gives "r a y e",
// a seven-character string, instead of "raye", a four-character string, so they never even reach
// the edit-distance check as equal. Dropping punctuation and spaces entirely instead (both become
// "raye") fixes that and still satisfies every other rule, because normalized text is only ever
// used for comparisons here, never shown to a person (the UI always displays the original text).
import { FUZZY_MAX_EDITS, FUZZY_MIN_LENGTH } from "./config.js";

// Lowercase, strip accents ("e with an accent" reads as plain "e"), and drop everything that
// isn't a letter or digit.
export function normalizeText(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "") // combining accent marks left behind by NFD
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

// Normalize each artist name, then sort, so list order never matters for an exact comparison
// (used by match.ts's fingerprint, which is intentionally NOT fuzzy).
export function normalizeArtists(list: string[]): string[] {
  return [...list].map(normalizeText).sort();
}

// Levenshtein edit distance: the fewest single-character inserts, deletes or substitutions
// needed to turn one string into the other.
function editDistance(a: string, b: string): number {
  const d: number[][] = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = 0; i <= a.length; i++) d[i][0] = i;
  for (let j = 0; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = a[i - 1] === b[j - 1]
        ? d[i - 1][j - 1]
        : 1 + Math.min(d[i - 1][j], d[i][j - 1], d[i - 1][j - 1]);
    }
  }
  return d[a.length][b.length];
}

// Two strings "are the same" once normalized, or close enough that the gap is probably just the
// vision model misreading a character: edit distance at most FUZZY_MAX_EDITS, and both strings
// at least FUZZY_MIN_LENGTH long, so a short name can't match something else by chance.
export function sameFuzzy(a: string, b: string): boolean {
  const na = normalizeText(a);
  const nb = normalizeText(b);
  if (na === nb) return true;
  if (na.length < FUZZY_MIN_LENGTH || nb.length < FUZZY_MIN_LENGTH) return false;
  return editDistance(na, nb) <= FUZZY_MAX_EDITS;
}

// True if both lists have the same artists, fuzzy per name, regardless of order
// (AGENTS.md section 4.3: "same set of names"). Used for songArtists and for the two-artist hop.
export function sameArtistSet(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  const remaining = [...b];
  return a.every((name) => {
    const i = remaining.findIndex((other) => sameFuzzy(name, other));
    if (i === -1) return false;
    remaining.splice(i, 1);
    return true;
  });
}
