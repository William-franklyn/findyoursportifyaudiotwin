// Phase 4 (AGENTS.md section 8): Manage page. See matches, open chats, stop being findable,
// delete. The token lives in the URL hash, which browsers never send to a server, so it can
// only ever be read here, client-side.
import { useEffect, useState } from "react";
import { deleteEntry, getMyEntry, setFindable, type MyEntryResponse } from "../lib/api";
import { Card, PillButton } from "../components/ui";

function tokenFromHash(): string | null {
  const hash = window.location.hash.slice(1);
  return hash.length > 0 ? decodeURIComponent(hash) : null;
}

export function Manage() {
  const [token] = useState<string | null>(tokenFromHash);
  const [data, setData] = useState<MyEntryResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!token) {
      setError("This page needs your private manage link (the part after the # is missing).");
      return;
    }
    void getMyEntry(token).then((res) => {
      if (res.ok) setData(res);
      else setError(res.reason ?? "Could not load your entry.");
    });
  }, [token]);

  if (error) {
    return (
      <Card>
        <p>{error}</p>
      </Card>
    );
  }
  if (!data?.entry) {
    return (
      <Card>
        <p className="sub">Loading...</p>
      </Card>
    );
  }

  const { entry, matches = [] } = data;

  async function toggleFindable() {
    if (!token) return;
    setBusy(true);
    const res = await setFindable(token, !entry!.findable);
    setBusy(false);
    if (res.ok) setData({ ...data!, entry: { ...entry!, findable: !entry!.findable } });
  }

  async function handleDelete() {
    if (!token) return;
    if (!window.confirm("Delete your entry, matches and messages? This can't be undone.")) return;
    setBusy(true);
    const res = await deleteEntry(token);
    setBusy(false);
    if (res.ok) {
      window.location.href = "/";
    } else {
      setError(res.reason ?? "Could not delete your entry.");
    }
  }

  return (
    <div>
      <h1>Manage your entry</h1>
      <Card>
        <p className="sub">
          {entry.findable
            ? "You are findable: new uploads can match with you."
            : "You stopped being findable. Existing matches and chats still work."}
        </p>
        <PillButton variant="secondary" onClick={toggleFindable} disabled={busy}>
          {entry.findable ? "Stop being findable" : "Be findable again"}
        </PillButton>
      </Card>
      <h2>Your matches</h2>
      {matches.length === 0 && <p className="sub">No matches yet. We'll keep looking.</p>}
      {matches.map((m) => (
        <Card key={m.matchId}>
          <p style={{ fontWeight: 600 }}>
            {m.tier === "match" ? "Match" : "Possible match"}
            {m.possiblyCopied && " · possibly copied: be careful"}
          </p>
          <p className="sub">
            Their twin: {m.theirTwin.city}, {m.theirTwin.country}
          </p>
          {m.chatOpen ? (
            <PillButton
              onClick={() => {
                window.location.href = `/chat#token=${encodeURIComponent(token!)}&match=${m.matchId}`;
              }}
            >
              Open chat
            </PillButton>
          ) : (
            <p className="sub">
              {m.chatClosed
                ? "Chat closed."
                : m.readyToStartChat
                  ? "You've both confirmed it's really you. Start a chat from here once both of you tap Start chat."
                  : "Chat opens once you both confirm it's really you and both opt in to chat."}
            </p>
          )}
          {!m.chatClosed && (
            <PillButton
              variant="secondary"
              onClick={() => {
                window.location.href = `/chat#token=${encodeURIComponent(token!)}&match=${m.matchId}`;
              }}
            >
              View match
            </PillButton>
          )}
        </Card>
      ))}
      <PillButton variant="danger" onClick={handleDelete} disabled={busy}>
        Delete my entry
      </PillButton>
    </div>
  );
}
