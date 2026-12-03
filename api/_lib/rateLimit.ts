// Phase 2/5: sliding-window rate limiting per IP, using Upstash Redis (AGENTS.md section 2).
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import type { IncomingHttpHeaders } from "http";

type Window = `${number} ${"s" | "m" | "h" | "d"}`;

function buildRedisClient(): Redis | null {
  if (!process.env.UPSTASH_REDIS_REST_URL || !process.env.UPSTASH_REDIS_REST_TOKEN) return null;
  try {
    return new Redis({ url: process.env.UPSTASH_REDIS_REST_URL, token: process.env.UPSTASH_REDIS_REST_TOKEN });
  } catch (e) {
    console.error("Could not create the Upstash Redis client, rate limiting is disabled:", e);
    return null;
  }
}

const redis = buildRedisClient();

const limiters = new Map<string, Ratelimit>();

function limiterFor(name: string, limit: number, window: Window): Ratelimit | null {
  if (!redis) return null;
  const key = `${name}:${limit}:${window}`;
  let limiter = limiters.get(key);
  if (!limiter) {
    limiter = new Ratelimit({ redis, limiter: Ratelimit.slidingWindow(limit, window), prefix: `audiotwin:${name}` });
    limiters.set(key, limiter);
  }
  return limiter;
}

// True if the request is allowed. Fails OPEN (allows the request) when Redis isn't configured,
// so local dev without Upstash credentials still works -- and also if the Redis call itself
// errors (bad credentials, a network blip), since rate limiting is a safety feature and should
// never be the reason a whole request crashes with a 500.
export async function checkRateLimit(name: string, identifier: string, limit: number, window: Window): Promise<boolean> {
  try {
    const limiter = limiterFor(name, limit, window);
    if (!limiter) return true;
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
