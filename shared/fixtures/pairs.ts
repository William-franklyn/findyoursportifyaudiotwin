// Made-up entries for shared/match.test.ts (AGENTS.md section 4.6). Never put a real user's
// screenshot data here. Each export is a pair of entries as two people would upload them: both
// read the same underlying "How you're connected" card, slightly differently, because each
// came from an independent vision-model reading of a screenshot.
import type { Connection, EntryInput, TwinCard } from "../types.js";

const twinOfA: TwinCard = {
  city: "Porto", country: "Portugal", age: 27, starSign: "Pisces",
  listeningTime: "evening", joinedMonth: "2021-05",
};
const twinOfB: TwinCard = {
  city: "Accra", country: "Ghana", age: 24, starSign: "Gemini",
  listeningTime: "morning", joinedMonth: "2022-01",
};

const baseConnection: Connection = {
  sharedSong: "Jesus Be The Name",
  songArtists: ["Elevation Worship", "Tiffany Hudson"],
  sharedTopArtists: 23,
  hopArtists: ["All Nations Music", "RAYE"],
  playedAtLeast: 30,
};

function pair(aConnection: Connection, bConnection: Connection, bTwin: TwinCard = twinOfB): [EntryInput, EntryInput] {
  return [
    { twin: twinOfA, connection: aConnection },
    { twin: bTwin, connection: bConnection },
  ];
}

// 1. Identical connection cards.
export const identicalPair = pair(baseConnection, { ...baseConnection });

// 2. Hop artists reversed and in different capitals.
export const hopReversedAndRecasedPair = pair(baseConnection, {
  ...baseConnection,
  hopArtists: ["raye", "ALL NATIONS MUSIC"],
});

// 3. Song artists in a different order.
export const songArtistsReorderedPair = pair(baseConnection, {
  ...baseConnection,
  songArtists: ["Tiffany Hudson", "Elevation Worship"],
});

// 4. Shared artist count off by one, everything else the same.
export const countOffByOnePair = pair(baseConnection, { ...baseConnection, sharedTopArtists: 22 });

// 5. A one-letter misread in the song title.
export const misreadSongPair = pair(baseConnection, { ...baseConnection, sharedSong: "Jesus Be The Nane" });

// 6. A different song entirely.
export const differentSongPair = pair(baseConnection, { ...baseConnection, sharedSong: "Oceans" });

// 7. Same song, different hop artists.
export const differentHopPair = pair(baseConnection, {
  ...baseConnection,
  hopArtists: ["Some Other Band", "A Totally Different Artist"],
});

// 8. Punctuation in an artist name should normalize away ("R.A.Y.E" reads the same as "RAYE").
export const accentsAndPunctuationPair = pair(baseConnection, {
  ...baseConnection,
  hopArtists: ["All Nations Music", "R.A.Y.E"],
});

// 9. The exact same screenshots, uploaded twice by the same person (identical twin card too).
export const duplicateUploadPair = pair(baseConnection, { ...baseConnection }, twinOfA);
