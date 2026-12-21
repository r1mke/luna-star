"use client";

import { unstable_rethrow } from "next/navigation";
import { useRef, useState, useTransition, type FormEvent } from "react";

import type { ActionResult } from "@/server/admin/catalog-action";
import { issuesByPath } from "@/shared/schemas/admin-common";
import type { z } from "@/shared/validation/messages";

import { useNetworkError, useNotice } from "./notice";

/**
 * Controlled admin form: validates with the schema the server uses, sends the
 * raw input to a server action and shows its field errors. When the server
 * data (`initial`) changes and nothing unsaved is typed, the form adopts it.
 */
export function useAdminForm<V extends object, T>({
  schema,
  initial,
  action,
  onSuccess,
  resetOnSuccess = false,
}: {
  schema: z.ZodType;
  initial: V;
  action: (values: V) => Promise<ActionResult<T>>;
  onSuccess?: (data: T) => void;
  /** For "new" forms: Next.js keeps the page mounted, so the next visit must start empty. */
  resetOnSuccess?: boolean;
}) {
  const notice = useNotice();
  const networkError = useNetworkError();
  const formRef = useRef<HTMLFormElement>(null);
  const [pending, startTransition] = useTransition();
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const initialKey = JSON.stringify(initial);
  const [adoptedKey, setAdoptedKey] = useState(initialKey);
  /** Serialized values that count as "nothing unsaved": last loaded or last saved. */
  const [cleanKey, setCleanKey] = useState(initialKey);

  const dirty = JSON.stringify(values) !== cleanKey;
  if (initialKey !== adoptedKey && !dirty) {
    setAdoptedKey(initialKey);
    setCleanKey(initialKey);
    setValues(initial);
  }

  function set<K extends keyof V & string>(key: K, value: V[K]) {
    setValues((prev) => ({ ...prev, [key]: value }));
    clearErrors(key);
  }

  /** Clears errors of a field and everything nested in it. */
  function clearErrors(path: string) {
    notice.clear(); // the message described the previous attempt
    setErrors((prev) => {
      const rest = Object.entries(prev).filter(([k]) => k !== path && !k.startsWith(`${path}.`));
      return rest.length === Object.keys(prev).length ? prev : Object.fromEntries(rest);
    });
  }

  function fail(message: string, fieldErrors: Record<string, string>) {
    setErrors(fieldErrors);
    notice.error(message);
    // After the re-render, move to the first invalid field.
    window.setTimeout(() => {
      formRef.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
    }, 0);
  }

  /** Validates in the browser; true when the values may be sent. */
  function validate(): boolean {
    const parsed = schema.safeParse(values);
    if (parsed.success) {
      setErrors({});
      return true;
    }
    fail("Provjerite označena polja.", issuesByPath(parsed.error));
    return false;
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (pending || !validate()) return;
    const submitted = values;
    startTransition(async () => {
      try {
        const result = await action(submitted);
        if (!result.ok) return fail(result.message, result.fieldErrors);
        setCleanKey(JSON.stringify(resetOnSuccess ? initial : submitted));
        if (resetOnSuccess) setValues(initial);
        notice.success(result.message);
        onSuccess?.(result.data);
      } catch (error) {
        unstable_rethrow(error);
        networkError();
      }
    });
  }

  return {
    formRef,
    values,
    set,
    setValues,
    errors,
    fail,
    clearErrors,
    validate,
    pending,
    dirty,
    onSubmit,
  };
}
