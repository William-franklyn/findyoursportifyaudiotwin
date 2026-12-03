// Phase 2/5: sliding-window rate limiting per IP, using Upstash Redis (AGENTS.md section 2).
//
// Imports are dynamic and deferred into checkRateLimit's own try/catch, on purpose. A *static*
// top-level `import { Redis } from "@upstash/redis"` runs when Node loads this module, before
// any try/catch of ours exists in the call stack -- if that import itself throws (a version
// mismatch with the Node runtime, for example), it crashes the whole function with a raw,
// non-JSON error that bypasses safeHandler entirely. Loading the packages with `await import()`
// inside a try/catch means a broken dependency can only ever disable rate limiting, never take
// the whole request down with it.
import type { IncomingHttpHeaders } from "http";

type Window = `${number} ${"s" | "m" | "h" | "d"}`;
type RatelimitInstance = { limit(identifier: string): Promise<{ success: boolean }> };

let setupPromise: Promise<{
  makeLimiter: (prefix: string, limit: number, window: Window) => RatelimitInstance;
} | null> | null = null;

async function getSetup() {
  if (!setupPromise) {
    setupPromise = (async () => {
      try {
        const [{ Ratelimit }, { Redis }] = await Promise.all([import("@upstash/ratelimit"), import("@upstash/redis")]);
        if (!process.env.UPSTASH_REDIS_REST_URL || !process.env.UPSTASH_REDIS_REST_TOKEN) return null;
        const redis = new Redis({ url: process.env.UPSTASH_REDIS_REST_URL, token: process.env.UPSTASH_REDIS_REST_TOKEN });
        return {
          makeLimiter: (prefix: string, limit: number, window: Window) =>
            new Ratelimit({ redis, limiter: Ratelimit.slidingWindow(limit, window), prefix }) as RatelimitInstance,
        };
      } catch (e) {
        console.error("Could not set up Upstash rate limiting, disabling it:", e);
        return null;
      }
    })();
  }
  return setupPromise;
}

const limiters = new Map<string, RatelimitInstance>();

// True if the request is allowed. Fails OPEN (allows the request) whenever rate limiting isn't
// available for any reason -- not configured, a broken dependency, a network blip -- since it's
// a safety feature and should never be the reason a request fails outright.
export async function checkRateLimit(name: string, identifier: string, limit: number, window: Window): Promise<boolean> {
  try {
    const setup = await getSetup();
    if (!setup) return true;
    const key = `${name}:${limit}:${window}`;
    let limiter = limiters.get(key);
    if (!limiter) {
      limiter = setup.makeLimiter(`audiotwin:${name}`, limit, window);
      limiters.set(key, limiter);
    }
    const { success } = await limiter.limit(identifier);
    return success;
  } catch (e) {
    console.error(`Rate limit check failed for "${name}", allowing the request through:`, e);
    return true;
  }
}

export function clientIp(headers: IncomingHttpHeaders): string {
  const forwarded = headers["x-forwarded-for"];
  const ip = Array.isArray(forwarded) ? forwarded[0] : forwarded;
  return (ip ?? "unknown").split(",")[0]!.trim();
}
