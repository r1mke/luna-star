import "server-only";

import { alreadyRegisteredTemplate } from "@/emails/auth";
import { Prisma, type AuthTokenType } from "@/generated/prisma/client";
import { absoluteUrl } from "@/server/absolute-url";
import { db } from "@/server/db";
import { sendEmail } from "@/server/email/send";
import { sendTemplate } from "@/server/email/send-template";
import { loginSchema, type Register } from "@/shared/schemas/auth";

import { hashPassword, verifyAgainstDummy, verifyPassword } from "./password";
import { canStartSession, type LoginScope, type Role } from "./policy";
import { hitLimits } from "./rate-limits";
import { generateToken, hashToken, tokenExpiry } from "./tokens";

/**
 * Auth flows (I/O). Server actions stay thin: parse → call these → respond.
 * Every public function returns the same result whether or not the e-mail
 * belongs to an account.
 *
 * E-mails are handed to `defer` (server actions pass Next's `after()`), so
 * sending time never shows up in the response time. Without `defer` they are
 * awaited before returning (tests, scripts).
 */
export type Defer = (task: () => Promise<unknown>) => void;
type Tx = Prisma.TransactionClient;

function scheduler(defer?: Defer) {
  const pending: Promise<unknown>[] = [];
  return {
    run(task: () => Promise<unknown>) {
      if (defer) defer(task);
      else pending.push(task());
    },
    flush: () => Promise.all(pending),
  };
}

async function issueToken(tx: Tx, userId: string, type: AuthTokenType): Promise<string> {
  // Only the newest link of each kind stays valid.
  await tx.authToken.deleteMany({ where: { userId, type } });
  const raw = generateToken();
  await tx.authToken.create({
    data: { userId, type, tokenHash: hashToken(raw), expiresAt: tokenExpiry(type) },
  });
  return raw;
}

/**
 * Consumes a token atomically: the row is deleted inside the caller's
 * transaction, so a concurrent second use deletes 0 rows and fails, and a
 * rollback of the protected action restores the token.
 */
async function consumeToken(tx: Tx, raw: string, type: AuthTokenType): Promise<string | null> {
  const token = await tx.authToken.findUnique({ where: { tokenHash: hashToken(raw) } });
  if (!token || token.type !== type || token.expiresAt <= new Date()) return null;
  const { count } = await tx.authToken.deleteMany({ where: { id: token.id } });
  return count === 1 ? token.userId : null;
}

/** Plan 3.2: guest orders placed with this (now verified) e-mail join the account. */
async function linkGuestOrders(tx: Tx, userId: string, email: string): Promise<number> {
  const { count } = await tx.order.updateMany({
    where: { email: email.toLowerCase(), userId: null },
    data: { userId },
  });
  return count;
}

function sendVerification(user: { email: string; name: string | null }, raw: string) {
  const url = absoluteUrl(`/potvrda-emaila?token=${encodeURIComponent(raw)}`);
  return sendTemplate({
    key: "account.verify-email",
    to: user.email,
    vars: { customerName: user.name, actionUrl: url },
  });
}

// ---------------------------------------------------------------------------
// Login
// ---------------------------------------------------------------------------

export type AuthenticateResult =
  | { status: "ok"; user: { id: string; role: Role; sessionVersion: number } }
  | { status: "invalid" }
  | { status: "rate_limited" };

/**
 * Verifies credentials for a new session. Unknown e-mail, wrong password,
 * unverified, blocked, or (admin scope) non-staff account all return
 * "invalid" after the same password-hash work.
 */
