import type { Metadata } from "next";
import { Suspense } from "react";

import { safeAdminRedirect } from "@/server/auth/redirect";

import { AuthCard } from "../../(auth)/_components/auth-card";
import { FormSkeleton } from "../../(auth)/_components/auth-card-skeleton";
import { LoginForm } from "../../(auth)/_components/login-form";
import { param, type SearchParams } from "../../(auth)/_components/search-params";

export const metadata: Metadata = {
  title: "Prijava – administracija",
  robots: { index: false, follow: false },
};

export default function AdminLoginPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <AuthCard title="Administracija" intro="Prijava za vlasnika i radnike butika.">
      <Suspense fallback={<FormSkeleton fields={2} />}>
        <Form searchParams={searchParams} />
      </Suspense>
    </AuthCard>
  );
}

async function Form({ searchParams }: { searchParams: SearchParams }) {
  const target = safeAdminRedirect(param(await searchParams, "redirect"));
  return <LoginForm scope="admin" redirectTo={target} />;
}
