import { defineConfig } from "drizzle-kit";

// Use non-pooling URL for migrations (DDL operations need direct connection)
const databaseUrl = process.env.POSTGRES_URL_NON_POOLING;
if (!databaseUrl) {
  throw new Error("POSTGRES_URL_NON_POOLING environment variable is required");
}

export default defineConfig({
  schema: "./lib/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    url: databaseUrl,
  },
});
