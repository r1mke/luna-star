"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";

import { placeOrderAction, type PlaceOrderActionResult } from "@/app/(shop)/narudzba/actions";
import { CartEmpty } from "@/components/cart/cart-view";
import { cart as cartStore, useCart } from "@/components/cart/cart-store";
import { useHydrated, usePricedCart } from "@/components/cart/use-priced-cart";
import { Button, FieldError, fieldErrorId, Input, Label } from "@/components/ui";
import type { CheckoutPrefill } from "@/server/account/profile";
import type { CityOption } from "@/server/cities";
import { formatKM } from "@/shared/format";
import { LIMITS } from "@/shared/limits";
import {
  checkoutFormSchema,
  type CheckoutFormInput,
  type CheckoutFormValues,
} from "@/shared/schemas/checkout";

import { CitySelect } from "./city-select";
import { OrderSummary, OrderSummarySkeleton } from "./order-summary";

type FieldName = keyof CheckoutFormInput;

const DEFAULTS: CheckoutFormInput = {
  fullName: "",
  email: "",
  phone: "",
  street: "",
  cityId: "",
  note: "",
  acceptTerms: false,
  createAccount: false,
  hp: "",
};

type SubmitError = Exclude<PlaceOrderActionResult, { status: "OK" }>;

export function CheckoutSkeleton() {
  return (
    <div className="grid items-start gap-8 lg:grid-cols-[1fr_420px] lg:gap-12" aria-busy="true">
      <div className="order-2 space-y-5 lg:order-1">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="space-y-2">
            <div className="h-4 w-32 animate-pulse rounded-sm bg-line" />
            <div className="h-11 w-full animate-pulse rounded-sm bg-line" />
          </div>
        ))}
        <div className="h-12 w-full animate-pulse rounded-sm bg-line" />
      </div>
      <div className="order-1 lg:order-2">
        <OrderSummarySkeleton />
      </div>
    </div>
  );
}

