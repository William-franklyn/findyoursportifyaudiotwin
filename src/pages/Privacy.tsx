// Phase 4 (AGENTS.md section 10): Privacy page.
//
// Note for the owner: CONTACT_EMAIL in .env.example was server-only (Vite only exposes
// VITE_-prefixed env vars to the browser), but this page needs to show it. Renamed it to
// VITE_CONTACT_EMAIL, since a contact address isn't sensitive.
import { Card, PillButton } from "../components/ui";

const CONTACT_EMAIL = import.meta.env.VITE_CONTACT_EMAIL || "the site owner (see the Terms page)";

export function Privacy({ onBack }: { onBack: () => void }) {
  return (
    <div>
      <h1>Privacy</h1>
      <Card>
        <h2 style={{ marginTop: 0 }}>What we store</h2>
        <p>
          The details read from your two screenshots (never the screenshots themselves), your consent choices with a
          timestamp, and chat messages for 30 days.
        </p>
        <h2>What we never store</h2>
        <p>Your screenshots. They are read in memory to answer your request, then discarded.</p>
        <h2>Chat</h2>
        <p>
          Every message is checked automatically for safety before the other person sees it. Messages are{" "}
          <strong>not end-to-end encrypted</strong>: the server has to read them to check them, and a reported chat
          can be reviewed. They are encrypted in transit (HTTPS) and at rest. A person (the site's owner) only ever
          reads a chat if it was reported or flagged, through a protected admin page. Classifiers are not perfect:
          this is not a claim that chat is 100% safe.
        </p>
        <h2>Who can see what</h2>
        <p>
          A match only ever sees what your screenshots say about your shared music if you allowed it. Everyone can
          see, for safety, what the other person's screenshot says their twin looks like, so copied screenshots are
          easier to catch.
        </p>
        <h2>Deleting your data</h2>
        <p>
          Use your private manage link any time to delete your entry, its matches, and its messages immediately.
          Entries are also auto-deleted after 90 days.
        </p>
        <h2>Contact</h2>
        <p className="sub">Questions? Reach out to {CONTACT_EMAIL}.</p>
      </Card>
      <PillButton variant="secondary" onClick={onBack}>
        Back
      </PillButton>
    </div>
  );
}
