"use client";

import { unstable_rethrow } from "next/navigation";
import { useTransition, type ReactNode } from "react";

import { Button, type ButtonVariant } from "@/components/ui";
import type { ActionResult } from "@/server/admin/catalog-action";

import { useNetworkError, useNotice } from "./notice";

/** Runs a server action and shows its result; `confirm` asks first (deletes). */
export function useRunAction() {
  const [pending, startTransition] = useTransition();
  const notice = useNotice();
  const networkError = useNetworkError();

  function run<T>(action: () => Promise<ActionResult<T>>, onSuccess?: (data: T) => void) {
    startTransition(async () => {
      try {
        const result = await action();
        if (!result.ok) return notice.error(result.message);
        if (result.message) notice.success(result.message);
        onSuccess?.(result.data);
      } catch (error) {
        unstable_rethrow(error);
        networkError();
      }
    });
  }
  return { pending, run };
}

export function ActionButton<I, T>({
  action,
  input,
  confirm,
  onSuccess,
  label,
  variant = "outline",
  className,
  disabled,
  children,
}: {
  action: (input: I) => Promise<ActionResult<T>>;
  input: I;
  confirm?: string;
  onSuccess?: (data: T) => void;
  /** Accessible name when the content is only a symbol. */
  label?: string;
  variant?: ButtonVariant;
  className?: string;
  disabled?: boolean;
  children: ReactNode;
}) {
  const { pending, run } = useRunAction();
  return (
    <Button
      variant={variant}
      className={className}
      aria-label={label}
      title={label}
      disabled={disabled || pending}
      onClick={() => {
        if (confirm && !window.confirm(confirm)) return;
        run(() => action(input), onSuccess);
      }}
    >
      {children}
    </Button>
  );
}

/** Up/down arrows for manual ordering. */
export function MoveButtons<I extends object>({
  action,
  input,
  name,
  first,
  last,
  horizontal,
}: {
  action: (input: I & { direction: "up" | "down" }) => Promise<ActionResult>;
  input: I;
  /** What is moved, for screen readers. */
  name: string;
  first: boolean;
  last: boolean;
  horizontal?: boolean;
}) {
  return (
    <span className="inline-flex">
      <ActionButton
        action={action}
        input={{ ...input, direction: "up" }}
        label={`Pomjeri ${horizontal ? "lijevo" : "gore"}: ${name}`}
        variant="ghost"
        className="w-11 px-0!"
        disabled={first}
      >
        <span aria-hidden="true">{horizontal ? "←" : "↑"}</span>
      </ActionButton>
      <ActionButton
        action={action}
        input={{ ...input, direction: "down" }}
        label={`Pomjeri ${horizontal ? "desno" : "dolje"}: ${name}`}
        variant="ghost"
        className="w-11 px-0!"
        disabled={last}
      >
        <span aria-hidden="true">{horizontal ? "→" : "↓"}</span>
      </ActionButton>
    </span>
  );
}
