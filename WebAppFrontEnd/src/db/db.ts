import { drizzle as drizzleNeon } from "drizzle-orm/neon-serverless";
import { drizzle as drizzlePostgres } from "drizzle-orm/node-postgres";
import { z } from "zod/v4";
import * as relations from "./relations";
import * as schema from "./schema";

export { db };

const dbConfigSchema = z.object({
  DATABASE_URL: z.string(),
  DATABASE_CONNECTOR: z.enum(["neon", "postgres"]).default("postgres"),
  DATABASE_LOGS: z.stringbool().default(false),
});

const dbConfig = dbConfigSchema.parse(process.env);

const props = {
  schema: { ...schema, ...relations },
  logger: dbConfig.DATABASE_LOGS,
};

const db =
  dbConfig.DATABASE_CONNECTOR === "neon"
    ? drizzleNeon(dbConfig.DATABASE_URL, props)
    : drizzlePostgres(dbConfig.DATABASE_URL, props);
