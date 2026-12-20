"use client";

import { useEffect } from "react";

import { Button, ButtonLink } from "@/components/ui";

/** Shared Bosnian error UI for error.tsx boundaries. */
export function ErrorState({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    // TODO(F7): report to Sentry once monitoring is set up.
    console.error(error);
  }, [error]);

  return (
    <section className="mx-auto flex max-w-xl flex-col items-center px-4 py-20 text-center">
      <h1 className="font-serif text-4xl font-semibold text-navy">Nešto nije u redu</h1>
      <p className="mt-4 text-muted">
        Došlo je do greške pri učitavanju stranice. Pokušajte ponovo za nekoliko trenutaka.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Button onClick={() => retry()}>Pokušaj ponovo</Button>
        <ButtonLink href="/" variant="outline">
          Nazad na početnu
        </ButtonLink>
      </div>
    </section>
  );
}
