/**
 * Typed, validated environment variables. Import `env` instead of reading
 * `process.env` directly.
 *
 * - Server variables are validated on the server only and are never exposed
 *   to the browser (accessing one in client code throws).
 * - Client variables must be prefixed with NEXT_PUBLIC_ and are referenced
 *   literally below so Next.js can inline them into the client bundle.
 * - Validation fails fast at import time with a list of the offending
 *   variable names (never their values).
 * - `SKIP_ENV_VALIDATION=1` skips validation (lint-only contexts). Never set
 *   it for a running app.
 */
import { z } from "zod";

/** Treat empty strings (common in CI/hosting dashboards) as "not set". */
const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess((v) => (v === "" ? undefined : v), schema);

const serverSchema = z.object({
  DATABASE_URL: optional(
    z
      .string({ error: "is required" })
      .regex(/^postgres(ql)?:\/\//, { error: "must be a postgresql:// connection string" }),
  ),
  SITE_INDEXABLE: optional(z.enum(["true", "false"]).default("false")),
  NODE_ENV: optional(z.enum(["development", "test", "production"]).default("development")),
  /**
   * HMAC key for the order confirmation cookie. Required at runtime in
   * production (see `orderLookupSecret()`); optional here so `next build`
   * works without it.
   */
  ORDER_LOOKUP_SECRET: optional(
    z.string().min(32, { error: "must be at least 32 characters" }).optional(),
  ),
  /** Bearer token of /api/cron/* (Vercel Cron sends it). Unset: cron endpoints refuse everyone. */
  CRON_SECRET: optional(z.string().min(32, { error: "must be at least 32 characters" }).optional()),
  /** Encrypts session cookies (Auth.js). Required at production runtime; see authSecret(). */
  AUTH_SECRET: optional(z.string().min(32, { error: "must be at least 32 characters" }).optional()),
  /** Resend API key. Unset: e-mails go to the console (dev) / in-memory outbox (tests). */
  RESEND_API_KEY: optional(
    z.string().startsWith("re_", { error: "must start with re_" }).optional(),
  ),
  EMAIL_FROM: optional(z.string().min(3).default("Luna Star <onboarding@resend.dev>")),
  /** Image uploads (src/server/uploads). All three set: Cloudinary; otherwise local disk in dev. */
  CLOUDINARY_CLOUD_NAME: optional(
    z
      .string()
      .regex(/^[A-Za-z0-9_-]+$/)
      .optional(),
  ),
  CLOUDINARY_API_KEY: optional(z.string().optional()),
  CLOUDINARY_API_SECRET: optional(z.string().optional()),
  /** Shared rate limit counters (src/server/rate-limit.ts). Unset: counted per instance in memory. */
  UPSTASH_REDIS_REST_URL: optional(z.url({ protocol: /^https$/ }).optional()),
  UPSTASH_REDIS_REST_TOKEN: optional(z.string().optional()),
  /** "true" allows local-disk uploads with a production build (E2E, CI). Ignored on Vercel. */
  LOCAL_UPLOADS: optional(z.enum(["true", "false"]).default("false")),
  /** Set by Vercel ("1") on every build and function. */
  VERCEL: optional(z.string().optional()),
});

const clientSchema = z.object({
  NEXT_PUBLIC_SITE_URL: optional(z.url().default("http://localhost:3000")),
});

type ServerEnv = z.infer<typeof serverSchema>;
type ClientEnv = z.infer<typeof clientSchema>;
export type Env = ServerEnv & ClientEnv;

const isServer = typeof window === "undefined";
const skipValidation =
  process.env.SKIP_ENV_VALIDATION === "1" || process.env.SKIP_ENV_VALIDATION === "true";

// Client vars must be referenced one by one (no destructuring of process.env)
// so the bundler can inline them.
// On Vercel, fall back to the project's production domain (system env var that
// Vercel exposes to Next.js builds) until a custom domain is configured.
const vercelProductionUrl = process.env.NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL;
const clientRuntime: Record<keyof ClientEnv, string | undefined> = {
  NEXT_PUBLIC_SITE_URL:
    process.env.NEXT_PUBLIC_SITE_URL ||
    (vercelProductionUrl ? `https://${vercelProductionUrl}` : undefined),
};

function formatIssues(error: z.ZodError): string {
  return error.issues
    .map((issue) => `  - ${issue.path.join(".") || "(root)"}: ${issue.message}`)
    .join("\n");
}

function parseOrThrow<T extends z.ZodType>(schema: T, input: unknown): z.infer<T> {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw new Error(
      `❌ Invalid environment variables:\n${formatIssues(result.error)}\n` +
        "See .env.example for the required variables.",
    );
  }
  return result.data;
}

