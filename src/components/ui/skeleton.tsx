import type { ComponentProps } from "react";

import { cn } from "./cn";

/** Placeholder block for loading states. Size it with className. */
export function Skeleton({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      aria-hidden="true"
      className={cn("animate-pulse rounded-sm bg-line", className)}
      {...props}
    />
  );
}
