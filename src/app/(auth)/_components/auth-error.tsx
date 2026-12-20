"use client";

import { ErrorState } from "@/components/error-state";

export function AuthError({ error, retry }: { error: unknown; retry: () => void }) {
  return <ErrorState error={error} retry={retry} />;
}
