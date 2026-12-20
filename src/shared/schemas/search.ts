/**
 * Shop search query (`/pretraga?q=`, search suggestions). Used by the search
 * box (input `maxLength`) and by the server before any query runs.
 */
import { LIMITS } from "@/shared/limits";
import { z } from "@/shared/validation/messages";

export const searchQuerySchema = z.string().trim().min(1).max(LIMITS.SEARCH_QUERY_MAX);

/** Min characters before suggestions are requested. */
export const SEARCH_SUGGEST_MIN_CHARS = 2;
/** Max suggestions shown under the search box. */
export const SEARCH_SUGGEST_LIMIT = 6;
