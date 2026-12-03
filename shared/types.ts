// Data shapes shared by the API and the React app. See AGENTS.md section 3.
// Everything comes from the two screenshots: people never type their details.

export type ListeningTime = "morning" | "afternoon" | "evening" | "late night" | "unknown";

/** Screenshot 1, "Your audio twin is close to". Describes the OTHER person. */
export interface TwinCard {
  city: string;                 // "Berlin"
  country: string;              // "Germany"
  age: number | null;           // 22
  starSign: string | null;      // "Capricorn"
  listeningTime: ListeningTime;
  joinedMonth: string | null;   // "2023-07"
}

/** Screenshot 2, "How you're connected". Both twins see the same card: it is the fingerprint. */
export interface Connection {
  sharedSong: string;           // "Jesus Be The Name"
  songArtists: string[];        // ["Elevation Worship", "Tiffany Hudson"]
  sharedTopArtists: number;     // 23
  hopArtists: [string, string]; // ["All Nations Music", "RAYE"]
  playedAtLeast: number | null; // 30 (may differ by person, so not compared)
}

export interface EntryInput {
  twin: TwinCard;
  connection: Connection;
}

export interface Consent {
  isAdult: boolean;        // required
  acceptsTerms: boolean;   // required
  allowsMatching: boolean; // required
  showsDetails: boolean;   // optional: matches may see what my screenshots say about our shared music
  wantsChat: boolean;      // optional: allow chat with a confirmed match if both agree
}

export type Tier = "match" | "possible" | "none";

export type PartName = "song" | "songArtists" | "hop" | "count";

export interface MatchResult {
  tier: Tier;
  same: PartName[];
  different: PartName[];
  reasons: string[];       // plain-language explanations
}
