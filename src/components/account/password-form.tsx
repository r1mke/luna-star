"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { changePasswordAction, type AccountActionResult } from "@/app/(shop)/moj-nalog/actions";
import { Button } from "@/components/ui";
import { LIMITS } from "@/shared/limits";
import {
  changePasswordSchema,
  type ChangePasswordInput,
  type ChangePasswordValues,
} from "@/shared/schemas/account";

import { CONNECTION_ERROR, FormField } from "./form-field";
import { Notice } from "./parts";

const FIELDS = ["currentPassword", "newPassword", "confirmPassword"] as const;

export function PasswordForm() {
  const [result, setResult] = useState<AccountActionResult | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ChangePasswordInput, unknown, ChangePasswordValues>({
    resolver: zodResolver(changePasswordSchema),
    mode: "onTouched",
    defaultValues: { currentPassword: "", newPassword: "", confirmPassword: "" },
  });

  const onSubmit = async (values: ChangePasswordValues) => {
    setResult(null);
    try {
      const r = await changePasswordAction(values);
      if (r.status === "OK") reset();
      else {
        for (const field of FIELDS) {
          const message = r.fieldErrors?.[field];
          if (message) setError(field, { message });
        }
      }
      setResult(r);
    } catch {
      setResult({ status: "ERROR", message: CONNECTION_ERROR });
    }
  };

  const common = { type: "password", required: true, maxLength: LIMITS.PASSWORD_MAX } as const;
  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      noValidate
      className="mt-4 max-w-xl space-y-5"
      aria-labelledby="password-title"
    >
      <FormField
        {...common}
        id="currentPassword"
        label="Trenutna lozinka"
        autoComplete="current-password"
        error={errors.currentPassword?.message}
        registration={register("currentPassword")}
      />
      <FormField
        {...common}
        id="newPassword"
        label="Nova lozinka"
        hint={`Najmanje ${LIMITS.PASSWORD_MIN} znakova.`}
        autoComplete="new-password"
        error={errors.newPassword?.message}
        registration={register("newPassword")}
      />
      <FormField
        {...common}
        id="confirmPassword"
        label="Ponovite novu lozinku"
        autoComplete="new-password"
        error={errors.confirmPassword?.message}
        registration={register("confirmPassword")}
      />
      {result && (
        <Notice tone={result.status === "OK" ? "info" : "error"}>
          {result.status === "OK"
            ? "Lozinka je promijenjena. Odjavili smo vas sa svih drugih uređaja."
            : result.message}
        </Notice>
      )}
      <Button type="submit" disabled={isSubmitting}>
        {isSubmitting ? "Spremamo…" : "Promijeni lozinku"}
      </Button>
    </form>
  );
}
