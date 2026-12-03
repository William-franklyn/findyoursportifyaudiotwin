// Phase 4 (AGENTS.md section 8): routes between Consent -> Upload -> Check -> Result, plus Manage, Terms, Privacy.
import { APP_NAME, TAGLINE } from "../shared/config";

export default function App() {
  // TODO(agent): replace this placeholder with the page flow
  return (
    <main>
      <h1>{APP_NAME}</h1>
      <p>{TAGLINE}. Coming soon.</p>
      <footer style={{ color: "var(--muted)", fontSize: 12, marginTop: 48 }}>
        A hobby project for fun and learning. Not affiliated with Spotify. 18+ only.
      </footer>
    </main>
  );
}
