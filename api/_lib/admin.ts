// Phase 5: protects the owner's /admin review page. The admin secret is never bundled into the
// browser build; the Admin page asks the owner to type it and sends it as a header each call.
import type { VercelRequest } from "@vercel/node";

export function isAdminAuthorized(req: VercelRequest): boolean {
  const secret = process.env.ADMIN_SECRET;
  if (!secret) return false;
  return req.headers.authorization === `Bearer ${secret}`;
}
