import { cn } from "./cn";

/** Derives the id used to link an input with its <FieldError>. */
export const fieldErrorId = (fieldName: string) => `${fieldName}-error`;

/**
 * Validation message for a field. Give it the same `id` as the input's
 * `errorId` prop so screen readers announce it (aria-describedby).
 */
export function FieldError({
  id,
  message,
  className,
}: {
  id: string;
  message?: string;
  className?: string;
}) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className={cn("mt-1.5 text-sm text-sale", className)}>
      {message}
    </p>
  );
}
