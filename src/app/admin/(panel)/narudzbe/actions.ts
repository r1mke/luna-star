"use server";

import type { AdminFormState } from "@/components/admin/form-state";
import { ORDER_STATUS_LABELS } from "@/domain/types";
import { requireAdmin } from "@/server/auth/guards";
import { finish, invalidInput, revalidateStock } from "@/server/orders/admin-action";
import { recordReturn } from "@/server/orders/admin-returns";
import { changeOrderStatus, saveOrderNote, setCodCollected } from "@/server/orders/admin-status";
import { formatKM } from "@/shared/format";
import {
  codCollectedSchema,
  orderNoteSchema,
  orderStatusChangeSchema,
  recordReturnSchema,
  returnFormInput,
} from "@/shared/schemas/admin-orders";

export async function changeOrderStatusAction(
  _prev: AdminFormState,
  form: FormData,
): Promise<AdminFormState> {
  const user = await requireAdmin();
  const parsed = orderStatusChangeSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return invalidInput(parsed.error);
  const result = await changeOrderStatus(parsed.data, user);
  if (result.ok) revalidateStock(result.value.productIds);
  return finish(result, `Novi status: ${ORDER_STATUS_LABELS[parsed.data.to]}.`);
}

export async function setCodCollectedAction(
  _prev: AdminFormState,
  form: FormData,
): Promise<AdminFormState> {
  await requireAdmin();
  const parsed = codCollectedSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return invalidInput(parsed.error);
  return finish(
    await setCodCollected(parsed.data),
    parsed.data.collected ? "Pouzeće je označeno kao naplaćeno." : "Oznaka naplate je uklonjena.",
  );
}

export async function saveOrderNoteAction(
  _prev: AdminFormState,
  form: FormData,
): Promise<AdminFormState> {
  await requireAdmin();
  const parsed = orderNoteSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return invalidInput(parsed.error);
  return finish(await saveOrderNote(parsed.data), "Bilješka je spremljena.");
}

export async function recordReturnAction(
  _prev: AdminFormState,
  form: FormData,
): Promise<AdminFormState> {
  const user = await requireAdmin();
  const parsed = recordReturnSchema.safeParse(returnFormInput(form));
  if (!parsed.success) return invalidInput(parsed.error);
  const result = await recordReturn(parsed.data, user);
  if (result.ok) revalidateStock(result.value.productIds);
  return finish(
    result,
    ({ refundAmount }) =>
      `Povrat je evidentiran. Iznos za povrat kupcu: ${formatKM(refundAmount)}.`,
  );
}
