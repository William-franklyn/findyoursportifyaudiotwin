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

// Phone screenshots are often 2-5 MB. Base64-encoded for the JSON request, that can exceed the
// hosting platform's request body limit before our code even runs. Screenshots are mostly flat
// color and text, so downscaling and re-encoding as JPEG shrinks them drastically (usually well
// under 500 KB) with no visible loss for the vision model to read. This also means the image
// never needs to touch any storage: it's resized in memory, in the browser, then sent.
const MAX_DIMENSION = 1600;
const JPEG_QUALITY = 0.85;

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not load that image."));
    img.src = URL.createObjectURL(file);
  });
}

async function fileToCompressedDataUrl(file: File): Promise<string> {
  const img = await loadImage(file);
  try {
    const scale = Math.min(1, MAX_DIMENSION / Math.max(img.naturalWidth, img.naturalHeight));
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Could not process that image.");
    ctx.drawImage(img, 0, 0, width, height);
    return canvas.toDataURL("image/jpeg", JPEG_QUALITY);
  } finally {
    URL.revokeObjectURL(img.src);
  }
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
      const dataUrl = await fileToCompressedDataUrl(file);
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
