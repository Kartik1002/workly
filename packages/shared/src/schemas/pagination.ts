// Pages: the query parameters and the answer that every list shares.

import { z } from "zod";

/** Query parameters of every list that is split into pages. */
export const pageQueryFields = {
  // The upper limit keeps the calculated offset inside what the database accepts.
  page: z.coerce.number().int().min(1).max(100_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
};

/** Longest list that can be downloaded as a file. */
export const EXPORT_MAX_ROWS = 5000;

export function pageOf<Item extends z.ZodType>(item: Item) {
  return z.object({ items: z.array(item), total: z.number(), page: z.number(), pageSize: z.number() });
}
