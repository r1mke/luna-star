import type { Metadata } from "next";

import { signOutAction } from "@/server/auth/actions";

import { AuthCard } from "../_components/auth-card";
import { SubmitButton } from "../_components/form-parts";

export const metadata: Metadata = {
  title: "Odjava",
  robots: { index: false, follow: false },
};

/** Sign-out is a POST (server action): a GET link cannot log anyone out. */
export default function SignOutPage() {
  return (
    <AuthCard title="Odjava" intro="Da li želite da se odjavite sa ovog uređaja?">
      <form action={signOutAction}>
        <SubmitButton>Odjavi se</SubmitButton>
      </form>
    </AuthCard>
  );
}
