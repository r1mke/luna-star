import type { ComponentProps } from "react";

import { cn } from "./cn";

/** Brand symbol: a star whose top ray becomes a hanger hook (public/brand/symbol.svg). */
export function LogoSymbol({ className, ...props }: ComponentProps<"svg">) {
  return (
    <svg
      viewBox="9 0 46 64"
      fill="none"
      aria-hidden
      focusable="false"
      className={cn("shrink-0 text-gold", className)}
      {...props}
    >
      <path
        fill="currentColor"
        d="M32 20C33.6 33.2 37.4 38.4 54 41C37.4 43.6 33.6 48.8 32 62C30.4 48.8 26.6 43.6 10 41C26.6 38.4 30.4 33.2 32 20Z"
      />
      <path
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        d="M32 23V17.5C32 13.6 38 13.4 38 8.4A6 6 0 0 0 26 8.4"
      />
    </svg>
  );
}

/** Symbol and name. Size and colour of the name come from `className`; the symbol scales with it. */
export function Logo({ className, ...props }: ComponentProps<"span">) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-[0.3em] font-serif leading-none font-semibold tracking-[0.1em] whitespace-nowrap uppercase",
        className,
      )}
      {...props}
    >
      <LogoSymbol className="h-[1.7em] w-auto" />
      <span className="mt-[0.45em]">Luna Star</span>
    </span>
  );
}
