"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { updateProfileAction, type AccountActionResult } from "@/app/(shop)/moj-nalog/actions";
import { Button } from "@/components/ui";
import { LIMITS } from "@/shared/limits";
import { profileSchema, type ProfileInput, type ProfileValues } from "@/shared/schemas/account";

import { CONNECTION_ERROR, isNavigation, FormField } from "./form-field";
import { Notice } from "./parts";

export function ProfileForm({ name, phone }: { name: string; phone: string }) {
  const [result, setResult] = useState<AccountActionResult | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ProfileInput, unknown, ProfileValues>({
    resolver: zodResolver(profileSchema),
    mode: "onTouched",
    defaultValues: { name, phone },
  });

  const onSubmit = async (values: ProfileValues) => {
    setResult(null);
    try {
      const r = await updateProfileAction(values);
      for (const field of ["name", "phone"] as const) {
        const message = r.status === "ERROR" ? r.fieldErrors?.[field] : undefined;
        if (message) setError(field, { message });
      }
      setResult(r);
    } catch (e) {
      if (!isNavigation(e)) setResult({ status: "ERROR", message: CONNECTION_ERROR });
    }
  };

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      noValidate
      className="mt-4 max-w-xl space-y-5"
      aria-labelledby="profile-title"
    >
      <FormField
        id="name"
        label="Ime i prezime"
        required
        autoComplete="name"
        maxLength={LIMITS.PERSON_NAME_MAX}
        error={errors.name?.message}
        registration={register("name")}
      />
      <FormField
        id="phone"
        label="Telefon (nije obavezno)"
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        placeholder="062 123 456"
        maxLength={LIMITS.PHONE_MAX}
        error={errors.phone?.message as string | undefined}
        registration={register("phone")}
      />
      {result && (
        <Notice tone={result.status === "OK" ? "info" : "error"}>
          {result.status === "OK" ? "Podaci su sačuvani." : result.message}
        </Notice>
      )}
      <Button type="submit" disabled={isSubmitting}>
        {isSubmitting ? "Spremamo…" : "Sačuvaj podatke"}
      </Button>
    </form>
  );
}
