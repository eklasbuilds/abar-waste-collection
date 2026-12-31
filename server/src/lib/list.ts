import type { SortOrder } from "mongoose";

export const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
export const contains = (s: string) => ({ $regex: escapeRegex(s), $options: "i" });

/** _id breaks ties so rows never repeat or go missing between pages. */
export const sortBy = (field: string, order: "asc" | "desc"): Record<string, SortOrder> => {
  const dir = order === "asc" ? 1 : -1;
  return { [field]: dir, _id: dir };
};

export const pageOf = <T>(items: T[], total: number, page: number, limit: number) => ({
  items,
  total,
  page,
  limit,
  pages: Math.max(1, Math.ceil(total / limit)),
});
