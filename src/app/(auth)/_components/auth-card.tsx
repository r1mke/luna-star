import type { ReactNode } from "react";

import { StarIcon } from "@/components/ui";

/** Centered white card used by every auth page (Portal mockup styling). */
export function AuthCard({
  title,
  intro,
  children,
  footer,
}: {
  title: string;
  intro?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="mx-auto w-full max-w-md px-4 py-10 sm:py-16">
      <section className="border border-line bg-white p-6 sm:p-8">
        <StarIcon size={18} className="text-gold" />
        <h1 className="mt-3 font-serif text-4xl font-medium text-navy">{title}</h1>
        {intro && <div className="mt-3 text-[15px] leading-relaxed text-muted">{intro}</div>}
        <div className="mt-6">{children}</div>
      </section>
      {footer && <div className="mt-6 text-center text-sm text-muted">{footer}</div>}
    </div>
  );
}
