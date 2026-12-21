import "server-only";

import { env } from "@/env";

/** Public link for e-mails. */
export const absoluteUrl = (path: string) => new URL(path, env.NEXT_PUBLIC_SITE_URL).toString();
