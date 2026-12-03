// Phase 2: calls Cloudflare Workers AI's vision model to read one Audio Twin screenshot.
//
// Note for the owner: Cloudflare's request/response shape depends on which model you put in
// VISION_MODEL. This uses the "messages with an image_url content block" format (the same shape
// OpenAI's vision API uses), which is what Llama 3.2 Vision and most current Workers AI vision
// models expect. Check this against Cloudflare's docs for whichever model you actually pick, since
// there is no way to call a live model from here to confirm it.
const CF_ACCOUNT = process.env.CLOUDFLARE_ACCOUNT_ID ?? "";
const CF_TOKEN = process.env.CLOUDFLARE_API_TOKEN ?? "";
const VISION_MODEL = process.env.VISION_MODEL ?? "";

export class VisionModelError extends Error {}

interface WorkersAiResponse {
  success: boolean;
  errors?: unknown;
  result?: { response?: unknown };
}

// `imageDataUrl` is a full data URL ("data:image/jpeg;base64,...."). It is only ever held in
// memory for this one call: never written to disk, a database, or a log line.
export async function askVisionModel(imageDataUrl: string, prompt: string): Promise<string> {
  if (!CF_ACCOUNT || !CF_TOKEN || !VISION_MODEL) {
    throw new VisionModelError("Missing CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN or VISION_MODEL.");
  }

  const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${CF_ACCOUNT}/ai/run/${VISION_MODEL}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${CF_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({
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

  let data: WorkersAiResponse;
  try {
    data = (await r.json()) as WorkersAiResponse;
  } catch {
    throw new VisionModelError(`Vision model returned a non-JSON response (HTTP ${r.status}).`);
  }
  if (!data.success) {
    throw new VisionModelError(`Vision model call failed: ${JSON.stringify(data.errors ?? "unknown error")}`);
  }
  const answer = data.result?.response;
  return typeof answer === "string" ? answer : JSON.stringify(answer);
}
