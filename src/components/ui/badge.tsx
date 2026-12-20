import type { ComponentProps } from "react";

import { cn } from "./cn";

export type BadgeVariant = "new" | "sale" | "neutral";

const variants: Record<BadgeVariant, string> = {
  new: "bg-navy text-white",
  sale: "bg-sale text-white",
  neutral: "bg-cream text-navy",
};

export function Badge({
  variant = "neutral",
  className,
  ...props
}: ComponentProps<"span"> & { variant?: BadgeVariant }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-sm px-2 py-0.5 text-xs font-bold tracking-wide uppercase",
        variants[variant],
        className,
      )}
      {...props}
    />
  );
}
