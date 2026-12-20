import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { authTokenSchema } from "@/shared/schemas/auth";

import { AuthCard } from "../_components/auth-card";
import { FormSkeleton } from "../_components/auth-card-skeleton";
import { EmailForm } from "../_components/email-form";
import { param, type SearchParams } from "../_components/search-params";
import { VerifyForm } from "../_components/verify-form";

export const metadata: Metadata = {
  title: "Potvrda e-maila",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function VerifyEmailPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<SkeletonCard />}>
      <Content searchParams={searchParams} />
    </Suspense>
  );
}

function SkeletonCard() {
  return (
    <AuthCard title="Potvrda e-maila">
      <FormSkeleton fields={0} />
    </AuthCard>
  );
}

async function Content({ searchParams }: { searchParams: SearchParams }) {
  const raw = param(await searchParams, "token");
  const token = raw ? authTokenSchema.safeParse(raw) : null;

  if (token?.success) {
    return (
      <AuthCard
        title="Potvrda e-maila"
        intro="Unesite lozinku koju ste odabrali pri registraciji da biste potvrdili e-mail adresu."
      >
        <VerifyForm token={token.data} />
      </AuthCard>
    );
  }

  // No (valid) token: offer a new link without revealing anything.
  return (
    <AuthCard
      title="Potvrda e-maila"
      intro={
        token
          ? "Link nije ispravan ili je istekao. Upišite e-mail adresu i poslat ćemo novi link za potvrdu."
          : "Niste dobili e-mail za potvrdu ili je link istekao? Upišite e-mail adresu i poslat ćemo novi."
      }
      footer={
        <Link href="/prijava" className="font-semibold text-navy underline underline-offset-4">
          Nazad na prijavu
        </Link>
      }
    >
      <EmailForm kind="resend" />
    </AuthCard>
  );
}
