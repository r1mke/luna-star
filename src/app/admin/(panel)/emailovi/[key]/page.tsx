import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { EmailTemplateActions, EmailTemplateForm } from "@/components/admin/email-template-form";
import { PageHeader } from "@/components/admin/ui";
import { emailTemplate, isEmailTemplateKey } from "@/emails/templates";
import { requireAdmin } from "@/server/auth/guards";
import { loadEmailTemplate } from "@/server/email/send-template";

export const metadata: Metadata = { title: "Uređivanje obavijesti" };

export default async function EmailTemplatePage({ params }: { params: Promise<{ key: string }> }) {
  const user = await requireAdmin({ role: "OWNER" });
  const { key } = await params;
  if (!isEmailTemplateKey(key)) notFound();
  const { subject, body, enabled, customized } = await loadEmailTemplate(key);

  return (
    <>
      <PageHeader
        title={emailTemplate(key).name}
        back={{ href: "/admin/emailovi", label: "E-mail obavijesti" }}
      />
      {/* A new key remounts the form, so a reset text replaces what was typed. */}
      <EmailTemplateForm
        key={`${subject}\n${body}`}
        templateKey={key}
        saved={{ subject, body, enabled }}
      />
      <EmailTemplateActions templateKey={key} customized={customized} ownEmail={user.email} />
    </>
  );
}
