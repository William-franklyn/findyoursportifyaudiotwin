// Phase 2/5: sliding-window rate limiting per IP, using Upstash Redis (AGENTS.md section 2).
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import type { IncomingHttpHeaders } from "http";

type Window = `${number} ${"s" | "m" | "h" | "d"}`;

const redis =
  process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN
    ? new Redis({ url: process.env.UPSTASH_REDIS_REST_URL, token: process.env.UPSTASH_REDIS_REST_TOKEN })
    : null;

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
// so local dev without Upstash credentials still works.
export async function checkRateLimit(name: string, identifier: string, limit: number, window: Window): Promise<boolean> {
  const limiter = limiterFor(name, limit, window);
  if (!limiter) return true;
  const { success } = await limiter.limit(identifier);
  return success;
}

export function clientIp(headers: IncomingHttpHeaders): string {
  const forwarded = headers["x-forwarded-for"];
  const ip = Array.isArray(forwarded) ? forwarded[0] : forwarded;
  return (ip ?? "unknown").split(",")[0]!.trim();
}
