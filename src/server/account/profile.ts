import "server-only";

import { hashPassword, verifyPassword } from "@/server/auth/password";
import { db } from "@/server/db";
import type { ProfileValues } from "@/shared/schemas/account";
import type { CheckoutFormInput } from "@/shared/schemas/checkout";

import { hitAccountLimit } from "./rate-limits";

export type Profile = { email: string; name: string | null; phone: string | null };

export function getProfile(userId: string): Promise<Profile> {
  return db.user.findUniqueOrThrow({
    where: { id: userId },
    select: { email: true, name: true, phone: true },
  });
}

export async function updateProfile(userId: string, values: ProfileValues): Promise<void> {
  await db.user.update({
    where: { id: userId },
    data: { name: values.name, phone: values.phone ?? null },
    select: { id: true },
  });
}

export type ChangePasswordResult = "OK" | "WRONG_PASSWORD" | "RATE_LIMITED";

/**
 * Changes the password after re-checking the current one and bumps
 * `sessionVersion`, which ends every session, including this one (the action
 * signs this browser in again). Pending reset links are revoked too.
 */
export async function changePassword(
  userId: string,
  currentPassword: string,
  newPassword: string,
): Promise<ChangePasswordResult> {
  if (!(await hitAccountLimit("password", userId))) return "RATE_LIMITED";
  const { passwordHash: oldHash } = await db.user.findUniqueOrThrow({
    where: { id: userId },
    select: { passwordHash: true },
  });
  if (!oldHash || !(await verifyPassword(oldHash, currentPassword))) return "WRONG_PASSWORD";

  const passwordHash = await hashPassword(newPassword);
  return db.$transaction(async (tx) => {
    // Conditional on the verified hash: a concurrent change or reset wins.
    const { count } = await tx.user.updateMany({
      where: { id: userId, passwordHash: oldHash },
      data: { passwordHash, sessionVersion: { increment: 1 } },
    });
    if (count === 0) return "WRONG_PASSWORD";
    await tx.authToken.deleteMany({ where: { userId, type: "PASSWORD_RESET" } });
    return "OK";
  });
}

export type CheckoutPrefill = Pick<
  CheckoutFormInput,
  "fullName" | "email" | "phone" | "street" | "cityId" | "note"
>;

/** Checkout defaults: the default address, otherwise name and phone from the profile. */
export async function getCheckoutPrefill(userId: string): Promise<CheckoutPrefill> {
  const user = await db.user.findUniqueOrThrow({
    where: { id: userId },
    select: {
      email: true,
      name: true,
      phone: true,
      addresses: {
        where: { isDefault: true },
        take: 1,
        select: { fullName: true, phone: true, street: true, cityId: true, note: true },
      },
    },
  });
  const address = user.addresses[0];
  return {
    email: user.email,
    fullName: address?.fullName ?? user.name ?? "",
    phone: address?.phone ?? user.phone ?? "",
    street: address?.street ?? "",
    cityId: address?.cityId ?? "",
    note: address?.note ?? "",
  };
}
