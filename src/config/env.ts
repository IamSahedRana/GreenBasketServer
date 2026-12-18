import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(5000),
  MONGODB_URI: z.string().min(1).default("mongodb://127.0.0.1:27017/green-basket"),
  BETTER_AUTH_SECRET: z.string().min(1).default("dev-secret-change-me"),
  BETTER_AUTH_URL: z.string().min(1).default("http://localhost:3000"),
  CLIENT_URL: z.string().min(1).default("http://localhost:3000"),
  SERVER_URL: z.string().min(1).default("http://localhost:5000"),
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
  SSL_STORE_ID: z.string().optional(),
  SSL_STORE_PASSWORD: z.string().optional(),
  SSL_IS_LIVE: z.string().optional(),
  GEMINI_API_KEY: z.string().optional(),
  GEMINI_MODEL: z.string().optional(),
  IMGBB_API_KEY: z.string().optional(),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  ADMIN_EMAIL: z.string().optional(),
  ADMIN_PASSWORD: z.string().optional(),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const missing = parsed.error.issues.map(
    (issue) => `${issue.path.join(".")}: ${issue.message}`,
  );
  console.error("Missing or invalid environment variables.");
  console.error("Copy .env.example to .env and fill the required values:");
  for (const message of missing) {
    console.error(`- ${message}`);
  }
  process.exit(1);
}

export const env = parsed.data;

if (!process.env.MONGODB_URI) {
  console.warn("Warning: using default local MONGODB_URI. Set MONGODB_URI in .env for your database.");
}
if (!process.env.BETTER_AUTH_SECRET) {
  console.warn("Warning: using a dev BETTER_AUTH_SECRET. Set BETTER_AUTH_SECRET in .env before using auth.");
}
