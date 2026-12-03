# AGENTS.md: build spec for AudioTwin

You are building **AudioTwin** (repo and URL slug: `audiotwin`), a small web app where people upload their Spotify Wrapped 2026 "Audio Twin" screenshots and get matched with the person Spotify paired them with. Read this whole file before writing code. When this file and your own judgment disagree, follow this file and point out the conflict to the owner.

The owner is a CS student who **wants to understand every change**. For every file you create or change, explain in plain words what it does and why. Give complete files, not fragments.

---

## 1. Goals and non-goals

**Goals**
1. Phone-first site with four steps: **Consent → Upload → Check → Result**.
2. **People only upload screenshots. They never type their details.** A vision model reads the two Audio Twin screenshots and turns them into structured data.
3. Match entries with a **deterministic, tested** engine (no AI in the matching itself).
4. Privacy and safety by design: 18+, explicit consent, **moderated in-app chat** that only opens when both twins accept, no stored screenshots, easy delete.
5. Ship a lean working version fast (2 to 3 days): the trend fades within weeks.

**Non-goals (do not build)**
- No forms for entering profile details. If a screenshot can't be read, ask for a clearer screenshot instead.
- No user accounts or passwords. Each entry is managed through a private link.
- No images, files, voice notes or links in chat. **Text only.**
- No group chats and no messaging anyone except a confirmed match.
- No storing of screenshots, ever. Not in the database, not in storage buckets, not in logs.
- No scraping of Spotify and no use of Spotify's API.
- No Spotify logo, no Spotify green (`#1DB954`), no Spotify fonts.
- "Audio Twin" is the name of Spotify's feature, so the words **"Unofficial fan project. Not affiliated with Spotify."** must appear right under the name on every page, not only in the footer, so nobody mistakes the site for Spotify's own.

## 2. Stack and conventions

- **Frontend:** React 18 + TypeScript (`strict: true`) + Vite. No UI framework; plain CSS with the tokens in `src/styles/theme.css`.
- **API:** Vercel serverless functions in `api/` (TypeScript, Node runtime).
- **Shared logic:** `shared/` holds pure functions with no I/O, imported by both `api/` and `src/`. All matching logic lives here.
- **Database:** Neon Postgres, connected to the project through Vercel's Neon integration. The browser **never** talks to the database directly. Only `api/` functions do, using `DATABASE_URL`. Row-level security is enabled with no public policies.
- **Vision model:** Groq, via its OpenAI-compatible chat completions API (switched from Cloudflare Workers AI). Check Groq's current model list for the best available vision-capable model and put its id in `VISION_MODEL` (env var), not in code.
- **Validation:** `zod` for every API input and every model output.
- **Rate limiting:** Upstash Redis, sliding window per IP.
- **Tests:** Vitest. CI runs type-check, tests and build on every push.
- **Secrets:** only in environment variables (see `.env.example`). Never commit keys. Never send keys to the browser.
- **Writing style for UI copy:** short, plain, friendly. Do not use em dashes.

---

## 3. Data model (see `shared/types.ts`)

Everything comes from the two screenshots.

```ts
type ListeningTime = "morning" | "afternoon" | "evening" | "late night" | "unknown";

interface TwinCard {           // screenshot 1: "Your audio twin is close to"
  city: string;                // "Berlin"
  country: string;             // "Germany"
  age: number | null;          // 22
  starSign: string | null;     // "Capricorn"
  listeningTime: ListeningTime;
  joinedMonth: string | null;  // "2023-07"
}

interface Connection {         // screenshot 2: "How you're connected" (both twins see the same one)
  sharedSong: string;          // "Jesus Be The Name"
  songArtists: string[];       // ["Elevation Worship", "Tiffany Hudson"]
  sharedTopArtists: number;    // 23
  hopArtists: [string, string];// ["All Nations Music", "RAYE"]
  playedAtLeast: number | null;// 30
}

interface EntryInput {
  twin: TwinCard;              // describes the OTHER person
  connection: Connection;      // describes the pair
}
```

---

## 4. The matching engine (`shared/match.ts`): the heart of the project

Pure functions only. Every rule below must be covered by tests in `shared/match.test.ts`.

### 4.1 Why the connection card is the key
Each person's twin card describes the *other* person, so two twin cards can't be compared with each other. But the **"How you're connected" card is the same for both twins**: same song, same song artists, same number of shared top artists, same two "hop" artists. That card is the fingerprint.