/** Checkout: customer data + server-priced summary; submits ids/quantities only. */
export function CheckoutForm({
  cities,
  kakanjFree,
  prefill,
}: {
  cities: CityOption[];
  kakanjFree: boolean;
  /** Saved data of the signed-in customer (editable); null for guests. */
  prefill: CheckoutPrefill | null;
}) {
  const router = useRouter();
  const hydrated = useHydrated();
  const lines = useCart();
  const [done, setDone] = useState(false);
  const [submitError, setSubmitError] = useState<SubmitError | null>(null);

  const form = useForm<CheckoutFormInput, unknown, CheckoutFormValues>({
    resolver: zodResolver(checkoutFormSchema),
    mode: "onTouched",
    defaultValues: { ...DEFAULTS, ...prefill },
  });
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = form;

  // eslint-disable-next-line react-hooks/incompatible-library -- watch() is the documented RHF API
  const cityId = form.watch("cityId");
  const priced = usePricedCart(lines, cityId || undefined);

  if (!hydrated || done) return <CheckoutSkeleton />;
  if (lines.length === 0) return <CartEmpty />;

  const data = priced.data;
  const canSubmit = !!data && data.canCheckout && !priced.pending && !isSubmitting;

  const onSubmit = async (values: CheckoutFormValues) => {
    if (!data) return;
    setSubmitError(null);
    let result: PlaceOrderActionResult;
    try {
      result = await placeOrderAction({ ...values, lines, expectedTotal: data.total });
    } catch {
      setSubmitError({
        status: "ERROR",
        message: "Veza sa serverom nije uspjela. Provjerite internet i pokušajte ponovo.",
      });
      return;
    }
    if (result.status === "OK") {
      setDone(true);
      cartStore.clear();
      router.replace(
        `/narudzba/potvrda/${encodeURIComponent(result.orderNumber)}${result.createAccount ? "?nalog=1" : ""}`,
      );
      return;
    }
    if (result.status === "INVALID") {
      for (const [field, message] of Object.entries(result.fieldErrors)) {
        if (field in DEFAULTS) setError(field as FieldName, { message });
      }
    }
    if ("cart" in result) priced.override(result.cart);
    setSubmitError(result);
  };

  const err = (name: FieldName) => (errors[name] ? fieldErrorId(name) : undefined);

  return (
    <div className="grid items-start gap-8 lg:grid-cols-[1fr_420px] lg:gap-12">
      <form
        className="order-2 space-y-8 lg:order-1"
        onSubmit={handleSubmit(onSubmit)}
        noValidate
        aria-labelledby="checkout-title"
      >
        <fieldset className="space-y-5">
          <legend className="mb-4 font-serif text-2xl font-semibold">Podaci za dostavu</legend>

          <div>
            <Label htmlFor="fullName" required>
              Ime i prezime
            </Label>
            <Input
              id="fullName"
              autoComplete="name"
              maxLength={LIMITS.PERSON_NAME_MAX}
              errorId={err("fullName")}
              {...register("fullName")}
            />
            <FieldError id={fieldErrorId("fullName")} message={errors.fullName?.message} />
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <Label htmlFor="email" required>
                E-mail
              </Label>
              <Input
                id="email"
                type="email"
                inputMode="email"
                autoComplete="email"
                maxLength={LIMITS.EMAIL_MAX}
                errorId={err("email")}
                aria-describedby="email-hint"
                {...register("email")}
              />
              <p id="email-hint" className="mt-1 text-xs text-muted">
                Na ovu adresu šaljemo potvrdu narudžbe.
              </p>
              <FieldError id={fieldErrorId("email")} message={errors.email?.message} />
            </div>
            <div>
              <Label htmlFor="phone" required>
                Telefon
              </Label>
              <Input
                id="phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="062 123 456"
                maxLength={LIMITS.PHONE_MAX}
                errorId={err("phone")}
                aria-describedby="phone-hint"
                {...register("phone")}
              />
              <p id="phone-hint" className="mt-1 text-xs text-muted">
                Pozvat ćemo vas radi potvrde narudžbe.
              </p>
              <FieldError id={fieldErrorId("phone")} message={errors.phone?.message} />
            </div>
          </div>

          <div>
            <Label htmlFor="street" required>
              Ulica i broj
            </Label>
            <Input
              id="street"
              autoComplete="street-address"
              maxLength={LIMITS.ADDRESS_MAX}
              errorId={err("street")}
              {...register("street")}
            />
            <FieldError id={fieldErrorId("street")} message={errors.street?.message} />
          </div>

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
                  errorId={err("cityId")}
                  kakanjFree={kakanjFree}
                />
              )}
            />
            <FieldError id={fieldErrorId("cityId")} message={errors.cityId?.message} />
          </div>

          <div>
            <Label htmlFor="note">Napomena (nije obavezno)</Label>
            <textarea
              id="note"
              rows={3}
              maxLength={LIMITS.NOTE_MAX}
              placeholder="Npr. sprat, interfon ili vrijeme kada ste dostupni"
              className="w-full rounded-sm border border-line bg-white px-3 py-2 text-base text-navy placeholder:text-muted focus-visible:border-navy"
              aria-invalid={errors.note ? true : undefined}
              aria-describedby={err("note")}
              {...register("note")}
            />
            <FieldError id={fieldErrorId("note")} message={errors.note?.message} />
          </div>

          {/* Honeypot: invisible to people and assistive tech; bots fill it. */}
          <div className="absolute -left-[10000px] h-px w-px overflow-hidden" aria-hidden="true">
            <label htmlFor="hp">Ne popunjavajte ovo polje</label>
            <input id="hp" type="text" tabIndex={-1} autoComplete="off" {...register("hp")} />
          </div>
        </fieldset>

        <fieldset>
          <legend className="mb-3 font-serif text-2xl font-semibold">Plaćanje</legend>
          <label className="flex min-h-11 items-center gap-3 border border-navy px-4 py-3">
            <input
              type="radio"
              name="payment"
              value="cod"
              checked
              readOnly
              className="size-5 accent-navy"
            />
            <span>
              <span className="font-semibold">Plaćanje pouzećem</span>
              <span className="block text-sm text-muted">
                Gotovinom kuriru pri preuzimanju paketa.
              </span>
            </span>
          </label>
        </fieldset>

        <div className="space-y-3">
          <label className="flex min-h-11 cursor-pointer items-start gap-3">
            <input
              type="checkbox"
              className="mt-0.5 size-5 flex-none accent-navy"
              aria-invalid={errors.acceptTerms ? true : undefined}
              aria-describedby={err("acceptTerms")}
              {...register("acceptTerms")}
            />
            <span className="text-sm">
              Prihvatam{" "}
              <Link href="/uslovi-koristenja" target="_blank" className="font-semibold underline">
                uslove korištenja
              </Link>{" "}
              i{" "}
              <Link href="/privatnost" target="_blank" className="font-semibold underline">
                politiku privatnosti
              </Link>
              .{" "}
              <span className="text-sale" aria-hidden="true">
                *
              </span>
            </span>
          </label>
          <FieldError id={fieldErrorId("acceptTerms")} message={errors.acceptTerms?.message} />

          {!prefill && (
            <label className="flex min-h-11 cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                className="mt-0.5 size-5 flex-none accent-navy"
                {...register("createAccount")}
              />
              <span className="text-sm">
                Napravi nalog s ovim podacima
                <span className="block text-muted">
                  Pratite narudžbe i jednostavno zatražite zamjenu. Nalog potvrđujete nakon
                  narudžbe.
                </span>
              </span>
            </label>
          )}
        </div>

        {submitError && (
          <div
            className="border-l-4 border-sale bg-cream px-4 py-3"
            role="alert"
            data-testid="checkout-error"
          >
            <p className="font-semibold text-sale">{submitError.message}</p>
            {(submitError.status === "OUT_OF_STOCK" || submitError.status === "UNAVAILABLE") && (
              <Link
                href="/korpa"
                className="mt-2 inline-flex min-h-11 items-center font-semibold underline"
              >
                Uredi korpu
              </Link>
            )}
          </div>
        )}

        {data && !data.canCheckout && !submitError && (
          <div className="border-l-4 border-sale bg-cream px-4 py-3" role="alert">
            <p>Neki artikli nisu dostupni u traženoj količini.</p>
            <Link
              href="/korpa"
              className="mt-1 inline-flex min-h-11 items-center font-semibold underline"
            >
              Uredi korpu
            </Link>
          </div>
        )}

        <Button type="submit" size="lg" className="w-full" disabled={!canSubmit}>
          {isSubmitting
            ? "Šaljemo narudžbu…"
            : submitError?.status === "PRICE_CHANGED"
              ? `Potvrdi novi iznos${data ? `: ${formatKM(data.total)}` : ""}`
              : `Potvrdi narudžbu${data ? ` · ${formatKM(data.total)}` : ""}`}
        </Button>
        <p className="text-center text-xs text-muted">
          Narudžbu potvrđujemo telefonom prije slanja. Plaćate tek pri preuzimanju.
        </p>
      </form>

      <div className="order-1 lg:order-2">
        {data ? <OrderSummary cart={data} pending={priced.pending} /> : <OrderSummarySkeleton />}
        {priced.error && (
          <p className="mt-2 text-sm text-sale" role="alert">
            Cijene nisu osvježene.{" "}
            <button type="button" className="min-h-11 underline" onClick={priced.retry}>
              Pokušaj ponovo
            </button>
          </p>
        )}
      </div>
    </div>
  );
}
