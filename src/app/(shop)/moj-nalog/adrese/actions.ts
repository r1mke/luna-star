"use server";

import { refresh } from "next/cache";

import {
  deleteAddress,
  saveAddress,
  setDefaultAddress,
  type SaveAddressResult,
} from "@/server/account/addresses";
import { hitAccountLimit } from "@/server/account/rate-limits";
import { requireUser } from "@/server/auth/guards";
import { LIMITS } from "@/shared/limits";
import { accountIdSchema, addressSchema } from "@/shared/schemas/account";
import { fieldErrors } from "@/shared/schemas/auth";

import type { AccountActionResult } from "../actions";

const RETURN_TO = "/moj-nalog/adrese";
const NOT_FOUND = "Adresa nije pronađena. Osvježite stranicu.";
const FIX_ERRORS = "Provjerite označena polja.";
const error = (message: string): AccountActionResult => ({ status: "ERROR", message });
const RATE_LIMITED = error("Previše izmjena. Pokušajte ponovo za nekoliko minuta.");

const SAVE_ERRORS: Record<Exclude<SaveAddressResult, "OK">, AccountActionResult> = {
  NOT_FOUND: error(NOT_FOUND),
  LIMIT_REACHED: error(
    `Možete sačuvati najviše ${LIMITS.ADDRESSES_MAX} adresa. Obrišite neku pa pokušajte ponovo.`,
  ),
  INVALID_CITY: {
    status: "ERROR",
    message: FIX_ERRORS,
    fieldErrors: { cityId: "Odabrani grad nije pronađen. Odaberite grad ponovo." },
  },
};

/** `id` null creates a new address. */
export async function saveAddressAction(id: unknown, input: unknown): Promise<AccountActionResult> {
  const user = await requireUser({ returnTo: RETURN_TO });
  const parsedId = accountIdSchema.nullable().safeParse(id);
  if (!parsedId.success) return error(NOT_FOUND);
  const parsed = addressSchema.safeParse(input);
  if (!parsed.success) {
    return { status: "ERROR", message: FIX_ERRORS, fieldErrors: fieldErrors(parsed.error) };
  }
  if (!(await hitAccountLimit("write", user.id))) return RATE_LIMITED;
  const result = await saveAddress(user.id, parsedId.data, parsed.data);
  return result === "OK" ? { status: "OK" } : SAVE_ERRORS[result];
}

async function changeAddress(
  id: unknown,
  change: (userId: string, id: string) => Promise<boolean>,
): Promise<AccountActionResult> {
  const user = await requireUser({ returnTo: RETURN_TO });
  const parsed = accountIdSchema.safeParse(id);
  if (!parsed.success) return error(NOT_FOUND);
  if (!(await hitAccountLimit("write", user.id))) return RATE_LIMITED;
  if (!(await change(user.id, parsed.data))) return error(NOT_FOUND);
  refresh();
  return { status: "OK" };
}

export async function setDefaultAddressAction(id: unknown): Promise<AccountActionResult> {
  return changeAddress(id, setDefaultAddress);
}

export async function deleteAddressAction(id: unknown): Promise<AccountActionResult> {
  return changeAddress(id, deleteAddress);
}