### 4.2 Normalizing (`shared/normalize.ts`)
- Text: trim, lowercase, remove accents (`é` → `e`), turn punctuation into spaces, collapse repeated spaces.
- Artist lists: normalize each name, then sort, so order never matters.
- `hopArtists`: a **set of two** ("All Nations Music → RAYE" equals "RAYE → All Nations Music").
- Fuzzy text compare for model reading errors: two normalized strings are "the same" if equal, or if their edit distance is at most 2 and both are longer than 6 characters.

### 4.3 Comparing two connection cards
`compareConnections(a, b)` checks four parts:

| Part | Same when |
|---|---|
| song | `sharedSong` the same (fuzzy) |
| songArtists | same set of names (fuzzy per name) |
| hop | same set of two artists (fuzzy per name) |
| count | `sharedTopArtists` equal |

### 4.4 Result for a pair A, B

| Tier | Rule |
|---|---|
| `match` | all 4 parts the same |
| `possible` | `song` **and** `hop` the same, plus one of the other two (covers a misread number or name) |
| `none` | anything else |

Also skip pairs where both entries have identical twin cards **and** identical connections (that is probably the same person uploading twice).

Every result carries `reasons: string[]` in plain words, for example `"Same song: Jesus Be The Name"`, `"Same artist hop: All Nations Music and RAYE"`, `"Shared artists differ: 23 vs 22 (maybe a misread)"`.

### 4.5 Finding candidates
`findMatches(entry, others)` returns all non-`none` results, `match` first. In the database, first narrow candidates by `song_key` (normalized song) using an index, then run the engine on those rows.

### 4.6 Required tests (minimum)
1. Two entries with identical connection cards → `match`.
2. Hop artists in reverse order and different capitals → still `match`.
3. Song artists in a different order → still `match`.
4. Shared artist count 23 vs 22, everything else the same → `possible`, with a reason.
5. One-letter misread in the song title ("Jesus Be The Nane") → still `match` (fuzzy).
6. Different song → `none`.
7. Same song but different hop artists → `none`.
8. Accents and punctuation normalize ("Berlín", "R.A.Y.E" vs "RAYE").
9. Same person uploading twice is skipped.
Use the made-up entries in `shared/fixtures/`. Never put real users' data in fixtures.

---

## 5. Reading screenshots (`api/read-screenshot.ts`): required, no manual entry

- Input: one image (JPEG/PNG/WebP/HEIC converted in the browser, max 5 MB) and `kind: "twin" | "connection"`.
- Before calling the model, make sure the image looks like the right screen: ask the model to also return `isTwinCard` / `isConnectionCard`. If it is the wrong screen, tell the user which screenshot is needed and show the example image again.
- Prompt asks for **JSON only** in the exact shape of `TwinCard` or `Connection`, with one example of each in the prompt (use the made-up example images' data, not real users').
- Parse with `zod`. If parsing fails, retry once with a stricter prompt. If it fails again, return `{ ok: false, reason }` and the UI asks for a clearer screenshot ("Take the screenshot again without cropping the text").
- Return a `confidence` per field (`high` / `low`) so the Check page can flag doubtful values.
- The image lives only in memory for this request. Do not log it, store it, or forward it anywhere else.
- Rate limit: 10 reads per IP per hour.

---

## 6. Database (`db/schema.sql`)

Already drafted. Tables: `entries`, `matches`, `reports`. Key rules:
- No image columns.
- `song_key` (normalized song title) is indexed for candidate lookup; `fingerprint` (exact) is indexed too.
- The private management link holds a random token; only its **SHA-256 hash** is stored (`manage_token_hash`).
- Consent flags each have a timestamp, plus `terms_version`.
- Entries older than **90 days** are deleted by a scheduled job (a Vercel Cron job or a GitHub Actions workflow calling `api/cleanup.ts` with a secret).

---

## 7. Consent and safety rules (must be enforced in the API, not just the UI)

**Consent screen (first screen, nothing pre-ticked):**
1. I'm 18 or older. *(required)*
2. I agree to the Terms and Privacy Policy. *(required)*
3. My details may be compared with other people's to find my twin. *(required)*
4. If we match, the other person may see what my screenshots say about our shared music. *(optional; if off, matches show only "a match exists" to the other person)*
5. If we match and both agree, let my twin chat with me on AudioTwin. *(optional)*

