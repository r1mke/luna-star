"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";

import { saveAddressAction } from "@/app/(shop)/moj-nalog/adrese/actions";
import { CitySelect } from "@/components/checkout/city-select";
import { Button, ButtonLink, FieldError, Label, fieldErrorId } from "@/components/ui";
import type { CityOption } from "@/server/cities";
import { LIMITS } from "@/shared/limits";
import { addressSchema, type AddressInput, type AddressValues } from "@/shared/schemas/account";

import { CONNECTION_ERROR, isNavigation, FormField } from "./form-field";
import { Notice } from "./parts";

export function AddressForm({
  id,
  defaults,
  cities,
  kakanjFree,
  lockDefault,
}: {
  /** null = new address. */
  id: string | null;
  defaults: AddressInput;
  cities: CityOption[];
  kakanjFree: boolean;
  /** The only or current default address stays the default. */
  lockDefault: boolean;
}) {
  const router = useRouter();
  const [error, setFormError] = useState<string | null>(null);
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<AddressInput, unknown, AddressValues>({
    resolver: zodResolver(addressSchema),
    mode: "onTouched",
    defaultValues: defaults,
  });

  const onSubmit = async (values: AddressValues) => {
    setFormError(null);
    try {
      const r = await saveAddressAction(id, values);
      if (r.status === "OK") {
        router.push("/moj-nalog/adrese");
        return;
      }
      for (const [field, message] of Object.entries(r.fieldErrors ?? {})) {
        if (field in defaults && message) setError(field as keyof AddressInput, { message });
      }
      setFormError(r.message);
    } catch (e) {
      if (!isNavigation(e)) setFormError(CONNECTION_ERROR);
    }
  };

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      noValidate
      className="max-w-xl space-y-5"
      aria-label="Adresa"
    >
      <FormField
        id="fullName"
        label="Ime i prezime"
        required
        autoComplete="name"
        maxLength={LIMITS.PERSON_NAME_MAX}
        error={errors.fullName?.message}
        registration={register("fullName")}
      />
      <FormField
        id="phone"
        label="Telefon"
        required
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        placeholder="062 123 456"
        maxLength={LIMITS.PHONE_MAX}
        error={errors.phone?.message}
        registration={register("phone")}
      />
      <FormField
        id="street"
        label="Ulica i broj"
        required
        autoComplete="street-address"
        maxLength={LIMITS.ADDRESS_MAX}
        error={errors.street?.message}
        registration={register("street")}
      />
      <div>
        <Label htmlFor="cityId" required>
          Grad
        </Label>
        <Controller
          control={control}
          name="cityId"
          render={({ field }) => (
            <CitySelect
              id="cityId"
              cities={cities}
              value={field.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
              inputRef={field.ref}
              errorId={errors.cityId ? fieldErrorId("cityId") : undefined}
              kakanjFree={kakanjFree}
            />
          )}
        />
        <FieldError id={fieldErrorId("cityId")} message={errors.cityId?.message} />
      </div>
      <FormField
        id="note"
        label="Napomena za dostavu (nije obavezno)"
        maxLength={LIMITS.NOTE_MAX}
        placeholder="Npr. sprat ili interfon"
        error={errors.note?.message}
        registration={register("note")}
      />
      {lockDefault ? (
        <p className="text-sm text-muted">Ovo je vaša glavna adresa.</p>
      ) : (
        <label className="flex min-h-11 cursor-pointer items-center gap-3">
          <input type="checkbox" className="size-5 accent-navy" {...register("isDefault")} />
          <span className="text-sm">Koristi kao glavnu adresu</span>
        </label>
      )}
      {error && <Notice tone="error">{error}</Notice>}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Spremamo…" : "Sačuvaj adresu"}
        </Button>
        <ButtonLink href="/moj-nalog/adrese" variant="outline">
          Odustani
        </ButtonLink>
      </div>
    </form>
  );
}