export async function authenticate(input: {
  email: unknown;
  password: unknown;
  scope: LoginScope;
  ip: string;
}): Promise<AuthenticateResult> {
  const parsed = loginSchema.safeParse({ email: input.email, password: input.password });
  if (!parsed.success) return { status: "invalid" };
  const { email, password } = parsed.data;

  const allowed =
    input.scope === "admin"
      ? await hitLimits([
          ["adminLogin", `${input.ip}:${email}`],
          ["loginIp", input.ip],
        ])
      : await hitLimits([
          ["loginIp", input.ip],
          ["loginEmail", email],
        ]);
  if (!allowed) return { status: "rate_limited" };

  const user = await db.user.findUnique({
    where: { email },
    select: {
      id: true,
      role: true,
      isBlocked: true,
      emailVerified: true,
      passwordHash: true,
      sessionVersion: true,
    },
  });
  const passwordOk = user?.passwordHash
    ? await verifyPassword(user.passwordHash, password)
    : await verifyAgainstDummy(password);

  if (!user || !passwordOk || !canStartSession(user, input.scope)) return { status: "invalid" };
  return {
    status: "ok",
    user: { id: user.id, role: user.role, sessionVersion: user.sessionVersion },
  };
}

// ---------------------------------------------------------------------------
// Registration and e-mail verification
// ---------------------------------------------------------------------------

export type PublicResult = { status: "ok" } | { status: "rate_limited" };