**Rules**
- The API rejects any entry without consent 1, 2 and 3.
- Show only what the screenshots already show (city and country at most), never anything more precise.
- "Stop being findable" sets `findable = false`: the entry stops appearing in other people's results but is kept until deleted.
- "Delete my entry" removes the entry, its matches and its messages immediately.
- **Copied screenshots.** People often post Wrapped screens publicly, so someone could upload another person's screenshots and pose as them:
  - On a match, show each person what the **other person's twin card says about them** ("Their screenshot says their twin is near Lagos, 24, Leo. Is that you?"). Chat stays locked until that person taps **"Yes, that's me"**.
  - If two or more entries have the same connection card **and** the same twin card, mark the match **"Possibly copied: be careful"**.
  - The Upload page says: "Don't post these two screenshots publicly if you want to stay findable only by your twin."

---

## 7b. Chat and moderation (main safety goal: no sexual conversations)

**When chat opens:** only when both people have (a) ticked consent 5, (b) tapped "Yes, that's me" on the match, and (c) tapped **Start chat**. Either person can close the chat or block at any time.

**Every message is checked before the other person sees it** (`api/chat.ts`):
1. Length 1 to 1,000 characters, text only. Strip links (show "links aren't allowed").
2. Run it through a safety classifier on Cloudflare Workers AI (a Llama Guard model; put its id in `MODERATION_MODEL`). Also run a small keyword list in `shared/moderation.ts` as a fast first filter, since classifiers miss slang.
3. **Blocked, never delivered:** sexual content or sexual requests, sexual comments about appearance or bodies, requests for photos, harassment, hate, threats, and requests for money or payment details.
4. **Zero tolerance for anything suggesting a minor:** if a message says or implies either person is under 18 (for example "I'm 16"), block it, end the chat, hide both entries (`findable = false`) and flag for review. Do not continue the conversation in any form.
5. Blocked messages are replaced, for the sender only, with: "This message wasn't sent. AudioTwin is for talking about music, and sexual or abusive messages aren't allowed."

**Strikes:** each blocked message adds a strike to the sender. 3 strikes → chat closed and entry hidden, pending review. Reports from the other person also count.

**Phone numbers and social handles are allowed** (users exchange them at their own risk). When the system detects one, show both people a one-time notice: "You're about to share contact details. Only do this if you trust this person. AudioTwin can't protect you outside the app."

**Encryption and who can read messages**
- Messages are **not end-to-end encrypted**: the server must read each message to check it, and reported chats must be reviewable. Say this plainly on the Privacy page and at the top of each chat.
- They **are** encrypted in transit (HTTPS) and at rest (Neon encrypts its storage).
- Only the API reads messages. A human (the owner) sees a chat only through `/admin`, and only when it was reported or flagged.

**Other rules**
- Rate limit: 20 messages per minute per person.
- Every chat has **Report** and **Block** buttons, always visible.
- Messages are kept for 30 days (so reports can be reviewed), then deleted. They are also deleted when either person deletes their entry.
- A simple **review page** for the owner (`/admin`, protected by `ADMIN_SECRET`) lists flagged chats and reports, with Hide and Restore buttons.
- Show the chat safety rules at the top of every chat: "Keep it about music. No sexual messages. Be kind. Report anything that makes you uncomfortable."
- Classifiers are not perfect: never claim the chat is "100% safe".

## 8. Pages and UI

Phone-first. Max content width 480px, centered on desktop.

| Page | Content |
|---|---|
| **Consent** (`/`) | Short intro ("Find your music twin"), the 5 checkboxes, Continue. Footer disclaimer. |
| **Upload** | Two upload slots side by side (stacked on phones). Each slot shows its **example image** from `public/examples/` as a thumbnail with a caption: slot 1 "Your audio twin is close to…" (`example-twin-card.png`), slot 2 "How you're connected" (`example-connection-card.png`). Tapping a thumbnail opens it full size. Short help text: "In Wrapped, open Audio Twin and screenshot these two screens." No other fields. |
| **Check** | "Here's what we read." Read-only summary of both cards, with low-confidence values highlighted. Two buttons: **Looks right** and **Upload again**. No typing. |
| **Result** | One of three states (below). Shows the private manage link with a Copy button and a note to save it. |
| **Chat** (`/chat#token`) | One chat per confirmed match. Safety rules banner, messages (polling every 4 seconds), Report and Block buttons, Close chat. |
| **Manage** (`/manage#token`) | See matches, open chats, stop being findable, delete. |
| **Terms**, **Privacy** | Plain-language text (see §10). |

