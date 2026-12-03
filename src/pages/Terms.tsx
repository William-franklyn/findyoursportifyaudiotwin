// Phase 4 (AGENTS.md section 10): Terms page. Plain language; not legal advice.
import { Card, PillButton } from "../components/ui";

export function Terms({ onBack }: { onBack: () => void }) {
  return (
    <div>
      <h1>Terms</h1>
      <Card>
        <p>
          AudioTwin is an independent, non-commercial project built by a student for fun and learning. It is not
          affiliated with, endorsed by, or connected to Spotify in any way. "Spotify" and "Wrapped" are trademarks of
          Spotify AB. Matches are suggestions, not guarantees. The site is provided "as is", without any promise that
          it will always work or stay online. Use it at your own risk: only share contact details you're comfortable
          sharing, and treat anyone you meet through the site as a stranger. You must be 18 or older.
        </p>
        <p className="sub">Chat is checked automatically for safety and is not end-to-end encrypted. See the Privacy page for details.</p>
      </Card>
      <PillButton variant="secondary" onClick={onBack}>
        Back
      </PillButton>
    </div>
  );
}
