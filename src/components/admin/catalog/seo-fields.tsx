"use client";

import { LIMITS } from "@/shared/limits";

import { TextField, TextareaField } from "./fields";

const clip = (text: string, max: number) =>
  text.length <= max ? text : `${text.slice(0, max - 1).trimEnd()}…`;

/** SEO title/description with a preview of the Google result. */
export function SeoFields({
  title,
  description,
  fallbackTitle,
  fallbackDescription,
  path,
  siteUrl,
  errors,
  onChange,
}: {
  title: string;
  description: string;
  /** Used by the shop when the fields are empty. */
  fallbackTitle: string;
  fallbackDescription: string;
  path: string;
  siteUrl: string;
  errors: Record<string, string>;
  onChange: (key: "seoTitle" | "seoDescription", value: string) => void;
}) {
  const host = siteUrl.replace(/^https?:\/\//, "").replace(/\/$/, "");
  const shownDescription =
    description.trim() || fallbackDescription.replace(/\s+/g, " ").trim() || "Bez opisa.";
  return (
    <div className="space-y-4">
      <TextField
        label="SEO naslov"
        value={title}
        onValue={(v) => onChange("seoTitle", v)}
        error={errors.seoTitle}
        max={LIMITS.SEO_TITLE_MAX}
        hint="Prazno = naziv."
      />
      <TextareaField
        label="SEO opis"
        rows={3}
        value={description}
        onValue={(v) => onChange("seoDescription", v)}
        error={errors.seoDescription}
        max={LIMITS.SEO_DESCRIPTION_MAX}
        hint="Prazno = početak opisa."
      />
      <div>
        <p className="mb-1.5 text-sm font-semibold">Pregled u Google pretrazi</p>
        <div
          data-testid="google-preview"
          className="max-w-xl rounded-sm border border-line bg-white p-4 break-words"
        >
          <p className="text-sm text-[#4D5156]">
            {host}
            {path}
          </p>
          <p className="mt-1 text-xl leading-snug text-[#1A0DAB]">
            {clip(title.trim() || fallbackTitle.trim() || "Naziv", 60)}
          </p>
          <p className="mt-1 text-sm leading-normal text-[#4D5156]">
            {clip(shownDescription, 160)}
          </p>
        </div>
      </div>
    </div>
  );
}