**Result states (exact wording)**
- **Match found:** "We found your twin." Card with the shared song, the artist hop and the reasons, plus "Their screenshot says their twin is near ... Is that you?". Buttons: "Yes, that's me", "Start chat" (unlocks when both agree) and "Report".
- **Possible match:** "This might be your twin." Same card, with the parts that matched and the ones that didn't.
- **No match found:** "No match found yet. We'll keep your entry, so if your twin uploads later, you'll both find each other." (If consent 4/5 allow it.)

---

## 9. Visual design: music-app feel, not a Spotify copy

Mood: a late-night listening room. Dark, glowing, playful, confident.

- **Do:** dark background, rounded cards, bold geometric headings, generous spacing, a soft **glowing ring** motif (two overlapping circles for "twins"), smooth subtle transitions.
- **Do not:** Spotify green `#1DB954`, the Spotify logo or wordmark, Spotify's fonts, copying Wrapped's exact layouts.
- **Tokens** (in `src/styles/theme.css`):
  - `--bg: #0d0d12`, `--surface: #17171f`, `--surface-2: #20202b`, `--text: #f2f0f7`, `--muted: #9a97a8`
  - `--accent: #b8a1ff` (soft violet), `--accent-2: #ff8a7a` (coral), `--glow: linear-gradient(135deg, var(--accent), var(--accent-2))`
  - `--ok: #7fe0b0`, `--warn: #ffd27a`, `--danger: #ff6b81`
  - Radius `16px` cards, `999px` buttons. Fonts: **Syne** (headings) and **Inter** (body) from Google Fonts.
- Accessibility: contrast AA, visible focus rings, every input has a label, works with keyboard only, respects `prefers-reduced-motion`.

---

## 10. Legal text (plain language; not legal advice)

**Footer on every page:** "A hobby project for fun and learning. Not affiliated with Spotify. 18+ only. Terms · Privacy · Manage my entry"

**Disclaimer (top of Terms):**
> AudioTwin is an independent, non-commercial project built by a student for fun and learning. It is not affiliated with, endorsed by, or connected to Spotify in any way. "Spotify" and "Wrapped" are trademarks of Spotify AB. Matches are suggestions, not guarantees. The site is provided "as is", without any promise that it will always work or stay online. Use it at your own risk: only share contact details you're comfortable sharing, and treat anyone you meet through the site as a stranger. You must be 18 or older.

**Privacy page must say:** what is stored (the details read from your two screenshots, consent records, chat messages for 30 days), that messages are checked automatically for safety and are not end-to-end encrypted, that a person reads a chat only if it is reported or flagged, what is not stored (screenshots), who can see what and when, the 90-day auto-delete, how to delete now, and a contact email (`VITE_CONTACT_EMAIL` env var; VITE_-prefixed so the browser build can read it).

---

## 11. Build phases and acceptance criteria

Do the phases in order. Stop at the end of each phase, report what was built, and wait for the owner.

| Phase | Build | Done when |
|---|---|---|
| **1. Engine** | `shared/types.ts`, `normalize.ts`, `match.ts`, fixtures, tests | All §4.6 tests pass in CI |
| **2. Reader** | `api/read-screenshot.ts` + zod schemas | Both example images in `public/examples/` and the owner's real screenshots (tested locally, never committed) return correct JSON; a wrong screenshot is rejected with a helpful message |
| **3. Database** | Run `schema.sql`; `api/entries.ts`, `entry.ts`, `delete.ts`, `visibility.ts` | Create, look up, hide and delete an entry end to end; consent rules enforced server-side |
| **4. UI** | Consent, Upload (with example images), Check, Result, Manage pages | Full flow works on a phone screen with screenshots only, no typing; two test entries with the same connection card show "Match found" |
| **5. Chat + safety** | `chat.ts`, `block.ts`, `report.ts`, `shared/moderation.ts` (+ tests), admin page, rate limits, auto-delete job, Terms and Privacy pages | Chat opens only after both accept; sexual and abusive test messages are blocked; an "I'm 16" message ends the chat and hides both entries; 3 strikes or 3 reports hide an entry; limits return HTTP 429 |
| **6. Launch** | README screenshots, final checks | 5 to 10 real testers complete the flow |

---

## 12. Definition of done (every change)

- `npm run typecheck`, `npm test` and `npm run build` pass.
- No secrets in code. No image data stored or logged.
- New logic in `shared/` has tests.
- The owner gets a plain explanation of what changed and why.
