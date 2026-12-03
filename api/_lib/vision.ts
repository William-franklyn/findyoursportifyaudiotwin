// Phase 2: calls Groq's API to read one Audio Twin screenshot with a vision-capable model.
//
// Switched from Cloudflare Workers AI to Groq at the owner's request. Groq's chat completions
// endpoint is OpenAI-compatible: POST https://api.groq.com/openai/v1/chat/completions with
// Authorization: Bearer $GROQ_API_KEY. Check Groq's current model list for the best available
// vision-capable model and put its id in VISION_MODEL (env var), not in code. The chat-safety
// classifier (api/_lib/moderationModel.ts) still uses Cloudflare Workers AI; only this reader
// moved.
const GROQ_API_KEY = process.env.GROQ_API_KEY ?? "";
const VISION_MODEL = process.env.VISION_MODEL ?? "";

export class VisionModelError extends Error {}

interface GroqResponse {
  error?: { message?: string };
  choices?: { message?: { content?: string } }[];
}

// `imageDataUrl` is a full data URL ("data:image/jpeg;base64,...."). It is only ever held in
// memory for this one call: never written to disk, a database, or a log line.
export async function askVisionModel(imageDataUrl: string, prompt: string): Promise<string> {
  if (!GROQ_API_KEY || !VISION_MODEL) {
    throw new VisionModelError("Missing GROQ_API_KEY or VISION_MODEL.");
  }

  const r = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${GROQ_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: VISION_MODEL,
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: prompt },
            { type: "image_url", image_url: { url: imageDataUrl } },
          ],
        },
      ],
      max_tokens: 1000,
      temperature: 0,
    }),
  });

  let data: GroqResponse;
  try {
    data = (await r.json()) as GroqResponse;
  } catch {
    throw new VisionModelError(`Vision model returned a non-JSON response (HTTP ${r.status}).`);
  }
  if (data.error) {
    throw new VisionModelError(`Vision model call failed: ${data.error.message ?? "unknown error"}`);
  }
  const answer = data.choices?.[0]?.message?.content;
  if (typeof answer !== "string") {
    throw new VisionModelError("Vision model returned an unexpected response shape (HTTP " + r.status + ").");
  }
  return answer;
}
