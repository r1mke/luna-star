/**
 * Single source of truth for input limits shared by the database, the server
 * and the frontend (forms).
 *
 * - zod schemas in `src/shared/schemas/` use these values.
 * - Prisma `@db.VarChar(n)` columns must use the same numbers;
 *   `limits.consistency.test.ts` fails when they drift apart.
 *
 * Change a limit here, then update the Prisma column + create a migration.
 */
export const LIMITS = {
  SETTING_KEY_MAX: 64,
  SETTING_VALUE_MAX: 2000,
  PERSON_NAME_MAX: 80,
  EMAIL_MAX: 254,
  PHONE_MAX: 20,
  ADDRESS_MAX: 160,
  NOTE_MAX: 500,
} as const;

export type LimitKey = keyof typeof LIMITS;
