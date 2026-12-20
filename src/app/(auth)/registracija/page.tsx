import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { emailSchema } from "@/shared/schemas/common";

import { AuthCard } from "../_components/auth-card";
import { FormSkeleton } from "../_components/auth-card-skeleton";
import { param, type SearchParams } from "../_components/search-params";
import { RegisterForm } from "../_components/register-form";

export const metadata: Metadata = {
  title: "Registracija",
  robots: { index: false, follow: false },
};

export default function RegisterPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <AuthCard
      title="Napravite nalog"
      intro="Pratite narudžbe, sačuvajte adrese i zatražite zamjenu u nekoliko klikova. Ranije narudžbe s istom e-mail adresom povezat ćemo s nalogom nakon potvrde e-maila."
      footer={
        <p>
          Već imate nalog?{" "}
          <Link href="/prijava" className="font-semibold text-navy underline underline-offset-4">
            Prijavite se
          </Link>
        </p>
      }
    >
      <Suspense fallback={<FormSkeleton fields={5} />}>
        <Form searchParams={searchParams} />
      </Suspense>
    </AuthCard>
  );
}

async function Form({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  // ?email= prefill (checkout success page); only a valid address is used.
  const email = emailSchema.safeParse(param(sp, "email") ?? "");
  return <RegisterForm defaultEmail={email.success ? email.data : undefined} />;
}
