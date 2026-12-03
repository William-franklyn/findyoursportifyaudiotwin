# AudioTwin

**Find your Spotify Audio Twin.** Upload your Spotify Wrapped "Audio Twin" screenshots, and AudioTwin checks them against everyone else who uploaded to find the person Spotify matched you with.

> **A hobby project for fun and learning. Not affiliated with, endorsed by, or connected to Spotify.** "Spotify" and "Wrapped" are trademarks of Spotify AB. 18+ only.

---

## Why this exists

Spotify Wrapped 2026 pairs every listener with an anonymous **Audio Twin**: a stranger somewhere in the world with very similar taste. Spotify shows your twin's city, age, star sign, listening habits and the music you share, but there is no way to find or contact them.

AudioTwin lets people who **choose** to be found look for each other, with consent at every step.

## How it works

```mermaid
flowchart LR
    A["1. Accept terms<br/>(18+, consent boxes)"] --> B["2. Upload 2 screenshots<br/>(examples shown)"]
    B --> C["3. Vision model reads<br/>the screenshots"]
    C --> D["4. You check what it read<br/>(no typing)"]
    D --> E["5. Matching engine<br/>(plain rules, tested)"]
    E --> F{"Result"}
    F --> G["Match found"]
    F --> H["Possible match<br/>(with reasons)"]
    F --> I["No match found yet<br/>(we keep looking)"]
```

### The key idea: a shared fingerprint

Each person's Audio Twin result has two cards:

| Card | Example | About |
|---|---|---|
| **"Your audio twin is close to"** | Berlin, Germany · age 22 · Capricorn · late night · joined July 2023 | The **other** person |
| **"How you're connected"** | hop from All Nations Music to RAYE · 23 shared top artists · both played "Jesus Be The Name" 30+ times | **Both** people |

If two people are each other's twins, their **"How you're connected" cards should be the same**: same song, same number of shared artists, same two artists. AudioTwin uses that card as a fingerprint. Nobody types anything: everything comes from the two screenshots.

| Result | When |
|---|---|
| **Match found** | The two connection cards are the same: song, song artists, artist hop and shared-artist count. |
| **Possible match** | Same song and same artist hop, with one small difference (for example the model misread a number). The reasons are shown. |
| **No match found yet** | Nothing fits. The entry is kept (if the person agreed) so a twin who uploads later can still find them. |

## Privacy and safety

- **18+ only.**
- **Screenshots are never stored.** Only the few details read from them are saved.
- **Separate consent boxes**, never pre-ticked.
- **Moderated chat:** opens only when both twins agree. Text only. Every message is checked before delivery, and sexual or abusive messages are blocked. Anything suggesting a minor ends the chat immediately.
- Swapping numbers is allowed, at each person's own risk, with a clear warning.
- **Delete anytime** with a private link. "Stop being findable" hides an entry without deleting it.
- **Report button** on every match.
- Consent is recorded with the terms version and time.

## Tech stack

| Layer | Tools |
|---|---|
| Frontend | React 18, TypeScript (strict), Vite |
| API | Vercel serverless functions (TypeScript) |
| Reading screenshots | Open-weight vision model on Cloudflare Workers AI |
| Database | Neon (serverless Postgres), connected via Vercel's integration, with row-level security |
| Chat safety | Llama Guard classifier on Cloudflare Workers AI + keyword filter |
| Rate limiting | Upstash Redis |
| Tests | Vitest |
| CI | GitHub Actions: type-check, test, build |
| Hosting | Vercel |

## Project structure

```
audiotwin/
├── AGENTS.md              # full build spec for a coding agent
├── README.md
├── .env.example           # every environment variable, with notes
├── api/                   # Vercel serverless functions
│   ├── read-screenshot.ts # screenshot -> structured details (vision model)
│   ├── entries.ts         # save an entry, run matching, return the result
│   ├── entry.ts           # look up your own entry and matches (private link)
│   ├── chat.ts            # moderated chat between confirmed matches
│   ├── block.ts           # block a person
│   ├── visibility.ts      # stop / start being findable
│   ├── delete.ts          # delete your entry
│   └── report.ts          # report a match
├── shared/                # pure TypeScript used by both api/ and src/
│   ├── types.ts           # data shapes
│   ├── normalize.ts       # cleaning text, cities, artist sets
│   ├── match.ts           # the matching engine
│   ├── match.test.ts      # tests for the engine
│   ├── moderation.ts      # fast message filter before the safety classifier
│   ├── config.ts          # app name and settings in one place
│   └── fixtures/          # example entries for tests (made up)
├── src/                   # React app
│   ├── pages/             # Consent, Upload, Check, Result, Terms, Privacy, Manage
│   ├── components/
│   ├── lib/api.ts         # calls to /api
│   └── styles/theme.css   # design tokens
├── public/examples/       # made-up example screenshots shown on the Upload page
├── db/schema.sql          # tables, indexes, row-level security
└── .github/workflows/ci.yml
```

## Running it locally

```bash
npm install
cp .env.example .env.local   # fill in the keys
npm test                     # matching engine tests
npx vercel dev               # app + API on http://localhost:3000
```

Create the database by running `db/schema.sql` against your Neon database (the Neon SQL editor, or `psql "$DATABASE_URL" -f db/schema.sql`).

## Status

Under construction. See **AGENTS.md** for the build plan and acceptance criteria.

## Author

**William Frank Mahunda**, Computer Science, Alfred University
[GitHub](https://github.com/William-franklyn) · [LinkedIn](https://www.linkedin.com/in/william-frank-mahunda)
