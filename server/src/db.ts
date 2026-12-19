import { existsSync } from "node:fs";
import { resolve } from "node:path";
import dotenv from "dotenv";
import pg from "pg";

// Load server/.env if present, else root ../.env
const localEnv = resolve(process.cwd(), ".env");
const rootEnv = resolve(process.cwd(), "../.env");
dotenv.config({ path: existsSync(localEnv) ? localEnv : rootEnv });

export const DATA_DIR = existsSync(resolve(process.cwd(), "../data"))
  ? resolve(process.cwd(), "../data")
  : resolve(process.cwd(), "../../ps3_mock_kit");

export const pool = new pg.Pool({
  connectionString:
    process.env.DATABASE_URL ??
    "postgres://skillproof:skillproof@localhost:5434/skillproof",
});
