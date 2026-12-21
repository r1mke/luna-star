/**
 * Single source of truth for input limits shared by the database, the server
 * and the frontend (forms).
 *
 * - zod schemas in `src/shared/schemas/` use these values.
 * - Prisma `@db.VarChar(n)` / `@db.Char(n)` columns must use the same numbers;
 *   `limits.consistency.test.ts` fails when they drift apart (and when a new
 *   VarChar column is not mapped to a limit).
 * - Numeric bounds are enforced in the database by CHECK constraints written
 *   by hand in the migrations; `src/server/constraints.integration.test.ts`
 *   probes them at the exact boundaries.
 *
 * Change a limit here, then update the Prisma column / CHECK constraint and
 * create a migration.
 */
export const LIMITS = {
  // --- string lengths (characters) ---------------------------------------
  SETTING_KEY_MAX: 64,
  SETTING_VALUE_MAX: 2000,
  PERSON_NAME_MAX: 80,
  EMAIL_MAX: 254,
  PHONE_MAX: 20,
  ADDRESS_MAX: 160,
  NOTE_MAX: 500,
  /** Admin-only notes (order / exchange internal notes). */
  INTERNAL_NOTE_MAX: 2000,

  PRODUCT_NAME_MAX: 120,
  SLUG_MAX: 140,
  SKU_MAX: 40,
  DESCRIPTION_MAX: 5000,
  SEO_TITLE_MAX: 70,
  SEO_DESCRIPTION_MAX: 160,
  CARE_INSTRUCTIONS_MAX: 1000,
  COMPOSITION_MAX: 200,
  CATEGORY_NAME_MAX: 60,
  COLOR_NAME_MAX: 40,
  /** `#RRGGBB` – fixed length (`@db.Char`). */
  COLOR_HEX_LENGTH: 7,
  SIZE_SYSTEM_NAME_MAX: 60,
  SIZE_LABEL_MAX: 20,
  IMAGE_ALT_MAX: 160,
  URL_MAX: 500,

  CITY_NAME_MAX: 60,
  POSTAL_CODE_MAX: 10,
  ORDER_NUMBER_MAX: 16,
  COURIER_NAME_MAX: 60,
  TRACKING_NUMBER_MAX: 60,

  DISCOUNT_LABEL_MAX: 60,
  BUNDLE_NAME_MAX: 80,
  HOMEPAGE_TITLE_MAX: 120,
  BANNED_WORD_MAX: 40,

  EMAIL_TEMPLATE_KEY_MAX: 64,
  EMAIL_TEMPLATE_NAME_MAX: 80,
  EMAIL_SUBJECT_MAX: 150,
  EMAIL_BODY_MAX: 10000,
  EMAIL_STATUS_MAX: 16,
  EMAIL_PROVIDER_ID_MAX: 100,
  EMAIL_ERROR_MAX: 1000,
  PASSWORD_HASH_MAX: 255,
  /** Shop search box / `?q=` (not stored, no DB column). */
  SEARCH_QUERY_MAX: 100,
  /** Plain-text password (before hashing). No composition rules. */
  PASSWORD_MIN: 10,
  PASSWORD_MAX: 128,
  /** SHA-256 hex digest of an auth token (`@db.Char`). */
  TOKEN_HASH_LENGTH: 64,

  // --- numeric bounds (money in feninga: 1 KM = 100) ----------------------
  /** Smallest price of anything sold (0,01 KM). */
  PRICE_MIN: 1,
  /** 100.000,00 KM */
  PRICE_MAX: 10_000_000,
  STOCK_MAX: 100_000,
  /** Max pieces of one variant on one order line / exchange line. */
  QUANTITY_MAX: 20,
  /** Max distinct variants in one cart / order. */
  CART_LINES_MAX: 50,
  DISCOUNT_PERCENT_MIN: 1,
  DISCOUNT_PERCENT_MAX: 90,

  // --- customer account (enforced by the server, no DB constraint) ---------
  /** Saved delivery addresses per customer. */
  ADDRESSES_MAX: 10,
  WISHLIST_MAX: 200,

  // --- admin settings and reports (values in Setting rows, no own column) --
  /** Highest shipping fee staff can set (100,00 KM); catches typing mistakes. */
  SHIPPING_FEE_MAX: 10_000,
  STOCK_LOW_THRESHOLD_MAX: 1_000,
  EXCHANGE_WINDOW_DAYS_MIN: 1,
  EXCHANGE_WINDOW_DAYS_MAX: 365,
  SHOP_HOURS_MAX: 160,
  /** Admin search box (`?q=`). */
  ADMIN_SEARCH_MAX: 100,
  /** Longest report period (about 3 years). */
  REPORT_DAYS_MAX: 1_100,

  // --- admin catalog (application rules, no DB column) ---------------------
  /** Images per product colour. */
  PRODUCT_IMAGES_PER_COLOR_MAX: 10,
  /** One upload; below Vercel's 4.5 MB request body limit (the form downsizes bigger photos). */
  UPLOAD_MAX_BYTES: 4 * 1024 * 1024,
  /** Longest side of an uploaded image, in pixels. */
  UPLOAD_MAX_SIDE: 8000,
  BUNDLE_ITEMS_MAX: 6,
} as const;

export type LimitKey = keyof typeof LIMITS;
