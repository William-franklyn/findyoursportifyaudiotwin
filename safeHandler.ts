// Every endpoint in this app always replies with JSON, including on its own errors, so the
// frontend (src/lib/api.ts) can show a real message. If a handler throws something that
// wasn't caught internally, Vercel would otherwise return its own plain-text/HTML error page
// instead -- which is exactly what surfaced as a confusing "Server error (HTTP 500)" with no
// useful detail. This wraps every handler as a last-resort net.
import type { VercelRequest, VercelResponse } from "@vercel/node";

type Handler = (req: VercelRequest, res: VercelResponse) => Promise<void> | void;

// TEMPORARY while tracking down the upload bug: include the real exception message in the
// response so it shows up directly on the Upload page, instead of only in Vercel's logs.
// This leaks a bit of server-side detail to the client, which is fine for now but should be
// turned back to a generic message (see the commented line below) once the bug is found.
const DEBUG = true;

export function safeHandler(handler: Handler): Handler {
  return async (req: VercelRequest, res: VercelResponse) => {
    try {
      await handler(req, res);
    } catch (e) {
      console.error("Unhandled error in API handler:", e);
      if (!res.headersSent) {
        const detail = e instanceof Error ? `${e.name}: ${e.message}` : String(e);
        res.status(500).json({
          ok: false,
          reason: DEBUG ? `Server crashed: ${detail}` : "Something went wrong on our end. Please try again.",
        });
      }
    }
  };
}
