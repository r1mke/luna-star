import "server-only";

import { env } from "@/env";
import { db } from "@/server/db";
import { LIMITS } from "@/shared/limits";

/**
 * E-mail transport.
 * - RESEND_API_KEY set: sends through Resend (from EMAIL_FROM).
 * - otherwise: development prints the e-mail to the console, tests collect it
 *   in `testOutbox`, production records a FAILED attempt (nothing is sent and
 *   no link is logged).
 *
 * Every attempt writes an EmailLog row (never the body). Failures never throw:
 * the user flow continues and the log shows FAILED.
 */
export type SendEmailInput = {
  to: string;
  subject: string;
  html: string;
  text: string;
  /** e.g. "auth.verify-email"; stored in EmailLog. */
  templateKey: string;
  orderId?: string;
  exchangeRequestId?: string;
};

export type SendEmailResult = { ok: boolean; providerId?: string };

export type OutboxEntry = Omit<SendEmailInput, "orderId" | "exchangeRequestId"> & { at: Date };

const outbox: OutboxEntry[] = [];

/** In-memory outbox used when NODE_ENV=test and no RESEND_API_KEY is set. */
export const testOutbox = {
  all: (): readonly OutboxEntry[] => outbox,
  to: (email: string): OutboxEntry[] => outbox.filter((m) => m.to === email),
  clear: (): void => {
    outbox.length = 0;
  },
};

async function deliver(input: SendEmailInput): Promise<string | undefined> {
  if (env.RESEND_API_KEY) {
    const { Resend } = await import("resend");
    const resend = new Resend(env.RESEND_API_KEY);
    const { data, error } = await resend.emails.send({
      from: env.EMAIL_FROM,
      to: input.to,
      subject: input.subject,
      html: input.html,
      text: input.text,
    });
    if (error) throw new Error(`Resend: ${error.name}: ${error.message}`);
    return data?.id;
  }
  if (env.NODE_ENV === "test") {
    const { to, subject, html, text, templateKey } = input;
    outbox.push({ to, subject, html, text, templateKey, at: new Date() });
    return undefined;
  }
  if (env.NODE_ENV === "development") {
    console.info(
      `\n[email:dev] To: ${input.to}\n[email:dev] Subject: ${input.subject}\n${input.text}\n`,
    );
    return undefined;
  }
  throw new Error("RESEND_API_KEY is not set; e-mail not sent");
}

export async function sendEmail(input: SendEmailInput): Promise<SendEmailResult> {
  let providerId: string | undefined;
  let error: string | undefined;
  try {
    providerId = await deliver(input);
  } catch (e) {
    error = (e instanceof Error ? e.message : String(e)).slice(0, LIMITS.EMAIL_ERROR_MAX);
    console.error(`[email] ${input.templateKey} failed: ${error}`);
  }

  try {
    await db.emailLog.create({
      data: {
        to: input.to.slice(0, LIMITS.EMAIL_MAX),
        templateKey: input.templateKey.slice(0, LIMITS.EMAIL_TEMPLATE_KEY_MAX),
        subject: input.subject.slice(0, LIMITS.EMAIL_SUBJECT_MAX),
        status: error ? "FAILED" : "SENT",
        providerId: providerId?.slice(0, LIMITS.EMAIL_PROVIDER_ID_MAX),
        error,
        orderId: input.orderId,
        exchangeRequestId: input.exchangeRequestId,
      },
    });
  } catch (e) {
    console.error("[email] could not write EmailLog", e instanceof Error ? e.message : e);
  }

  return { ok: !error, providerId };
}
