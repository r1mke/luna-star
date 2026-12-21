import "server-only";

import { Prisma } from "@/generated/prisma/client";
import { issuesByPath } from "@/shared/schemas/admin-common";
import type { z } from "@/shared/validation/messages";

/** What every catalog admin action returns to its form. */
export type ActionResult<T = null> =
  | { ok: true; message: string; data: T }
  | { ok: false; message: string; fieldErrors: Record<string, string> };

/** A refused operation with a Bosnian explanation (optionally tied to a form field). */
export class CatalogError extends Error {
  constructor(
    message: string,
    readonly field?: string,
  ) {
    super(message);
    this.name = "CatalogError";
  }
}

export const ACTION_MESSAGES = {
  invalid: "Provjerite označena polja.",
  duplicate: "Ista vrijednost već postoji. Promijenite unos i pokušajte ponovo.",
  inUse: "Zapis je u upotrebi ili povezani zapis više ne postoji. Osvježite stranicu.",
  missing: "Zapis više ne postoji. Osvježite stranicu.",
  busy: "Neko drugi trenutno mijenja iste podatke. Pokušajte ponovo.",
  error: "Izmjena nije sačuvana. Pokušajte ponovo.",
} as const;

/** Database errors an admin can cause (races, references) → understandable messages. */
export function describeError(error: unknown): { message: string; field?: string } | null {
  if (error instanceof CatalogError) return { message: error.message, field: error.field };
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    switch (error.code) {
      case "P2002":
        return { message: ACTION_MESSAGES.duplicate };
      case "P2003":
      case "P2014":
        return { message: ACTION_MESSAGES.inUse };
      case "P2025":
        return { message: ACTION_MESSAGES.missing };
      case "P2034":
        return { message: ACTION_MESSAGES.busy };
    }
  }
  return null;
}

/**
 * Shared body of the catalog server actions: validate → run the service →
 * uniform result. The caller MUST `await requireAdmin()` first; this function
 * does no authorization.
 */
export async function runAction<S extends z.ZodType, T = null>(
  schema: S,
  input: unknown,
  run: (data: z.output<S>) => Promise<{ message: string; data: T }>,
): Promise<ActionResult<T>> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors = issuesByPath(parsed.error);
    return { ok: false, message: ACTION_MESSAGES.invalid, fieldErrors };
  }
  try {
    return { ok: true, ...(await run(parsed.data)) };
  } catch (error) {
    const known = describeError(error);
    if (known) {
      return {
        ok: false,
        message: known.message,
        fieldErrors: known.field ? { [known.field]: known.message } : {},
      };
    }
    console.error("Admin action failed:", error);
    return { ok: false, message: ACTION_MESSAGES.error, fieldErrors: {} };
  }
}
