import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";

function getDb() {
  const url = process.env.POSTGRES_URL;
  if (!url) {
    throw new Error("POSTGRES_URL environment variable is required");
  }

  const sql = neon(url);
  return drizzle(sql, { schema });
}

export const db = getDb();
export * from "./schema";
