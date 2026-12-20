"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";

import { buttonClasses } from "@/components/ui";
import { verifyEmailAction } from "@/server/auth/actions";

import { FormMessage, SubmitButton, useAuthForm } from "./form-parts";

/**
 * Verifies with a POST, submitted automatically once the page has loaded.
 * A plain GET never consumes the token, so link scanners in mail clients
 * cannot use up the link; without JavaScript the user presses the button.
 */
export function VerifyForm({ token }: { token: string }) {
  const { state, formAction } = useAuthForm(verifyEmailAction);
  const formRef = useRef<HTMLFormElement>(null);
  const sent = useRef(false);

  useEffect(() => {
    if (!sent.current) {
      sent.current = true;
      formRef.current?.requestSubmit();
    }
  }, []);

  if (state.status === "success") {
    return (
      <div className="flex flex-col gap-5">
        <FormMessage state={state} />
        <Link href="/prijava" className={buttonClasses({ size: "lg", className: "w-full" })}>
          Prijavi se
        </Link>
      </div>
    );
  }
  if (state.status === "error") {
    return (
      <div className="flex flex-col gap-5">
        <FormMessage state={state} />
        <Link
          href="/potvrda-emaila"
          className={buttonClasses({ variant: "outline", size: "lg", className: "w-full" })}
        >
          Pošalji novi link
        </Link>
      </div>
    );
  }
  return (
    <form ref={formRef} action={formAction} className="flex flex-col gap-5">
      <input type="hidden" name="token" value={token} />
      <SubmitButton>Potvrdi e-mail</SubmitButton>
    </form>
  );
}
