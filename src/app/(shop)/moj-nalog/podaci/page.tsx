import type { Metadata } from "next";

import { PageTitle, SectionTitle } from "@/components/account/parts";
import { PasswordForm } from "@/components/account/password-form";
import { ProfileForm } from "@/components/account/profile-form";
import { getProfile } from "@/server/account/profile";
import { requireUser } from "@/server/auth/guards";

export const metadata: Metadata = { title: "Moji podaci" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function ProfilePage({ searchParams }: Props) {
  const user = await requireUser({ returnTo: "/moj-nalog/podaci" });
  const [profile, query] = await Promise.all([getProfile(user.id), searchParams]);
  return (
    <>
      <PageTitle intro={`E-mail za prijavu: ${profile.email}`}>Moji podaci</PageTitle>
      <section>
        <SectionTitle id="profile-title">Kontakt</SectionTitle>
        <ProfileForm name={profile.name ?? ""} phone={profile.phone ?? ""} />
      </section>
      <section className="mt-12">
        <SectionTitle id="password-title">Promjena lozinke</SectionTitle>
        <PasswordForm changed={query.lozinka === "1"} />
      </section>
    </>
  );
}
