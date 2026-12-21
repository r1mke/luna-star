import { ButtonLink } from "@/components/ui";

/** Keeps the admin frame around missing records. */
export default function AdminNotFound() {
  return (
    <section className="py-10 text-center">
      <h1 className="font-serif text-3xl font-semibold text-navy">Zapis nije pronađen</h1>
      <p className="mt-3 text-muted">Možda je obrisan ili link nije ispravan.</p>
      <ButtonLink href="/admin" className="mt-6">
        Nazad na pregled
      </ButtonLink>
    </section>
  );
}
