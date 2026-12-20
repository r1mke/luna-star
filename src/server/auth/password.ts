// No "server-only": scripts/create-admin.ts reuses it (native module, never bundled for the client).
import { hash, verify } from "@node-rs/argon2";

/**
 * Password hashing: argon2id (library default) with the OWASP-recommended
 * minimum parameters (19 MiB memory, 2 iterations, parallelism 1).
 */
const OPTIONS = { memoryCost: 19_456, timeCost: 2, parallelism: 1 } as const;

export function hashPassword(password: string): Promise<string> {
  return hash(password, OPTIONS);
}

export async function verifyPassword(passwordHash: string, password: string): Promise<boolean> {
  try {
    return await verify(passwordHash, password);
  } catch {
    return false;
  }
}

let dummyHash: Promise<string> | undefined;

/**
 * Burns the same time as a real verification when the account does not
 * exist, so response timing does not reveal which e-mails are registered.
 */
export async function verifyAgainstDummy(password: string): Promise<false> {
  dummyHash ??= hashPassword("dummy-password-for-constant-time-checks");
  await verifyPassword(await dummyHash, password);
  return false;
}
