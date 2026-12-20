import type { ComponentProps } from "react";

import { cn } from "./cn";

export function Label({
  className,
  required,
  children,
  ...props
}: ComponentProps<"label"> & { required?: boolean }) {
  return (
    <label className={cn("mb-1.5 block text-sm font-semibold text-navy", className)} {...props}>
      {children}
      {required && (
        <span className="text-sale" aria-hidden="true">
          {" "}
          *
        </span>
      )}
    </label>
  );
}