function createEnv(): Env {
  if (skipValidation) {
    return { ...process.env, ...clientRuntime } as unknown as Env;
  }

  const client = parseOrThrow(clientSchema, clientRuntime);
  if (!isServer) {
    // In the browser only client variables exist; guard against accidental
    // use of server secrets in client components.
    return new Proxy(client as Env, {
      get(target, prop) {
        if (
          typeof prop === "string" &&
          !(prop in clientSchema.shape) &&
          prop in serverSchema.shape
        ) {
          throw new Error(`❌ Server environment variable "${prop}" accessed on the client.`);
        }
        return Reflect.get(target, prop);
      },
    });
  }

  const server = parseOrThrow(serverSchema, {
    DATABASE_URL: process.env.DATABASE_URL,
    SITE_INDEXABLE: process.env.SITE_INDEXABLE,
    NODE_ENV: process.env.NODE_ENV,
    ORDER_LOOKUP_SECRET: process.env.ORDER_LOOKUP_SECRET,
    CRON_SECRET: process.env.CRON_SECRET,
    AUTH_SECRET: process.env.AUTH_SECRET,
    RESEND_API_KEY: process.env.RESEND_API_KEY,
    EMAIL_FROM: process.env.EMAIL_FROM,
    CLOUDINARY_CLOUD_NAME: process.env.CLOUDINARY_CLOUD_NAME,
    CLOUDINARY_API_KEY: process.env.CLOUDINARY_API_KEY,
    CLOUDINARY_API_SECRET: process.env.CLOUDINARY_API_SECRET,
    UPSTASH_REDIS_REST_URL: process.env.UPSTASH_REDIS_REST_URL,
    UPSTASH_REDIS_REST_TOKEN: process.env.UPSTASH_REDIS_REST_TOKEN,
    LOCAL_UPLOADS: process.env.LOCAL_UPLOADS,
    VERCEL: process.env.VERCEL,
  });
  // A production server must never fall back to the dev secret. `next build`
  // also runs with NODE_ENV=production but needs no secret, so it is exempt.
  const isBuild = process.env.NEXT_PHASE === "phase-production-build";
  if (server.NODE_ENV === "production" && !isBuild && !server.AUTH_SECRET) {
    throw new Error(
      "❌ Invalid environment variables:\n  - AUTH_SECRET: is required in production\n" +
        "See .env.example for the required variables.",
    );
  }
  return { ...server, ...client };
}

export const env: Env = createEnv();

/** Development/test-only fallback; production requires AUTH_SECRET (checked above). */
const DEV_AUTH_SECRET = "dev-only-insecure-auth-secret-never-use-in-production";

/** Secret for session cookies. Throws in production when AUTH_SECRET is missing. */
export function authSecret(): string {
  if (env.AUTH_SECRET) return env.AUTH_SECRET;
  if (env.NODE_ENV === "production") throw new Error("AUTH_SECRET is required in production");
  return DEV_AUTH_SECRET;
}

/** Whether search engines may index the site (production launch only). */
export const isIndexable = (): boolean => env.SITE_INDEXABLE === "true";
