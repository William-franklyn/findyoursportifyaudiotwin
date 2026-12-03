// Phase 5 (AGENTS.md section 7b): fast first-pass filter before the safety classifier. The real
// classifier (a Llama Guard model) runs in api/chat.ts; this catches the obvious cases cheaply,
// and is the one place "mentions a minor" is checked, since that rule is zero tolerance and
// should not depend on a model call succeeding.
export interface MessageCheck {
  allowed: boolean;
  reason: "mentions_minor" | "length" | "sexual" | "harassment" | "money" | null;
  cleanedBody: string; // links replaced with a placeholder
  hasLink: boolean;
  hasContactDetails: boolean;
  mentionsMinor: boolean;
}

const SEXUAL_WORDS = [
  "nude", "nudes", "naked", "sext", "sexting", "porn", "dick pic", "send pics", "onlyfans",
  "hookup", "horny", "blowjob", "handjob", "my body", "your body", "turn me on",
];

const HARASSMENT_WORDS = ["kill yourself", "kys", "retard", "whore", "slut", "ugly freak"];

const THREAT_WORDS = ["i will hurt you", "i'll kill you", "i know where you live", "i'll find you"];

const MONEY_WORDS = [
  "venmo", "cashapp", "cash app", "paypal.me", "send money", "wire transfer", "gift card", "bitcoin wallet",
];

// Anything suggesting either person is a minor. Deliberately broad: a false positive here just
// costs a blocked message and a human review; a false negative is the thing section 7b is most
// worried about.
const MINOR_PATTERNS = [
  /\bi'?m\s+(?:only\s+)?1[0-7]\b/i,
  /\bi\s+am\s+(?:only\s+)?1[0-7]\b/i,
  /\b1[0-7]\s*(?:years?\s*old|y\.?o\.?)\b/i,
  /\bunder\s*18\b/i,
  /\bi'?m\s+a\s+minor\b/i,
  /\bstill\s+in\s+(?:middle|high)\s+school\b/i,
];

const LINK_PATTERN = /\bhttps?:\/\/\S+|\bwww\.\S+/gi; // for .replace(): global is fine there
const HAS_LINK_PATTERN = /\bhttps?:\/\/\S+|\bwww\.\S+/i; // for .test(): no "g", so no lastIndex bug
const PHONE_PATTERN = /(?:\+?\d[\s.-]?){7,15}/;
const HANDLE_WORDS = ["instagram", "insta", "snapchat", " snap ", "whatsapp", "telegram", "discord", "tiktok", "@"];

function includesAny(lowerText: string, words: string[]): boolean {
  return words.some((w) => lowerText.includes(w));
}

export function checkMessage(rawText: string): MessageCheck {
  const text = rawText.trim();
  const lower = ` ${text.toLowerCase()} `; // padded so " snap " can't match inside "snapped"

  const mentionsMinor = MINOR_PATTERNS.some((p) => p.test(text));
  if (mentionsMinor) {
    return { allowed: false, reason: "mentions_minor", cleanedBody: text, hasLink: false, hasContactDetails: false, mentionsMinor: true };
  }

  if (text.length < 1 || text.length > 1000) {
    return { allowed: false, reason: "length", cleanedBody: text, hasLink: false, hasContactDetails: false, mentionsMinor: false };
  }

  const hasLink = HAS_LINK_PATTERN.test(text);
  const cleanedBody = hasLink ? text.replace(LINK_PATTERN, "[link removed]").trim() : text;

  if (includesAny(lower, SEXUAL_WORDS)) {
    return { allowed: false, reason: "sexual", cleanedBody, hasLink, hasContactDetails: false, mentionsMinor: false };
  }
  if (includesAny(lower, HARASSMENT_WORDS) || includesAny(lower, THREAT_WORDS)) {
    return { allowed: false, reason: "harassment", cleanedBody, hasLink, hasContactDetails: false, mentionsMinor: false };
  }
  if (includesAny(lower, MONEY_WORDS)) {
    return { allowed: false, reason: "money", cleanedBody, hasLink, hasContactDetails: false, mentionsMinor: false };
  }

  const hasContactDetails = PHONE_PATTERN.test(text) || includesAny(lower, HANDLE_WORDS);

  return { allowed: true, reason: null, cleanedBody, hasLink, hasContactDetails, mentionsMinor: false };
}
