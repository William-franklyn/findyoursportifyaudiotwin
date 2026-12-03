// Phase 4 (AGENTS.md section 8): Consent page. Five checkboxes, nothing pre-ticked, three
// required. The API enforces the required ones too (api/entries.ts); this is just the UI gate.
import { useState } from "react";
import type { Consent } from "../../shared/types";
import { APP_NAME, TAGLINE } from "../../shared/config";
import { Card, Checkbox, PillButton, TwinRing } from "../components/ui";

const EMPTY_CONSENT: Consent = {
  isAdult: false,
  acceptsTerms: false,
  allowsMatching: false,
  showsDetails: false,
  wantsChat: false,
};

export function ConsentPage({
  onContinue,
  onNavigate,
}: {
  onContinue: (consent: Consent) => void;
  onNavigate: (path: string) => void;
}) {
  const [consent, setConsent] = useState<Consent>(EMPTY_CONSENT);
  const canContinue = consent.isAdult && consent.acceptsTerms && consent.allowsMatching;

  function link(path: string, label: string) {
    return (
      <a
        href={path}
        onClick={(e) => {
          e.preventDefault();
          onNavigate(path);
        }}
      >
        {label}
      </a>
    );
  }

  return (
    <div>
      <div style={{ textAlign: "center", marginBottom: 24 }}>
        <TwinRing size={72} />
        <h1>{APP_NAME}</h1>
        <p className="sub">{TAGLINE}</p>
      </div>
      <Card>
        <h2 style={{ marginTop: 0 }}>Find your music twin</h2>
        <p className="sub">
          Upload your Spotify Wrapped Audio Twin screenshots, and we'll check them against
          everyone else who uploaded, to find the person Spotify matched you with.
        </p>
        <Checkbox checked={consent.isAdult} onChange={(v) => setConsent({ ...consent, isAdult: v })} required>
          I'm 18 or older.
        </Checkbox>
        <Checkbox checked={consent.acceptsTerms} onChange={(v) => setConsent({ ...consent, acceptsTerms: v })} required>
          I agree to the {link("/terms", "Terms")} and {link("/privacy", "Privacy Policy")}.
        </Checkbox>
        <Checkbox checked={consent.allowsMatching} onChange={(v) => setConsent({ ...consent, allowsMatching: v })} required>
          My details may be compared with other people's to find my twin.
        </Checkbox>
        <Checkbox checked={consent.showsDetails} onChange={(v) => setConsent({ ...consent, showsDetails: v })}>
          If we match, the other person may see what my screenshots say about our shared music.
        </Checkbox>
        <Checkbox checked={consent.wantsChat} onChange={(v) => setConsent({ ...consent, wantsChat: v })}>
          If we match and both agree, let my twin chat with me on {APP_NAME}.
        </Checkbox>
        <PillButton onClick={() => canContinue && onContinue(consent)} disabled={!canContinue}>
          Continue
        </PillButton>
      </Card>
      <footer className="sub" style={{ textAlign: "center", marginTop: 24 }}>
        A hobby project for fun and learning. Not affiliated with Spotify. 18+ only.
        <br />
        {link("/terms", "Terms")} &middot; {link("/privacy", "Privacy")} &middot; {link("/manage", "Manage my entry")}
      </footer>
    </div>
  );
}
