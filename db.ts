// Phase 3: a single shared Neon client. Only api/ functions ever import this: the browser never
// talks to the database directly (AGENTS.md section 2).
import { neon } from "@neondatabase/serverless";

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error("Missing DATABASE_URL.");
}

export const sql = neon(databaseUrl);
