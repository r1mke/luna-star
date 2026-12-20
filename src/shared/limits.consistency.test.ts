/**
 * Guards rule #2 of CLAUDE.md: database column lengths must equal the shared
 * limits used by zod schemas. Add an entry to COLUMN_LIMITS for every
 * `@db.VarChar(n)` column that has a matching limit.
 */
import { readFileSync } from "node:fs";
import path from "node:path";

import { getDMMF } from "@prisma/get-dmmf";
import { beforeAll, describe, expect, it } from "vitest";

import { LIMITS, type LimitKey } from "./limits";

/** `Model.field` → key in LIMITS. */
const COLUMN_LIMITS: Record<string, LimitKey> = {
  "Setting.key": "SETTING_KEY_MAX",
  "Setting.value": "SETTING_VALUE_MAX",
};

type DmmfField = { name: string; nativeType?: readonly [string, readonly string[]] | null };
type DmmfModel = { name: string; fields: readonly DmmfField[] };

let models: readonly DmmfModel[];

beforeAll(async () => {
  const schemaPath = path.join(process.cwd(), "prisma", "schema.prisma");
  const dmmf = await getDMMF({ datamodel: readFileSync(schemaPath, "utf8") });
  if (!("datamodel" in dmmf)) throw new Error("Could not parse prisma/schema.prisma");
  models = dmmf.datamodel.models as readonly DmmfModel[];
});

/** Returns the VarChar length of `Model.field`, or throws with a helpful message. */
function varcharLength(column: string): number {
  const [modelName, fieldName] = column.split(".");
  const model = models.find((m) => m.name === modelName);
  if (!model) throw new Error(`Model "${modelName}" not found in prisma/schema.prisma`);
  const field = model.fields.find((f) => f.name === fieldName);
  if (!field) throw new Error(`Field "${column}" not found in prisma/schema.prisma`);
  const [type, args] = field.nativeType ?? [];
  if (type !== "VarChar" || !args?.[0]) {
    throw new Error(`"${column}" must be declared with @db.VarChar(n)`);
  }
  return Number(args[0]);
}

describe("limits.ts ↔ prisma/schema.prisma", () => {
  it.each(Object.entries(COLUMN_LIMITS))("%s matches LIMITS.%s", (column, limitKey) => {
    expect(varcharLength(column)).toBe(LIMITS[limitKey]);
  });
});
