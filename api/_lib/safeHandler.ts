// Every endpoint in this app always replies with JSON, including on its own errors, so the
// frontend (src/lib/api.ts) can show a real message. If a handler throws something that
// wasn't caught internally, Vercel would otherwise return its own plain-text/HTML error page
// instead -- which is exactly what surfaced as a confusing "Server error (HTTP 500)" with no
// useful detail. This wraps every handler as a last-resort net.
import type { VercelRequest, VercelResponse } from "@vercel/node";

type Handler = (req: VercelRequest, res: VercelResponse) => Promise<void> | void;

export function safeHandler(handler: Handler): Handler {
  return async (req: VercelRequest, res: VercelResponse) => {
    try {
      await handler(req, res);
    } catch (e) {
      console.error("Unhandled error in API handler:", e);
      if (!res.headersSent) {
        res.status(500).json({ ok: false, reason: "Something went wrong on our end. Please try again." });
      }
    }
  };
}
