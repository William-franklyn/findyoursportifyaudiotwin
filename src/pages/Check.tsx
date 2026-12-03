// Phase 4 (AGENTS.md section 8): Check page. Read-only "Here's what we read." No typing:
// either it looks right, or the person uploads that screenshot again.
import type { Connection, TwinCard } from "../../shared/types";
import type { Confidence } from "../lib/api";
import { Card, ConfidenceValue, FieldLabel, PillButton } from "../components/ui";

function Row({ label, value, confidence }: { label: string; value: string; confidence?: "high" | "low" }) {
  return (
    <div style={{ marginBottom: 10 }}>
      <FieldLabel>{label}</FieldLabel>
      <div>
        <ConfidenceValue value={value} confidence={confidence} />
      </div>
    </div>
  );
}

export function Check({
  twin,
  twinConfidence,
  connection,
  connectionConfidence,
  onLooksRight,
  onUploadAgain,
  submitting,
  error,
}: {
  twin: TwinCard;
  twinConfidence: Confidence;
  connection: Connection;
  connectionConfidence: Confidence;
  onLooksRight: () => void;
  onUploadAgain: () => void;
  submitting: boolean;
  error: string | null;
}) {
  const hasLowConfidence =
    Object.values(twinConfidence).includes("low") || Object.values(connectionConfidence).includes("low");

  return (
    <div>
      <h1>Here's what we read</h1>
      {hasLowConfidence && (
        <div className="banner">
          A few values marked <span className="confidence-low">like this ?</span> might be misread. Double check
          them, or upload again for a clearer read.
        </div>
      )}
      <Card>
        <h2 style={{ marginTop: 0 }}>Your audio twin is close to</h2>
        <Row label="City" value={twin.city} confidence={twinConfidence.city} />
        <Row label="Country" value={twin.country} confidence={twinConfidence.country} />
        <Row label="Age" value={twin.age === null ? "Unknown" : String(twin.age)} confidence={twinConfidence.age} />
        <Row label="Star sign" value={twin.starSign ?? "Unknown"} confidence={twinConfidence.starSign} />
        <Row label="Listening time" value={twin.listeningTime} confidence={twinConfidence.listeningTime} />
        <Row label="Joined" value={twin.joinedMonth ?? "Unknown"} confidence={twinConfidence.joinedMonth} />
      </Card>
      <Card>
        <h2 style={{ marginTop: 0 }}>How you're connected</h2>
        <Row label="Shared song" value={connection.sharedSong} confidence={connectionConfidence.sharedSong} />
        <Row
          label="Song artists"
          value={connection.songArtists.join(", ")}
          confidence={connectionConfidence.songArtists}
        />
        <Row
          label="Shared top artists"
          value={String(connection.sharedTopArtists)}
          confidence={connectionConfidence.sharedTopArtists}
        />
        <Row
          label="Artist hop"
          value={connection.hopArtists.join(" -> ")}
          confidence={connectionConfidence.hopArtists}
        />
        <Row
          label="Played together at least"
          value={connection.playedAtLeast === null ? "Unknown" : `${connection.playedAtLeast} times`}
          confidence={connectionConfidence.playedAtLeast}
        />
      </Card>
      {error && <p style={{ color: "var(--danger)" }}>{error}</p>}
      <div style={{ display: "flex", gap: 12 }}>
        <PillButton variant="secondary" onClick={onUploadAgain} disabled={submitting}>
          Upload again
        </PillButton>
        <PillButton onClick={onLooksRight} disabled={submitting}>
          {submitting ? "Saving..." : "Looks right"}
        </PillButton>
      </div>
    </div>
  );
}
