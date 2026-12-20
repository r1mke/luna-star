import type { ReactNode } from "react";

import { StarIcon } from "@/components/ui";

/**
 * Typography for static info pages (no typography plugin: styles target the
 * semantic elements inside). Headings serif, body Manrope, AA contrast.
 */
const PROSE =
  "text-base leading-relaxed text-navy " +
  "[&_h2]:mt-10 [&_h2]:font-serif [&_h2]:text-3xl [&_h2]:font-semibold " +
  "[&_h3]:mt-6 [&_h3]:text-lg [&_h3]:font-bold " +
  "[&_p]:mt-4 [&_ul]:mt-4 [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-6 " +
  "[&_ol]:mt-4 [&_ol]:list-decimal [&_ol]:space-y-2 [&_ol]:pl-6 " +
  "[&_a]:font-semibold [&_a]:underline [&_a]:underline-offset-4";

export function InfoPage({
  title,
  lead,
  children,
}: {
  title: string;
  lead?: ReactNode;
  children: ReactNode;
}) {
  return (
    <article className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:py-16">
      <header className="border-b border-line pb-8">
        <StarIcon size={22} className="text-gold" />
        <h1 className="mt-4 font-serif text-4xl font-semibold sm:text-5xl">{title}</h1>
        {lead && <p className="mt-4 text-lg text-muted">{lead}</p>}
      </header>
      <div className={PROSE}>{children}</div>
    </article>
  );
}

/** Invisible HTML comment marking placeholder legal text (static string, no user input). */
export function DraftMarker() {
  return (
    <div
      hidden
      dangerouslySetInnerHTML={{ __html: "<!-- nacrt – potvrditi prije lansiranja -->" }}
    />
  );
}
