// Phase 4 (AGENTS.md section 8): Upload page. Two slots, each with its example image. No
// typing: every detail comes from reading the screenshot (api/read-screenshot.ts).
import { useRef, useState } from "react";
import type { Connection, TwinCard } from "../../shared/types";
import { readScreenshot, type Confidence } from "../lib/api";
import { Card, PillButton } from "../components/ui";

export interface Reading<T> {
  data: T;
  confidence: Confidence;
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error("Could not read that file."));
    reader.readAsDataURL(file);
  });
}

function Slot<T>({
  kind,
  title,
  caption,
  exampleSrc,
  reading,
  onRead,
}: {
  kind: "twin" | "connection";
  title: string;
  caption: string;
  exampleSrc: string;
  reading: Reading<T> | null;
  onRead: (reading: Reading<TwinCard> | Reading<Connection>) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<"idle" | "reading" | "error">("idle");
  const [error, setError] = useState<string | null>(null);

  async function handleFile(file: File) {
    setStatus("reading");
    setError(null);
    try {
      const dataUrl = await fileToDataUrl(file);
      if (kind === "twin") {
        const res = await readScreenshot("twin", dataUrl);
        if (!res.ok) {
          setStatus("error");
          setError(res.reason);
          return;
        }
        onRead({ data: res.data, confidence: res.confidence });
      } else {
        const res = await readScreenshot("connection", dataUrl);
        if (!res.ok) {
          setStatus("error");
          setError(res.reason);
          return;
        }
        onRead({ data: res.data, confidence: res.confidence });
      }
      setStatus("idle");
    } catch {
      setStatus("error");
      setError("Something went wrong reading that image. Please try again.");
    }
  }

  return (
    <Card>
      <div className={`upload-slot ${reading ? "filled" : ""}`}>
        <div style={{ display: "flex", justifyContent: "center", marginBottom: 10 }}>
          <a href={exampleSrc} target="_blank" rel="noreferrer" className="example-thumb">
            <img src={exampleSrc} alt={caption} />
            <span>{caption}</span>
          </a>
        </div>
        <p style={{ fontWeight: 600, marginBottom: 4 }}>{title}</p>
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          style={{ display: "none" }}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void handleFile(file);
          }}
        />
        <PillButton variant="secondary" onClick={() => inputRef.current?.click()} disabled={status === "reading"}>
          {status === "reading" ? "Reading..." : reading ? "Upload again" : "Choose screenshot"}
        </PillButton>
        {reading && status === "idle" && <p className="sub">Looks good.</p>}
        {error && <p className="sub" style={{ color: "var(--danger)" }}>{error}</p>}
      </div>
    </Card>
  );
}

export function Upload({
  twinReading,
  connectionReading,
  onRead,
  onContinue,
  onBack,
}: {
  twinReading: Reading<TwinCard> | null;
  connectionReading: Reading<Connection> | null;
  onRead: (kind: "twin" | "connection", reading: Reading<TwinCard> | Reading<Connection>) => void;
  onContinue: () => void;
  onBack: () => void;
}) {
  const bothRead = Boolean(twinReading && connectionReading);
  return (
    <div>
      <h1>Upload your screenshots</h1>
      <p className="sub">
        In Wrapped, open Audio Twin and screenshot these two screens. No other fields: everything
        comes from the screenshots.
      </p>
      <Slot
        kind="twin"
        title={'"Your audio twin is close to"'}
        caption="Example: twin card"
        exampleSrc="/examples/example-twin-card.png"
        reading={twinReading}
        onRead={(r) => onRead("twin", r)}
      />
      <Slot
        kind="connection"
        title={'"How you\'re connected"'}
        caption="Example: connection card"
        exampleSrc="/examples/example-connection-card.png"
        reading={connectionReading}
        onRead={(r) => onRead("connection", r)}
      />
      <div style={{ display: "flex", gap: 12 }}>
        <PillButton variant="secondary" onClick={onBack}>
          Back
        </PillButton>
        <PillButton onClick={onContinue} disabled={!bothRead}>
          Continue
        </PillButton>
      </div>
    </div>
  );
}
