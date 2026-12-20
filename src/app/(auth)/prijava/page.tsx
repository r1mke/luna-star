import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { safeRedirect } from "@/server/auth/redirect";

import { AuthCard } from "../_components/auth-card";
import { FormSkeleton } from "../_components/auth-card-skeleton";
import { LoginForm } from "../_components/login-form";
import { param, type SearchParams } from "../_components/search-params";

export const metadata: Metadata = {
  title: "Prijava",
  robots: { index: false, follow: false },
};

export default function LoginPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <AuthCard
      title="Prijava"
      intro="Prijavite se da vidite svoje narudžbe, adrese i zahtjeve za zamjenu."
      footer={
        <div className="flex flex-col items-center gap-1">
          <p>
            Nemate nalog?{" "}
            <Link
              href="/registracija"
              className="font-semibold text-navy underline underline-offset-4"
            >
              Napravite nalog
            </Link>
          </p>
          <p>
            Niste dobili e-mail za potvrdu?{" "}
            <Link
              href="/potvrda-emaila"
              className="font-semibold text-navy underline underline-offset-4"
            >
              Pošaljite ga ponovo
            </Link>
          </p>
        </div>
      }
    >
      <Suspense fallback={<FormSkeleton fields={2} />}>
        <Form searchParams={searchParams} />
      </Suspense>
    </AuthCard>
  );
}

async function Form({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const target = safeRedirect(param(sp, "redirect"), "");
  return <LoginForm redirectTo={target || undefined} />;
}
