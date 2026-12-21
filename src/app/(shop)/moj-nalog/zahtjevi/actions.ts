"use server";

import { requireUser } from "@/server/auth/guards";
import { createExchangeRequest, type CreateRequestResult } from "@/server/exchanges/create-request";

export async function createExchangeRequestAction(input: unknown): Promise<CreateRequestResult> {
  const user = await requireUser({ returnTo: "/moj-nalog/narudzbe" });
  return createExchangeRequest(input, { userId: user.id });
}
