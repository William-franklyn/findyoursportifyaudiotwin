// Phase 4 (AGENTS.md section 8): routes between Consent -> Upload -> Check -> Result, plus
// Manage, Chat, Terms, Privacy, Admin. No router library: the wizard steps are local state (they
// never need their own URL), while Manage/Chat/Terms/Privacy/Admin are real paths so a saved
// manage or chat link works on a fresh page load.
import { useEffect, useState } from "react";
import type { Connection, Consent, TwinCard } from "../shared/types";
import { createEntry, type CreateEntryResponse } from "./lib/api";
import { ConsentPage } from "./pages/Consent";
import { Upload, type Reading } from "./pages/Upload";
import { Check } from "./pages/Check";
import { Result } from "./pages/Result";
import { Manage } from "./pages/Manage";
import { Terms } from "./pages/Terms";
import { Privacy } from "./pages/Privacy";
import { Chat } from "./pages/Chat";
import { Admin } from "./pages/Admin";

function useRoute() {
  const [path, setPath] = useState(window.location.pathname);
  useEffect(() => {
    const onPop = () => setPath(window.location.pathname);
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  function navigate(next: string) {
    window.history.pushState({}, "", next);
    setPath(next);
  }
  return { path, navigate };
}

type Step = "consent" | "upload" | "check" | "result";

export default function App() {
  const { path, navigate } = useRoute();

  const [step, setStep] = useState<Step>("consent");
  const [consent, setConsent] = useState<Consent | null>(null);
  const [twinReading, setTwinReading] = useState<Reading<TwinCard> | null>(null);
  const [connectionReading, setConnectionReading] = useState<Reading<Connection> | null>(null);
  const [result, setResult] = useState<CreateEntryResponse | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  if (path === "/terms") return <Terms onBack={() => navigate("/")} />;
  if (path === "/privacy") return <Privacy onBack={() => navigate("/")} />;
  if (path.startsWith("/manage")) return <Manage />;
  if (path.startsWith("/chat")) return <Chat />;
  if (path.startsWith("/admin")) return <Admin />;

  async function handleLooksRight() {
    if (!consent || !twinReading || !connectionReading) return;
    setSubmitting(true);
    setSubmitError(null);
    const res = await createEntry(twinReading.data, connectionReading.data, consent);
    setSubmitting(false);
    if (!res.ok) {
      setSubmitError(res.reason ?? "Something went wrong. Please try again.");
      return;
    }
    setResult(res);
    setStep("result");
  }

  return (
    <main>
      {step === "consent" && (
        <ConsentPage
          onContinue={(c) => {
            setConsent(c);
            setStep("upload");
          }}
          onNavigate={navigate}
        />
      )}
      {step === "upload" && (
        <Upload
          twinReading={twinReading}
          connectionReading={connectionReading}
          onRead={(kind, reading) => (kind === "twin" ? setTwinReading(reading as Reading<TwinCard>) : setConnectionReading(reading as Reading<Connection>))}
          onContinue={() => setStep("check")}
          onBack={() => setStep("consent")}
        />
      )}
      {step === "check" && twinReading && connectionReading && (
        <Check
          twin={twinReading.data}
          twinConfidence={twinReading.confidence}
          connection={connectionReading.data}
          connectionConfidence={connectionReading.confidence}
          onLooksRight={() => void handleLooksRight()}
          onUploadAgain={() => setStep("upload")}
          submitting={submitting}
          error={submitError}
        />
      )}
      {step === "result" && result && <Result result={result} />}
    </main>
  );
}
