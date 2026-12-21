import "server-only";

import { findCity } from "@/server/cities";
import { db } from "@/server/db";
import { LIMITS } from "@/shared/limits";
import type { AddressValues } from "@/shared/schemas/account";

import { lockUser } from "./lock-user";

/**
 * Saved delivery addresses. Invariant: a customer with addresses has exactly
 * one default (the first one automatically). Every write locks the user row
 * and filters by `userId`, so ids of other customers behave as unknown.
 */
export type AddressView = {
  id: string;
  fullName: string;
  phone: string;
  street: string;
  note: string | null;
  isDefault: boolean;
  city: { id: string; name: string; postalCode: string };
};

const addressSelect = {
  id: true,
  fullName: true,
  phone: true,
  street: true,
  note: true,
  isDefault: true,
  city: { select: { id: true, name: true, postalCode: true } },
} as const;

export function listAddresses(userId: string): Promise<AddressView[]> {
  return db.address.findMany({
    where: { userId },
    orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }, { id: "asc" }],
    select: addressSelect,
  });
}

export function getAddress(userId: string, id: string): Promise<AddressView | null> {
  return db.address.findFirst({ where: { id, userId }, select: addressSelect });
}

export type SaveAddressResult = "OK" | "NOT_FOUND" | "LIMIT_REACHED" | "INVALID_CITY";

/** Creates (`id` null) or updates an address. */
export async function saveAddress(
  userId: string,
  id: string | null,
  values: AddressValues,
): Promise<SaveAddressResult> {
  return db.$transaction(async (tx) => {
    await lockUser(tx, userId);
    if (!(await findCity(values.cityId, tx))) return "INVALID_CITY";

    const existing = await tx.address.findMany({
      where: { userId },
      select: { id: true, isDefault: true },
    });
    const current = existing.find((a) => a.id === id);
    if (id !== null && !current) return "NOT_FOUND";
    if (id === null && existing.length >= LIMITS.ADDRESSES_MAX) return "LIMIT_REACHED";

    // The default can be moved to another address, never just switched off.
    const hasOtherDefault = existing.some((a) => a.isDefault && a.id !== id);
    const isDefault = values.isDefault || !hasOtherDefault;
    if (isDefault && hasOtherDefault) {
      await tx.address.updateMany({
        where: { userId, isDefault: true },
        data: { isDefault: false },
      });
    }
    const data = {
      fullName: values.fullName,
      phone: values.phone,
      street: values.street,
      cityId: values.cityId,
      note: values.note ?? null,
      isDefault,
    };
    if (current) await tx.address.update({ where: { id: current.id }, data });
    else await tx.address.create({ data: { ...data, userId } });
    return "OK";
  });
}

export async function setDefaultAddress(userId: string, id: string): Promise<boolean> {
  return db.$transaction(async (tx) => {
    await lockUser(tx, userId);
    if ((await tx.address.count({ where: { id, userId } })) === 0) return false;
    await tx.address.updateMany({
      where: { userId, isDefault: true, id: { not: id } },
      data: { isDefault: false },
    });
    await tx.address.update({ where: { id }, data: { isDefault: true } });
    return true;
  });
}

/** Deletes an address; when it was the default, the newest remaining one takes over. */
export async function deleteAddress(userId: string, id: string): Promise<boolean> {
  return db.$transaction(async (tx) => {
    await lockUser(tx, userId);
    const { count } = await tx.address.deleteMany({ where: { id, userId } });
    if (count === 0) return false;
    const next = await tx.address.findFirst({
      where: { userId },
      orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
      select: { id: true, isDefault: true },
    });
    if (next && !next.isDefault) {
      await tx.address.update({ where: { id: next.id }, data: { isDefault: true } });
    }
    return true;
  });
}
