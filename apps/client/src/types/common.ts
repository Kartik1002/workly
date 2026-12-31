// Types that several screens share.

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export type SortDirection = "asc" | "desc";

/** Calendar date without a time zone, formatted YYYY-MM-DD. */
export type DateString = string;

/** Moment in time, formatted as ISO 8601. */
export type Timestamp = string;
