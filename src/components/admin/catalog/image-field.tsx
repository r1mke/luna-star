"use client";

import Image from "next/image";
import { useId, useState } from "react";

import { Button, FieldError, buttonClasses, cn } from "@/components/ui";

import { ACCEPTED_IMAGES, uploadImage } from "./upload-client";

/** File chooser styled as a button; keyboard focus is shown on the visible label. */
export function UploadButton({
  label,
  name,
  multiple,
  busy,
  disabled,
  onFiles,
}: {
  label: string;
  /** Accessible name when several upload buttons are on the page. */
  name?: string;
  multiple?: boolean;
  busy: boolean;
  disabled?: boolean;
  onFiles: (files: File[]) => void;
}) {
  return (
    <label
      className={cn(
        buttonClasses({ variant: "outline" }),
        "cursor-pointer has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-navy",
        (busy || disabled) && "pointer-events-none opacity-50",
      )}
    >
      {busy ? "Šaljem…" : label}
      <input
        type="file"
        accept={ACCEPTED_IMAGES}
        multiple={multiple}
        disabled={busy || disabled}
        aria-label={name ?? label}
        className="sr-only"
        onChange={(e) => {
          const files = [...(e.target.files ?? [])];
          e.target.value = ""; // the same file can be chosen again
          if (files.length > 0) onFiles(files);
        }}
      />
    </label>
  );
}

/** One image stored as a URL (category, bundle, hero slide). */
export function ImageField({
  label,
  value,
  onValue,
  error,
  hint,
  required,
}: {
  label: string;
  value: string;
  onValue: (url: string) => void;
  error?: string;
  hint?: string;
  required?: boolean;
}) {
  const id = useId();
  const [busy, setBusy] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const message = uploadError ?? error;

  async function upload(files: File[]) {
    setBusy(true);
    setUploadError(null);
    const result = await uploadImage(files[0]!);
    setBusy(false);
    if (result.ok) onValue(result.image.url);
    else setUploadError(result.message);
  }

  return (
    <div role="group" aria-label={label} aria-describedby={message ? `${id}-error` : undefined}>
      <p className="mb-1.5 text-sm font-semibold">
        {label}
        {required && (
          <span className="text-sale" aria-hidden="true">
            {" "}
            *
          </span>
        )}
      </p>
      <div className="flex flex-wrap items-center gap-4">
        <div className="relative h-32 w-26 shrink-0 overflow-hidden rounded-sm border border-line bg-cream">
          {value && <Image src={value} alt="" fill sizes="104px" className="object-cover" />}
        </div>
        <div className="flex flex-wrap gap-2">
          <UploadButton
            label={value ? "Zamijeni" : "Dodaj fotografiju"}
            name={`${value ? "Zamijeni" : "Dodaj"}: ${label}`}
            busy={busy}
            onFiles={upload}
          />
          {value && (
            <Button variant="ghost" onClick={() => onValue("")}>
              Ukloni
            </Button>
          )}
        </div>
      </div>
      {hint && <p className="mt-1.5 text-sm text-muted">{hint}</p>}
      <FieldError id={`${id}-error`} message={message ?? undefined} />
    </div>
  );
}
