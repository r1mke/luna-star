import "server-only";

import { moveItem, type MoveDirection } from "@/domain/ordering";
import { db } from "@/server/db";
import type { Tx } from "@/server/stock";
import { colorSlug } from "@/shared/schemas/listing";

import { CatalogError } from "./catalog-action";

/** Size systems, sizes and colours (tabs of /admin/kategorije). */

export const ATTRIBUTE_MESSAGES = {
  systemExists: "Tip veličina s ovim nazivom već postoji.",
  systemInUse: (products: number, categories: number) =>
    `Tip veličina je u upotrebi (proizvodi: ${products}, kategorije: ${categories}) i ne može se obrisati.`,
  sizeExists: "Ova veličina već postoji u tipu.",
  sizeInUse: (n: number) => `Veličinu koriste artikli na zalihi (${n}) i ne može se obrisati.`,
  colorExists: (name: string) => `Slična boja već postoji: ${name}.`,
  colorInUse: (n: number) => `Boju koriste proizvodi (${n}) i ne može se obrisati.`,
} as const;

async function assertSystemNameFree(tx: Tx, name: string, exceptId?: string): Promise<void> {
  const clash = await tx.sizeSystem.count({
    where: { name: { equals: name, mode: "insensitive" }, id: { not: exceptId } },
  });
  if (clash > 0) throw new CatalogError(ATTRIBUTE_MESSAGES.systemExists, "name");
}

export async function createSizeSystem(name: string): Promise<void> {
  await db.$transaction(async (tx) => {
    await assertSystemNameFree(tx, name);
    const last = await tx.sizeSystem.aggregate({ _max: { position: true } });
    await tx.sizeSystem.create({ data: { name, position: (last._max.position ?? -1) + 1 } });
  });
}

export async function renameSizeSystem(id: string, name: string): Promise<void> {
  await db.$transaction(async (tx) => {
    await assertSystemNameFree(tx, name, id);
    await tx.sizeSystem.update({ where: { id }, data: { name } });
  });
}

export async function deleteSizeSystem(id: string): Promise<void> {
  await db.$transaction(async (tx) => {
    const [products, categories] = await Promise.all([
      tx.product.count({ where: { sizeSystemId: id } }),
      tx.category.count({ where: { sizeSystemId: id } }),
    ]);
    if (products + categories > 0) {
      throw new CatalogError(ATTRIBUTE_MESSAGES.systemInUse(products, categories));
    }
    await tx.sizeSystem.delete({ where: { id } }); // sizes cascade
  });
}

async function assertSizeLabelFree(tx: Tx, systemId: string, label: string, exceptId?: string) {
  const clash = await tx.size.count({
    where: { systemId, label: { equals: label, mode: "insensitive" }, id: { not: exceptId } },
  });
  if (clash > 0) throw new CatalogError(ATTRIBUTE_MESSAGES.sizeExists, "label");
}

export async function createSize(systemId: string, label: string): Promise<void> {
  await db.$transaction(async (tx) => {
    await assertSizeLabelFree(tx, systemId, label);
    const last = await tx.size.aggregate({ where: { systemId }, _max: { position: true } });
    await tx.size.create({
      data: { systemId, label, position: (last._max.position ?? -1) + 1 },
    });
  });
}

export async function renameSize(id: string, label: string): Promise<void> {
  await db.$transaction(async (tx) => {
    const { systemId } = await tx.size.findUniqueOrThrow({
      where: { id },
      select: { systemId: true },
    });
    await assertSizeLabelFree(tx, systemId, label, id);
    await tx.size.update({ where: { id }, data: { label } });
  });
}

export async function moveSize(id: string, direction: MoveDirection): Promise<void> {
  await db.$transaction(async (tx) => {
    const { systemId } = await tx.size.findUniqueOrThrow({
      where: { id },
      select: { systemId: true },
    });
    const sizes = await tx.size.findMany({
      where: { systemId },
      orderBy: [{ position: "asc" }, { id: "asc" }],
      select: { id: true },
    });
    const order = moveItem(
      sizes.map((s) => s.id),
      id,
      direction,
    );
    for (const [position, sizeId] of (order ?? []).entries()) {
      await tx.size.update({ where: { id: sizeId }, data: { position } });
    }
  });
}

/** Variants reference sizes with RESTRICT, so a race ends as an "in use" error too. */
export async function deleteSize(id: string): Promise<void> {
  await db.$transaction(async (tx) => {
    const variants = await tx.variant.count({ where: { sizeId: id } });
    if (variants > 0) throw new CatalogError(ATTRIBUTE_MESSAGES.sizeInUse(variants));
    await tx.size.delete({ where: { id } });
  });
}

/** Shop filters address colours by slug, so "Bež" and "Bez" may not coexist. */
async function assertColorFree(tx: Tx, name: string, exceptId?: string): Promise<void> {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('mavistar.colors'))`;
  const colors = await tx.color.findMany({
    where: { id: { not: exceptId } },
    select: { name: true },
  });
  const clash = colors.find((c) => colorSlug(c.name) === colorSlug(name));
  if (clash) throw new CatalogError(ATTRIBUTE_MESSAGES.colorExists(clash.name), "name");
}

export async function createColor(data: { name: string; hex: string }): Promise<void> {
  await db.$transaction(async (tx) => {
    await assertColorFree(tx, data.name);
    const last = await tx.color.aggregate({ _max: { position: true } });
    await tx.color.create({ data: { ...data, position: (last._max.position ?? -1) + 1 } });
  });
}

export async function updateColor(id: string, data: { name: string; hex: string }): Promise<void> {
  await db.$transaction(async (tx) => {
    await assertColorFree(tx, data.name, id);
    await tx.color.update({ where: { id }, data });
  });
}

export async function deleteColor(id: string): Promise<void> {
  await db.$transaction(async (tx) => {
    const products = await tx.product.count({
      where: {
        OR: [
          { colors: { some: { colorId: id } } },
          { variants: { some: { colorId: id } } },
          { images: { some: { colorId: id } } },
        ],
      },
    });
    if (products > 0) throw new CatalogError(ATTRIBUTE_MESSAGES.colorInUse(products));
    await tx.color.delete({ where: { id } });
  });
}

export async function listSizeSystems() {
  return db.sizeSystem.findMany({
    orderBy: [{ position: "asc" }, { name: "asc" }],
    select: {
      id: true,
      name: true,
      sizes: {
        orderBy: [{ position: "asc" }, { id: "asc" }],
        select: { id: true, label: true, _count: { select: { variants: true } } },
      },
      _count: { select: { products: true, categories: true } },
    },
  });
}
export type AdminSizeSystem = Awaited<ReturnType<typeof listSizeSystems>>[number];

export async function listColors() {
  return db.color.findMany({
    orderBy: [{ position: "asc" }, { name: "asc" }],
    select: { id: true, name: true, hex: true, _count: { select: { products: true } } },
  });
}
export type AdminColor = Awaited<ReturnType<typeof listColors>>[number];
