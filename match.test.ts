// Phase 1 (AGENTS.md section 4.6): required tests, using made-up fixtures only.
import { describe, expect, it } from "vitest";
import { normalizeText } from "./normalize.js";
import { compareConnections, findMatches } from "./match.js";
import {
  identicalPair,
  hopReversedAndRecasedPair,
  songArtistsReorderedPair,
  countOffByOnePair,
  misreadSongPair,
  differentSongPair,
  differentHopPair,
  accentsAndPunctuationPair,
  duplicateUploadPair,
} from "./fixtures/pairs.js";

describe("matching engine", () => {
  it("identical connection cards -> match", () => {
    const [a, b] = identicalPair;
    expect(compareConnections(a.connection, b.connection).tier).toBe("match");
  });

  it("hop artists reversed and different capitals -> still match", () => {
    const [a, b] = hopReversedAndRecasedPair;
    expect(compareConnections(a.connection, b.connection).tier).toBe("match");
  });

  it("song artists in a different order -> still match", () => {
    const [a, b] = songArtistsReorderedPair;
    expect(compareConnections(a.connection, b.connection).tier).toBe("match");
  });

  it("shared artist count 23 vs 22 -> possible, with a reason", () => {
    const [a, b] = countOffByOnePair;
    const result = compareConnections(a.connection, b.connection);
    expect(result.tier).toBe("possible");
    expect(result.reasons.some((r) => r.includes("23") && r.includes("22"))).toBe(true);
  });

  it("one-letter misread in the song title -> still match (fuzzy)", () => {
    const [a, b] = misreadSongPair;
    expect(compareConnections(a.connection, b.connection).tier).toBe("match");
  });

  it("different song -> none", () => {
    const [a, b] = differentSongPair;
    expect(compareConnections(a.connection, b.connection).tier).toBe("none");
  });

  it("same song, different hop artists -> none", () => {
    const [a, b] = differentHopPair;
    expect(compareConnections(a.connection, b.connection).tier).toBe("none");
  });

  it("accents and punctuation normalize (Berlin, R.A.Y.E)", () => {
    expect(normalizeText("Berlín")).toBe(normalizeText("Berlin"));
    const [a, b] = accentsAndPunctuationPair;
    expect(compareConnections(a.connection, b.connection).tier).toBe("match");
  });

  it("same person uploading twice is skipped", () => {
    const [a, b] = duplicateUploadPair;
    expect(findMatches(a, [b])).toEqual([]);
  });
});