export async function registerUser(
  input: Register,
  { ip, defer }: { ip: string; defer?: Defer },
): Promise<PublicResult> {
  if (!(await hitLimits([["registerIp", ip]]))) return { status: "rate_limited" };
  const mail = scheduler(defer);

  // Hash first in every branch so both paths cost the same.
  const passwordHash = await hashPassword(input.password);

  const existing = await db.user.findUnique({
    where: { email: input.email },
    select: { id: true, name: true, email: true, emailVerified: true, isBlocked: true },
  });

  if (!existing) {
    try {
      const raw = await db.$transaction(async (tx) => {
        const user = await tx.user.create({
          data: {
            email: input.email,
            name: input.name,
            phone: input.phone ?? null,
            passwordHash,
            role: "CUSTOMER",
          },
          select: { id: true },
        });
        return issueToken(tx, user.id, "EMAIL_VERIFICATION");
      });
      mail.run(() => sendVerification({ email: input.email, name: input.name }, raw));
      await mail.flush();
      return { status: "ok" };
    } catch (e) {
      // A concurrent registration won the unique e-mail: same answer.
      if (!(e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002")) throw e;
      return { status: "ok" };
    }
  }

  // The address is taken. Answer exactly as above; tell the owner by e-mail
  // (rate-limited per address so this cannot be used to spam someone).
  if (!existing.isBlocked && (await hitLimits([["registerEmail", existing.email]]))) {
    if (!existing.emailVerified) {
      const raw = await db.$transaction((tx) => issueToken(tx, existing.id, "EMAIL_VERIFICATION"));
      mail.run(() => sendVerification(existing, raw));
    } else {
      mail.run(() =>
        sendEmail({
          to: existing.email,
          templateKey: "auth.already-registered",
          ...alreadyRegisteredTemplate({
            name: existing.name,
            loginUrl: absoluteUrl("/prijava"),
            resetUrl: absoluteUrl("/zaboravljena-lozinka"),
          }),
        }),
      );
    }
  }
  await mail.flush();
  return { status: "ok" };
}

export type VerifyResult =
  { status: "ok"; linkedOrders: number } | { status: "invalid" } | { status: "rate_limited" };

/**
 * Verifies the e-mail only for someone who knows the account password.
 *
 * Pre-hijacking defence: anyone can register someone else's address with
 * their own password. If clicking the link alone verified the account, the
 * real owner would hand the attacker a verified account (with the owner's
 * guest orders linked). Requiring the password means only the person who
 * chose it can complete verification; the owner instead uses "forgot
 * password", which replaces the password and ends the attacker's sessions.
 *
 * A wrong password leaves the token unused. On success the token is
 * consumed in the same transaction that sets emailVerified and links orders.
 */
export async function verifyEmail(
  rawToken: string,
  password: string,
  { ip, defer }: { ip: string; defer?: Defer },
): Promise<VerifyResult> {
  if (!(await hitLimits([["verifyEmail", `${hashToken(rawToken)}:${ip}`]]))) {
    return { status: "rate_limited" };
  }
  const token = await db.authToken.findUnique({
    where: { tokenHash: hashToken(rawToken) },
    select: { type: true, expiresAt: true, user: { select: { passwordHash: true } } },
  });
  const usable =
    token && token.type === "EMAIL_VERIFICATION" && token.expiresAt > new Date() ? token : null;
  const passwordOk = usable?.user.passwordHash
    ? await verifyPassword(usable.user.passwordHash, password)
    : await verifyAgainstDummy(password);
  if (!usable || !passwordOk) return { status: "invalid" };

  const verified = await db.$transaction(async (tx) => {
    const userId = await consumeToken(tx, rawToken, "EMAIL_VERIFICATION");
    if (!userId) return null;
    const user = await tx.user.update({
      where: { id: userId },
      data: { emailVerified: new Date() },
      select: { id: true, email: true, name: true },
    });
    return { user, linkedOrders: await linkGuestOrders(tx, user.id, user.email) };
  });
  if (!verified) return { status: "invalid" };

  const { user, linkedOrders } = verified;
  const mail = scheduler(defer);
  mail.run(() =>
    sendTemplate({
      key: "account.welcome",
      to: user.email,
      vars: { customerName: user.name, actionUrl: absoluteUrl("/moj-nalog") },
    }),
  );
  await mail.flush();
  return { status: "ok", linkedOrders };
}

export async function resendVerification(
  email: string,
  { ip, defer }: { ip: string; defer?: Defer },
): Promise<PublicResult> {
  if (!(await hitLimits([["resendIp", ip]]))) return { status: "rate_limited" };
  if (!(await hitLimits([["resendEmail", email]]))) return { status: "ok" };
  const mail = scheduler(defer);
  const user = await db.user.findUnique({
    where: { email },
    select: { id: true, email: true, name: true, emailVerified: true, isBlocked: true },
  });
  if (user && !user.emailVerified && !user.isBlocked) {
    const raw = await db.$transaction((tx) => issueToken(tx, user.id, "EMAIL_VERIFICATION"));
    mail.run(() => sendVerification(user, raw));
  }
  await mail.flush();
  return { status: "ok" };
}

// ---------------------------------------------------------------------------
// Password reset
// ---------------------------------------------------------------------------

export async function requestPasswordReset(
  email: string,
  { ip, defer }: { ip: string; defer?: Defer },
): Promise<PublicResult> {
  if (!(await hitLimits([["forgotIp", ip]]))) return { status: "rate_limited" };
  if (!(await hitLimits([["forgotEmail", email]]))) return { status: "ok" };
  const mail = scheduler(defer);
  const user = await db.user.findUnique({
    where: { email },
    select: { id: true, email: true, name: true, isBlocked: true },
  });
  if (user && !user.isBlocked) {
    const raw = await db.$transaction((tx) => issueToken(tx, user.id, "PASSWORD_RESET"));
    const url = absoluteUrl(`/nova-lozinka?token=${encodeURIComponent(raw)}`);
    mail.run(() =>
      sendTemplate({
        key: "account.password-reset",
        to: user.email,
        vars: { customerName: user.name, actionUrl: url },
      }),
    );
  }
  await mail.flush();
  return { status: "ok" };
}

export type ResetResult = { status: "ok" } | { status: "invalid" };

/**
 * Sets the new password, consuming the token in the same transaction, and
 * bumps sessionVersion so every existing session ends. Using the e-mailed
 * link also proves ownership of the address, so an unverified account
 * becomes verified (and its guest orders are linked).
 */
export async function resetPassword(rawToken: string, newPassword: string): Promise<ResetResult> {
  const passwordHash = await hashPassword(newPassword);
  return db.$transaction(async (tx) => {
    const userId = await consumeToken(tx, rawToken, "PASSWORD_RESET");
    if (!userId) return { status: "invalid" as const };
    const before = await tx.user.findUniqueOrThrow({
      where: { id: userId },
      select: { emailVerified: true },
    });
    const user = await tx.user.update({
      where: { id: userId },
      data: {
        passwordHash,
        sessionVersion: { increment: 1 },
        emailVerified: before.emailVerified ?? new Date(),
      },
      select: { id: true, email: true },
    });
    await tx.authToken.deleteMany({ where: { userId, type: "PASSWORD_RESET" } });
    if (!before.emailVerified) await linkGuestOrders(tx, user.id, user.email);
    return { status: "ok" as const };
  });
}
