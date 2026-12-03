// Phase 1 (AGENTS.md section 4.6): required tests, using made-up fixtures only.
import { describe, it } from "vitest";

describe("matching engine", () => {
  it.todo("identical connection cards -> match");
  it.todo("hop artists reversed and different capitals -> still match");
  it.todo("song artists in a different order -> still match");
  it.todo("shared artist count 23 vs 22 -> possible, with a reason");
  it.todo("one-letter misread in the song title -> still match (fuzzy)");
  it.todo("different song -> none");
  it.todo("same song, different hop artists -> none");
  it.todo("accents and punctuation normalize (Berlin, R.A.Y.E)");
  it.todo("same person uploading twice is skipped");
});
