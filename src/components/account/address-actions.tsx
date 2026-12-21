"use client";

import { useState, useTransition } from "react";

import {
  deleteAddressAction,
  setDefaultAddressAction,
} from "@/app/(shop)/moj-nalog/adrese/actions";
import type { AccountActionResult } from "@/app/(shop)/moj-nalog/actions";
import { Button, ButtonLink } from "@/components/ui";

import { CONNECTION_ERROR, isNavigation } from "./form-field";

/** Edit / make default / delete (with an inline confirmation) for one address. */
export function AddressActions({ id, isDefault }: { id: string; isDefault: boolean }) {
  const [pending, startTransition] = useTransition();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = (action: (id: string) => Promise<AccountActionResult>) =>
    startTransition(async () => {
      setError(null);
      try {
        const r = await action(id);
        if (r.status === "ERROR") setError(r.message);
      } catch (e) {
        if (!isNavigation(e)) setError(CONNECTION_ERROR);
      }
    });

  return (
    <div className="mt-4 border-t border-line pt-2">
      {confirming ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold">Obrisati adresu?</span>
          <Button disabled={pending} onClick={() => run(deleteAddressAction)}>
            Da, obriši
          </Button>
          <Button variant="outline" disabled={pending} onClick={() => setConfirming(false)}>
            Ne
          </Button>
        </div>
      ) : (
        <div className="flex flex-wrap gap-x-4">
          <ButtonLink href={`/moj-nalog/adrese/${id}`} variant="link">
            Uredi
          </ButtonLink>
          {!isDefault && (
            <Button variant="link" disabled={pending} onClick={() => run(setDefaultAddressAction)}>
              Postavi kao glavnu
            </Button>
          )}
          <Button variant="link" disabled={pending} onClick={() => setConfirming(true)}>
            Obriši
          </Button>
        </div>
      )}
      {error && (
        <p role="alert" className="mt-2 text-sm text-sale">
          {error}
        </p>
      )}
    </div>
  );
}
