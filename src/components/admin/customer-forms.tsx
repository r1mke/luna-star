"use client";

import { setCustomerBlockedAction, setCustomerFlagAction } from "@/app/admin/(panel)/kupci/actions";
import { Button } from "@/components/ui";
import { LIMITS } from "@/shared/limits";
import { customerBlockSchema, customerFlagSchema } from "@/shared/schemas/admin-customers";

import { TextArea } from "./fields";
import { AdminFormMessage, useAdminForm } from "./use-admin-form";

export function CustomerFlagForm({ userId, flagged }: { userId: string; flagged: boolean }) {
  const { state, errors, pending, formProps } = useAdminForm(setCustomerFlagAction, (form) =>
    customerFlagSchema.safeParse(Object.fromEntries(form)),
  );
  return (
    <form {...formProps} className="flex flex-col gap-3">
      <AdminFormMessage state={state} />
      <input type="hidden" name="userId" value={userId} />
      <input type="hidden" name="flagged" value={flagged ? "ne" : "da"} />
      {!flagged && (
        <TextArea
          id="flag-reason"
          name="reason"
          label="Razlog oznake"
          hint="Vidi ga samo osoblje, uz svaku narudžbu ovog kupca."
          required
          maxLength={LIMITS.NOTE_MAX}
          error={errors.reason}
        />
      )}
      <Button type="submit" variant="outline" className="self-start" disabled={pending}>
        {flagged ? "Ukloni oznaku" : "Označi kupca"}
      </Button>
    </form>
  );
}

export function CustomerBlockForm({ userId, blocked }: { userId: string; blocked: boolean }) {
  const { state, pending, formProps } = useAdminForm(setCustomerBlockedAction, (form) =>
    customerBlockSchema.safeParse(Object.fromEntries(form)),
  );
  return (
    <form {...formProps}>
      <AdminFormMessage state={state} />
      <input type="hidden" name="userId" value={userId} />
      <input type="hidden" name="blocked" value={blocked ? "ne" : "da"} />
      <p className="mb-3 text-sm text-muted">
        {blocked
          ? "Kupac se trenutno ne može prijaviti."
          : "Blokirani kupac se ne može prijaviti i odmah je odjavljen sa svih uređaja."}
      </p>
      <Button type="submit" variant="outline" disabled={pending}>
        {blocked ? "Odblokiraj nalog" : "Blokiraj nalog"}
      </Button>
    </form>
  );
}
