import { z } from "zod";

export const listProductsQuerySchema = z.object({
  q: z.string().trim().optional(),
  category: z.string().trim().optional(),
  store: z.string().trim().optional(),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  inStock: z.enum(["true", "false"]).optional().transform((v) => v === "true"),
  discount: z.enum(["true", "false"]).optional().transform((v) => v === "true"),
  sort: z.enum(["newest", "price_asc", "price_desc", "discount"]).default("newest"),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(48).default(12),
});
