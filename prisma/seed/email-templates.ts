/**
 * Default e-mail rows. The texts live in src/emails/templates.ts; the seed only
 * creates missing rows, which follow those texts until the shop edits them.
 */
import { EMAIL_TEMPLATES as DEFINITIONS } from "../../src/emails/templates";

export const EMAIL_TEMPLATES = Object.entries(DEFINITIONS).map(
  ([key, { name, subject, body }]) => ({ key, name, subject, body }),
);
