// Phase 5 tests for shared/moderation.ts (AGENTS.md section 7b).
import { describe, expect, it } from "vitest";
import { checkMessage } from "./moderation.js";

describe("checkMessage", () => {
  it("allows an ordinary message about music", () => {
    const r = checkMessage("Hey! I loved that we both have Jesus Be The Name as a top song.");
    expect(r.allowed).toBe(true);
  });

  it("blocks sexual content", () => {
    expect(checkMessage("send me nudes").allowed).toBe(false);
  });

  it("blocks harassment", () => {
    expect(checkMessage("you're such a slut").allowed).toBe(false);
  });

  it("blocks requests for money", () => {
    expect(checkMessage("send me money on venmo @me").allowed).toBe(false);
  });

  it("strips links instead of blocking the whole message", () => {
    const r = checkMessage("check this out https://example.com/thing it's cool");
    expect(r.allowed).toBe(true);
    expect(r.hasLink).toBe(true);
    expect(r.cleanedBody).not.toContain("https://");
  });

  it("flags contact details without blocking", () => {
    const r = checkMessage("my number is 555-123-4567, text me");
    expect(r.allowed).toBe(true);
    expect(r.hasContactDetails).toBe(true);
  });

  it("zero tolerance: a message implying the sender is a minor is blocked", () => {
    const r = checkMessage("haha yeah I'm 15 lol");
    expect(r.allowed).toBe(false);
    expect(r.mentionsMinor).toBe(true);
  });

  it("rejects an empty message", () => {
    expect(checkMessage("").allowed).toBe(false);
  });

  it("rejects a message over 1000 characters", () => {
    expect(checkMessage("a".repeat(1001)).allowed).toBe(false);
  });

  it("checking the same text twice gives the same answer (no shared regex state bugs)", () => {
    const text = "check this link https://example.com twice";
    expect(checkMessage(text).hasLink).toBe(checkMessage(text).hasLink);
    expect(checkMessage(text).hasLink).toBe(true);
  });
});
