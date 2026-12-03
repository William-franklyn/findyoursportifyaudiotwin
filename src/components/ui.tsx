// Shared UI pieces: cards, pill buttons, the twin-ring motif, and form fields (AGENTS.md
// section 9). Plain CSS using the tokens in src/styles/theme.css; no UI framework.
import type { CSSProperties, ReactNode } from "react";

export function Card({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return (
    <div className="card" style={style}>
      {children}
    </div>
  );
}

export function PillButton({
  children,
  onClick,
  variant = "primary",
  disabled,
  type = "button",
}: {
  children: ReactNode;
  onClick?: () => void;
  variant?: "primary" | "secondary" | "danger";
  disabled?: boolean;
  type?: "button" | "submit";
}) {
  return (
    <button type={type} className={`pill pill-${variant}`} onClick={onClick} disabled={disabled}>
      {children}
    </button>
  );
}

export function Checkbox({
  checked,
  onChange,
  children,
  required,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  children: ReactNode;
  required?: boolean;
}) {
  return (
    <label className="checkbox-row">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} required={required} />
      <span>{children}</span>
    </label>
  );
}

// The two-overlapping-circles "twins" motif (AGENTS.md section 9).
export function TwinRing({ size = 64 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" className="twin-ring">
      <circle cx="26" cy="32" r={size * 0.32} />
      <circle cx="38" cy="32" r={size * 0.32} />
    </svg>
  );
}

export function FieldLabel({ children }: { children: ReactNode }) {
  return <div className="field-label">{children}</div>;
}

// Shows a value, flagging it when the vision model wasn't confident it read it correctly
// (AGENTS.md section 5: the Check page must surface doubtful values).
export function ConfidenceValue({ value, confidence }: { value: string; confidence?: "high" | "low" }) {
  return (
    <span className={confidence === "low" ? "confidence-low" : undefined}>
      {value}
      {confidence === "low" && (
        <span className="confidence-flag" title="Not sure this was read correctly">
          {" "}
          ?
        </span>
      )}
    </span>
  );
}

export function ExampleThumb({ src, caption }: { src: string; caption: string }) {
  return (
    <a href={src} target="_blank" rel="noreferrer" className="example-thumb">
      <img src={src} alt={caption} />
      <span>{caption}</span>
    </a>
  );
}
