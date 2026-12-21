import type { Metadata } from "next";

import { PageTitle, SectionTitle } from "@/components/account/parts";
import { PasswordForm } from "@/components/account/password-form";
import { ProfileForm } from "@/components/account/profile-form";
import { getProfile } from "@/server/account/profile";
import { requireUser } from "@/server/auth/guards";

export const metadata: Metadata = { title: "Moji podaci" };

export default async function ProfilePage() {
  const user = await requireUser({ returnTo: "/moj-nalog/podaci" });
  const profile = await getProfile(user.id);
  return (
    <>
      <PageTitle intro={`E-mail za prijavu: ${profile.email}`}>Moji podaci</PageTitle>
      <section>
        <SectionTitle id="profile-title">Kontakt</SectionTitle>
        <ProfileForm name={profile.name ?? ""} phone={profile.phone ?? ""} />
      </section>
      <section className="mt-12">
        <SectionTitle id="password-title">Promjena lozinke</SectionTitle>
        <PasswordForm />
      </section>
    </>
  );
}
