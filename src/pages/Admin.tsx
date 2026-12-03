// Phase 5 (AGENTS.md section 7b): a simple review page for the owner. Protected by
// ADMIN_SECRET, typed in here and sent as a header on each call; never bundled into the
// browser build (api/_lib/admin.ts checks it server-side).
import { useState } from "react";
import { Card, PillButton } from "../components/ui";

interface FlaggedEntry {
  id: string;
  twin_city: string;
  twin_country: string;
  findable: boolean;
  report_count: number;
  strikes: number;
  created_at: string;
}
interface ReportRow {
  id: string;
  created_at: string;
  reason: string | null;
  match_id: string;
}
interface FlaggedMessage {
  id: string;
  created_at: string;
  body: string;
  flag: string | null;
}
interface AdminData {
  flaggedEntries: FlaggedEntry[];
  reports: ReportRow[];
  flaggedMessages: FlaggedMessage[];
}

export function Admin() {
  const [secret, setSecret] = useState("");
  const [authed, setAuthed] = useState(false);
  const [data, setData] = useState<AdminData | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function load(currentSecret: string) {
    setError(null);
    const res = await fetch("/api/admin", { headers: { Authorization: `Bearer ${currentSecret}` } });
    const json = (await res.json()) as { ok: boolean; reason?: string } & Partial<AdminData>;
    if (!json.ok) {
      setError(json.reason ?? "Wrong secret.");
      setAuthed(false);
      return;
    }
    setAuthed(true);
    setData({ flaggedEntries: json.flaggedEntries ?? [], reports: json.reports ?? [], flaggedMessages: json.flaggedMessages ?? [] });
  }

  async function setFindable(entryId: string, findable: boolean) {
    await fetch("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${secret}` },
      body: JSON.stringify({ entryId, findable }),
    });
    await load(secret);
  }

  if (!authed) {
    return (
      <Card>
        <h1 style={{ marginTop: 0 }}>Admin</h1>
        <input
          type="password"
          value={secret}
          onChange={(e) => setSecret(e.target.value)}
          placeholder="Admin secret"
          style={{
            width: "100%",
            padding: 10,
            marginBottom: 12,
            borderRadius: 8,
            border: "none",
            background: "var(--surface-2)",
            color: "var(--text)",
          }}
        />
        <PillButton onClick={() => void load(secret)}>Unlock</PillButton>
        {error && <p style={{ color: "var(--danger)" }}>{error}</p>}
      </Card>
    );
  }

  return (
    <div>
      <h1>Admin review</h1>
      <h2>Flagged or hidden entries</h2>
      {data?.flaggedEntries.length === 0 && <p className="sub">Nothing flagged.</p>}
      {data?.flaggedEntries.map((e) => (
        <Card key={e.id}>
          <p className="sub">
            {e.twin_city}, {e.twin_country} &middot; reports {e.report_count} &middot; strikes {e.strikes} &middot;{" "}
            {e.findable ? "findable" : "hidden"}
          </p>
          <PillButton variant={e.findable ? "danger" : "secondary"} onClick={() => void setFindable(e.id, !e.findable)}>
            {e.findable ? "Hide" : "Restore"}
          </PillButton>
        </Card>
      ))}
      <h2>Reports</h2>
      {data?.reports.length === 0 && <p className="sub">No reports.</p>}
      {data?.reports.map((r) => (
        <Card key={r.id}>
          <p className="sub">{new Date(r.created_at).toLocaleString()}</p>
          <p>{r.reason ?? "No reason given."}</p>
        </Card>
      ))}
      <h2>Blocked messages</h2>
      {data?.flaggedMessages.length === 0 && <p className="sub">None blocked yet.</p>}
      {data?.flaggedMessages.map((m) => (
        <Card key={m.id}>
          <p className="sub">
            {new Date(m.created_at).toLocaleString()} &middot; flag: {m.flag ?? "unknown"}
          </p>
          <p>{m.body}</p>
        </Card>
      ))}
    </div>
  );
}
