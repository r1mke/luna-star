"use client";

import { AuthError } from "../_components/auth-error";

export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  return <AuthError error={error} retry={retry} />;
}
