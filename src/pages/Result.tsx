// Phase 4 (AGENTS.md section 8): Result page. One of three states, plus the private manage
// link. The self-check line ("Is that you?") is section 7's safety feature against copied
// screenshots: it's always shown on a match, regardless of the showsDetails consent choice,
// which only gates the song/artist details below it.
import { useState } from "react";
import type { CreateEntryResponse } from "../lib/api";
import { Card, PillButton } from "../components/ui";

function describeTwin(twin: { city: string; age: number | null; starSign: string | null }): string {
  const parts = [twin.city];
  if (twin.age !== null) parts.push(String(twin.age));
  if (twin.starSign) parts.push(twin.starSign);
  return parts.join(", ");
}

export function Result({ result }: { result: CreateEntryResponse }) {
  const [copied, setCopied] = useState(false);
  const manageUrl = result.manageToken ? `${window.location.origin}/manage#${result.manageToken}` : "";
  const best = result.matches?.[0];

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(manageUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard access can be denied; the link is also shown as plain text below.
    }
  }

  return (
    <div>
      {!best && (
        <Card>
          <h1 style={{ marginTop: 0 }}>No match found yet</h1>
          <p className="sub">We'll keep your entry, so if your twin uploads later, you'll both find each other.</p>
        </Card>
      )}
      {best && (
        <Card>
          <h1 style={{ marginTop: 0 }}>{best.tier === "match" ? "We found your twin." : "This might be your twin."}</h1>
          {best.possiblyCopied && (
            <div className="banner">Possibly copied: be careful. This might be someone else's screenshots.</div>
          )}
          <p>Their screenshot says their twin is near {describeTwin(best.theirTwin)}. Is that you?</p>
          {best.detailsHidden && <p className="sub">Your twin chose not to share the shared-music details yet.</p>}
          {!best.detailsHidden && best.reasons && (
            <ul>
              {best.reasons.map((r) => (
                <li key={r} className="sub">
                  {r}
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}
      <Card>
        <h2 style={{ marginTop: 0 }}>Your private manage link</h2>
        <p className="sub">
          Save this link. It's the only way to come back, see matches, chat, or delete your entry. Nobody else can
          use it.
        </p>
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <code style={{ wordBreak: "break-all", fontSize: 12 }}>{manageUrl}</code>
          <PillButton variant="secondary" onClick={copyLink}>
            {copied ? "Copied!" : "Copy"}
          </PillButton>
        </div>
      </Card>
      <p className="sub">Don't post your two screenshots publicly if you want to stay findable only by your twin.</p>
    </div>
  );
}
