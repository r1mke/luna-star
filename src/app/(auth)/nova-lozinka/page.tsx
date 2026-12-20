import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { buttonClasses } from "@/components/ui";
import { authTokenSchema } from "@/shared/schemas/auth";

import { AuthCard } from "../_components/auth-card";
import { FormSkeleton } from "../_components/auth-card-skeleton";
import { ResetForm } from "../_components/reset-form";
import { param, type SearchParams } from "../_components/search-params";

export const metadata: Metadata = {
  title: "Nova lozinka",
  robots: { index: false, follow: false },
  // The URL carries a secret token: never leak it via the Referer header.
  referrer: "no-referrer",
};

export default function NewPasswordPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <AuthCard title="Nova lozinka" intro="Odaberite novu lozinku za svoj nalog.">
      <Suspense fallback={<FormSkeleton fields={2} />}>
        <Form searchParams={searchParams} />
      </Suspense>
    </AuthCard>
  );
}

async function Form({ searchParams }: { searchParams: SearchParams }) {
  const token = authTokenSchema.safeParse(param(await searchParams, "token") ?? "");
  if (!token.success) {
    return (
      <div className="flex flex-col gap-5">
        <p role="alert" className="border-l-4 border-sale bg-[#FBEFEE] px-4 py-3 text-sale">
          Link nije ispravan ili je istekao. Zatražite novi.
        </p>
        <Link
          href="/zaboravljena-lozinka"
          className={buttonClasses({ size: "lg", className: "w-full" })}
        >
          Zatraži novi link
        </Link>
      </div>
    );
  }
  return <ResetForm token={token.data} />;
}
