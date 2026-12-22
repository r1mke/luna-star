/**
 * Guards rule #2 of CLAUDE.md: database column lengths must equal the shared
 * limits used by zod schemas.
 *
 * - Every `@db.VarChar(n)` / `@db.Char(n)` column MUST be listed in
 *   COLUMN_LIMITS (the test fails for unmapped columns, so a new column cannot
 *   be forgotten).
 * - Every other String column must be an id or a foreign key (generated
 *   values, never user input); free-text TEXT columns are not allowed.
 *
 * Numeric bounds (CHECK constraints) are verified against the real database in
 * `src/server/constraints.integration.test.ts`.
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

  "SizeSystem.name": "SIZE_SYSTEM_NAME_MAX",
  "Size.label": "SIZE_LABEL_MAX",

  "Category.name": "CATEGORY_NAME_MAX",
  "Category.slug": "SLUG_MAX",
  "Category.description": "DESCRIPTION_MAX",
  "Category.seoTitle": "SEO_TITLE_MAX",
  "Category.seoDescription": "SEO_DESCRIPTION_MAX",
  "Category.imageUrl": "URL_MAX",

  "Color.name": "COLOR_NAME_MAX",
  "Color.hex": "COLOR_HEX_LENGTH",

  "Product.name": "PRODUCT_NAME_MAX",
  "Product.slug": "SLUG_MAX",
  "Product.description": "DESCRIPTION_MAX",
  "Product.seoTitle": "SEO_TITLE_MAX",
  "Product.seoDescription": "SEO_DESCRIPTION_MAX",
  "Product.composition": "COMPOSITION_MAX",
  "Product.careInstructions": "CARE_INSTRUCTIONS_MAX",
  "ProductImage.url": "URL_MAX",
  "ProductImage.alt": "IMAGE_ALT_MAX",
  "Variant.sku": "SKU_MAX",

  "Discount.label": "DISCOUNT_LABEL_MAX",
  "Bundle.name": "BUNDLE_NAME_MAX",
  "Bundle.slug": "SLUG_MAX",
  "Bundle.description": "DESCRIPTION_MAX",
  "Bundle.imageUrl": "URL_MAX",

  "SlugRedirect.slug": "SLUG_MAX",

  "City.name": "CITY_NAME_MAX",
  "City.postalCode": "POSTAL_CODE_MAX",

  "User.email": "EMAIL_MAX",
  "User.name": "PERSON_NAME_MAX",
  "User.phone": "PHONE_MAX",
  "User.passwordHash": "PASSWORD_HASH_MAX",
  "User.flaggedReason": "NOTE_MAX",
  "AuthToken.tokenHash": "TOKEN_HASH_LENGTH",
  "Address.fullName": "PERSON_NAME_MAX",
  "Address.phone": "PHONE_MAX",
  "Address.street": "ADDRESS_MAX",
  "Address.note": "NOTE_MAX",

  "Order.number": "ORDER_NUMBER_MAX",
  "Order.fullName": "PERSON_NAME_MAX",
  "Order.email": "EMAIL_MAX",
  "Order.phone": "PHONE_MAX",
  "Order.street": "ADDRESS_MAX",
  "Order.cityName": "CITY_NAME_MAX",
  "Order.postalCode": "POSTAL_CODE_MAX",
  "Order.customerNote": "NOTE_MAX",
  "Order.internalNote": "INTERNAL_NOTE_MAX",
  "Order.courierName": "COURIER_NAME_MAX",
  "Order.trackingNumber": "TRACKING_NUMBER_MAX",
  "Order.cancelledReason": "NOTE_MAX",
  "OrderItem.productName": "PRODUCT_NAME_MAX",
  "OrderItem.colorName": "COLOR_NAME_MAX",
  "OrderItem.sizeLabel": "SIZE_LABEL_MAX",
  "OrderItem.sku": "SKU_MAX",
  "OrderItem.discountLabel": "DISCOUNT_LABEL_MAX",
  "OrderStatusEvent.note": "NOTE_MAX",

  "ExchangeRequest.customerNote": "NOTE_MAX",
  "ExchangeRequest.photoUrl": "URL_MAX",
  "ExchangeRequest.decisionMessage": "NOTE_MAX",
  "ExchangeRequest.internalNote": "INTERNAL_NOTE_MAX",
  "ExchangeRequest.newTrackingNumber": "TRACKING_NUMBER_MAX",
  "ExchangeStatusEvent.note": "NOTE_MAX",

  "StockMovement.note": "NOTE_MAX",

  "HomepageSection.title": "HOMEPAGE_TITLE_MAX",
  "EmailTemplate.key": "EMAIL_TEMPLATE_KEY_MAX",
  "EmailTemplate.name": "EMAIL_TEMPLATE_NAME_MAX",
  "EmailTemplate.subject": "EMAIL_SUBJECT_MAX",
  "EmailTemplate.body": "EMAIL_BODY_MAX",
  "EmailLog.to": "EMAIL_MAX",
  "EmailLog.templateKey": "EMAIL_TEMPLATE_KEY_MAX",
  "EmailLog.subject": "EMAIL_SUBJECT_MAX",
  "EmailLog.status": "EMAIL_STATUS_MAX",
  "EmailLog.providerId": "EMAIL_PROVIDER_ID_MAX",
  "EmailLog.error": "EMAIL_ERROR_MAX",
  "BannedWord.word": "BANNED_WORD_MAX",
};

type DmmfField = {
  name: string;
  kind: string;
  type: string;
  isId: boolean;
  nativeType?: readonly [string, readonly string[]] | null;
  relationFromFields?: readonly string[] | null;
};
type DmmfModel = { name: string; fields: readonly DmmfField[] };

const SIZED_TYPES = new Set(["VarChar", "Char"]);

let models: readonly DmmfModel[];

beforeAll(async () => {
  const schemaPath = path.join(process.cwd(), "prisma", "schema.prisma");
  const dmmf = await getDMMF({ datamodel: readFileSync(schemaPath, "utf8") });
  if (!("datamodel" in dmmf)) throw new Error("Could not parse prisma/schema.prisma");
  models = dmmf.datamodel.models as readonly DmmfModel[];
});

/** Returns the VarChar/Char length of `Model.field`, or throws with a helpful message. */
function columnLength(column: string): number {
  const [modelName, fieldName] = column.split(".");
  const model = models.find((m) => m.name === modelName);
  if (!model) throw new Error(`Model "${modelName}" not found in prisma/schema.prisma`);
  const field = model.fields.find((f) => f.name === fieldName);
  if (!field) throw new Error(`Field "${column}" not found in prisma/schema.prisma`);
  const [type, args] = field.nativeType ?? [];
  if (!type || !SIZED_TYPES.has(type) || !args?.[0]) {
    throw new Error(`"${column}" must be declared with @db.VarChar(n) or @db.Char(n)`);
  }
  return Number(args[0]);
}

describe("limits.ts ↔ prisma/schema.prisma", () => {
  it.each(Object.entries(COLUMN_LIMITS))("%s matches LIMITS.%s", (column, limitKey) => {
    expect(columnLength(column)).toBe(LIMITS[limitKey]);
  });

  it("maps every VarChar/Char column to a limit", () => {
    const unmapped = models.flatMap((model) =>
      model.fields
        .filter((f) => f.nativeType && SIZED_TYPES.has(f.nativeType[0]))
        .map((f) => `${model.name}.${f.name}`)
        .filter((column) => !(column in COLUMN_LIMITS)),
    );
    expect(unmapped, "add these columns to COLUMN_LIMITS").toEqual([]);
  });

  it("has no unbounded String columns except ids and foreign keys", () => {
    const unbounded = models.flatMap((model) => {
      const foreignKeys = new Set(model.fields.flatMap((f) => f.relationFromFields ?? []));
      return model.fields
        .filter((f) => f.kind === "scalar" && f.type === "String" && !f.nativeType)
        .filter((f) => !f.isId && !foreignKeys.has(f.name))
        .map((f) => `${model.name}.${f.name}`);
    });
    expect(unbounded, "declare these with @db.VarChar(LIMIT)").toEqual([]);
  });
});
