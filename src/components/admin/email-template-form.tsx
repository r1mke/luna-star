"use client";

import { useDeferredValue, useMemo, useState } from "react";

import {
  resetEmailTemplateAction,
  saveEmailTemplateAction,
  sendTestEmailAction,
} from "@/app/admin/(panel)/emailovi/actions";
import { Button } from "@/components/ui";
import { renderEmail } from "@/emails/render";
import { SAMPLE_EMAIL_VARS } from "@/emails/sample";
import { EMAIL_PLACEHOLDERS, emailTemplate, type EmailTemplateKey } from "@/emails/templates";
import { LIMITS } from "@/shared/limits";
import { emailTemplateFormSchema, emailTemplateKeySchema } from "@/shared/schemas/email-template";

import { CheckboxField, TextArea, TextField } from "./fields";
import type { AdminFormAction } from "./form-state";
import { Panel } from "./ui";
import { AdminFormMessage, useAdminForm } from "./use-admin-form";

/** Text of one e-mail with a live preview (rendered in the browser with made-up data). */
export function EmailTemplateForm({
  templateKey,
  saved,
}: {
  templateKey: EmailTemplateKey;
  saved: { subject: string; body: string; enabled: boolean };
}) {
  const definition = emailTemplate(templateKey);
  const [text, setText] = useState({ subject: saved.subject, body: saved.body });
  const { state, errors, pending, formProps } = useAdminForm(saveEmailTemplateAction, (form) =>
    emailTemplateFormSchema.safeParse(Object.fromEntries(form)),
  );

  return (
    <div className="grid items-start gap-6 xl:grid-cols-2">
      <Panel title="Tekst">
        <form {...formProps} className="flex flex-col gap-4">
          <input type="hidden" name="key" value={templateKey} />
          <TextField
            id="subject"
            name="subject"
            label="Naslov"
            required
            autoComplete="off"
            maxLength={LIMITS.EMAIL_SUBJECT_MAX}
            value={text.subject}
            onChange={(e) => setText({ ...text, subject: e.target.value })}
            error={errors.subject}
          />
          <TextArea
            id="body"
            name="body"
            label="Poruka"
            required
            rows={18}
            maxLength={LIMITS.EMAIL_BODY_MAX}
            value={text.body}
            onChange={(e) => setText({ ...text, body: e.target.value })}
            error={errors.body}
            hint="Prazan red počinje novi pasus. Red se izostavlja kad za njegovu oznaku nema podatka."
          />
          <PlaceholderList templateKey={templateKey} />
          {definition.alwaysOn ? (
            <p className="text-sm text-muted">
              Ova obavijest se ne može isključiti jer je kupcu potrebna za pristup nalogu.
            </p>
          ) : (
            <CheckboxField
              name="enabled"
              label="Šalji ovu obavijest"
              defaultChecked={saved.enabled}
            />
          )}
          <div>
            <AdminFormMessage state={state} />
            <Button type="submit" size="lg" disabled={pending}>
              {pending ? "Spremanje…" : "Spremi"}
            </Button>
          </div>
        </form>
      </Panel>
      <Preview {...text} buttonLabel={definition.buttonLabel} />
    </div>
  );
}

function PlaceholderList({ templateKey }: { templateKey: EmailTemplateKey }) {
  return (
    <details className="rounded-sm border border-line px-3">
      <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold text-navy">
        Oznake koje možete koristiti
      </summary>
      <dl className="pb-3 text-sm">
        {emailTemplate(templateKey).placeholders.map((name) => (
          <div
            key={name}
            className="flex flex-wrap justify-between gap-x-4 border-t border-line py-2"
          >
            <dt className="font-mono text-navy">{`{{${name}}}`}</dt>
            <dd className="text-muted">{EMAIL_PLACEHOLDERS[name]}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}

function Preview(props: { subject: string; body: string; buttonLabel?: string }) {
  const { subject, body, buttonLabel } = useDeferredValue(props);
  const mail = useMemo(
    () => renderEmail({ subject, body, buttonLabel }, SAMPLE_EMAIL_VARS),
    [subject, body, buttonLabel],
  );
  return (
    <Panel title="Pregled s primjerom podataka">
      <p className="mb-3 text-sm break-words text-muted">
        Naslov: <span className="font-semibold text-navy">{mail.subject}</span>
      </p>
      {/* Sandboxed without permissions: no scripts, forms or navigation. */}
      <iframe
        title="Pregled e-maila"
        sandbox=""
        srcDoc={mail.html}
        className="h-[640px] w-full rounded-sm border border-line"
      />
    </Panel>
  );
}

export function EmailTemplateActions({
  templateKey,
  customized,
  ownEmail,
}: {
  templateKey: EmailTemplateKey;
  customized: boolean;
  ownEmail: string;
}) {
  return (
    <div className="mt-6 grid items-start gap-6 xl:grid-cols-2">
      <Panel title="Testno slanje">
        <p className="mb-3 text-sm break-words text-muted">
          Šalje spremljeni tekst s primjerom podataka na {ownEmail}.
        </p>
        <KeyForm
          templateKey={templateKey}
          action={sendTestEmailAction}
          label="Pošalji testni e-mail"
          pendingLabel="Slanje…"
        />
      </Panel>
      <Panel title="Početni tekst">
        <p className="mb-3 text-sm text-muted">
          {customized
            ? "Tekst je izmijenjen. Vraćanjem na početni tekst gube se vaše izmjene."
            : "Ova obavijest koristi početni tekst."}
        </p>
        <KeyForm
          templateKey={templateKey}
          action={resetEmailTemplateAction}
          label="Vrati početni tekst"
          pendingLabel="Vraćanje…"
          disabled={!customized}
        />
      </Panel>
    </div>
  );
}

function KeyForm({
  templateKey,
  action,
  label,
  pendingLabel,
  disabled,
}: {
  templateKey: EmailTemplateKey;
  action: AdminFormAction;
  label: string;
  pendingLabel: string;
  disabled?: boolean;
}) {
  const { state, pending, formProps } = useAdminForm(action, (form) =>
    emailTemplateKeySchema.safeParse(Object.fromEntries(form)),
  );
  return (
    <form {...formProps}>
      <input type="hidden" name="key" value={templateKey} />
      <AdminFormMessage state={state} />
      <Button type="submit" variant="outline" disabled={pending || disabled}>
        {pending ? pendingLabel : label}
      </Button>
    </form>
  );
}
