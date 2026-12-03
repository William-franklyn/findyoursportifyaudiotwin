// Phase 5 (AGENTS.md section 7b): the safety classifier for chat, a Llama Guard model on
// Cloudflare Workers AI. shared/moderation.ts's keyword filter runs first (cheap); this runs on
// whatever that filter doesn't already block, to catch what a keyword list misses.
//
// Note for the owner: this assumes Llama Guard's usual reply format ("safe", or "unsafe" plus
// category codes on the next line). Double check this against whatever MODERATION_MODEL you
// configure, since there is no live model to confirm it from here.
const CF_ACCOUNT = process.env.CLOUDFLARE_ACCOUNT_ID ?? "";
const CF_TOKEN = process.env.CLOUDFLARE_API_TOKEN ?? "";
const MODERATION_MODEL = process.env.MODERATION_MODEL ?? "";

export interface ClassifierResult {
  safe: boolean;
  categories: string[];
}

interface WorkersAiResponse {
  success?: boolean;
  result?: { response?: unknown };
}

// Fails CLOSED (blocks the message) if the classifier isn't configured or errors: for chat
// safety, that is the right direction to fail in.
export async function classifyMessage(text: string): Promise<ClassifierResult> {
  if (!CF_ACCOUNT || !CF_TOKEN || !MODERATION_MODEL) {
    return { safe: false, categories: ["classifier_not_configured"] };
  }
  try {
    const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${CF_ACCOUNT}/ai/run/${MODERATION_MODEL}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${CF_TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify({ messages: [{ role: "user", content: text }] }),
    });
    const data = (await r.json()) as WorkersAiResponse;
    if (!data.success) return { safe: false, categories: ["classifier_error"] };
    const answer = typeof data.result?.response === "string" ? data.result.response : JSON.stringify(data.result?.response ?? "");
    const lines = answer.trim().split("\n");
    if ((lines[0] ?? "").trim().toLowerCase() === "safe") return { safe: true, categories: [] };
    return { safe: false, categories: lines.slice(1) };
  } catch {
    return { safe: false, categories: ["classifier_error"] };
  }
}
