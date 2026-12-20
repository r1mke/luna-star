import type { Metadata } from "next";
import Link from "next/link";

import { AuthCard } from "../_components/auth-card";
import { EmailForm } from "../_components/email-form";

export const metadata: Metadata = {
  title: "Zaboravljena lozinka",
  robots: { index: false, follow: false },
};

export default function ForgotPasswordPage() {
  return (
    <AuthCard
      title="Zaboravljena lozinka"
      intro="Upišite e-mail adresu naloga. Poslat ćemo vam link za postavljanje nove lozinke."
      footer={
        <Link href="/prijava" className="font-semibold text-navy underline underline-offset-4">
          Nazad na prijavu
        </Link>
      }
    >
      <EmailForm kind="forgot" />
    </AuthCard>
  );
}
