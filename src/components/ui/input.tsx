import type { ComponentProps } from "react";

import { cn } from "./cn";

/**
 * Text input. Pass `errorId` (the id of a <FieldError>) when the field is
 * invalid: it sets aria-invalid and links the message via aria-describedby.
 */
export function Input({
  className,
  errorId,
  "aria-describedby": describedBy,
  ...props
}: ComponentProps<"input"> & { errorId?: string }) {
  return (
    <input
      className={cn(
        "min-h-11 w-full rounded-sm border border-line bg-white px-3 text-base text-navy",
        "placeholder:text-muted focus-visible:border-navy",
        errorId && "border-sale",
        className,
      )}
      aria-invalid={errorId ? true : undefined}
      aria-describedby={cn(describedBy, errorId) || undefined}
      {...props}
    />
  );
}
