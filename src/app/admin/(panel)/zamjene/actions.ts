"use server";

import { FIX_ERRORS, type AdminFormState } from "@/components/admin/form-state";
import { requireAdmin, type CurrentUser } from "@/server/auth/guards";
import {
  completeExchange,
  decideExchange,
  receiveExchangeItems,
  refundReturn,
  saveExchangeNote,
  shipReplacement,
} from "@/server/exchanges/admin";
import { finish, invalidInput, revalidateStock } from "@/server/orders/admin-action";
import { formatKM } from "@/shared/format";
import { exchangeNoteSchema, parseExchangeStep } from "@/shared/schemas/admin-exchanges";

/** One action for all processing steps; the `step` field picks the schema and the service. */
export async function processExchangeAction(
  _prev: AdminFormState,
  form: FormData,
): Promise<AdminFormState> {
  const user = await requireAdmin();
  const parsed = parseExchangeStep(form);
  if (!parsed) return { status: "error", message: FIX_ERRORS };
  if (!parsed.success) return invalidInput(parsed.error);
  return runStep(parsed.data, user);
}

type Step = Extract<NonNullable<ReturnType<typeof parseExchangeStep>>, { success: true }>["data"];

async function runStep(input: Step, user: CurrentUser): Promise<AdminFormState> {
  switch (input.step) {
    case "decision": {
      const result = await decideExchange(input, user);
      if (result.ok) revalidateStock(result.value.productIds);
      return finish(
        result,
        input.decision === "APPROVE" ? "Zahtjev je odobren." : "Zahtjev je odbijen.",
      );
    }
    case "received": {
      const result = await receiveExchangeItems(input, user);
      if (result.ok) revalidateStock(result.value.productIds);
      return finish(result, "Prijem artikla je evidentiran.");
    }
    case "shipment":
      return finish(await shipReplacement(input, user), "Nova pošiljka je evidentirana.");
    case "refund":
      return finish(
        await refundReturn(input, user),
        ({ refundAmount }) => `Povrat novca je evidentiran: ${formatKM(refundAmount)}.`,
      );
    case "complete":
      return finish(await completeExchange(input, user), "Zahtjev je završen.");
  }
}

export async function saveExchangeNoteAction(
  _prev: AdminFormState,
  form: FormData,
): Promise<AdminFormState> {
  await requireAdmin();
  const parsed = exchangeNoteSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return invalidInput(parsed.error);
  return finish(await saveExchangeNote(parsed.data), "Bilješka je spremljena.");
}
