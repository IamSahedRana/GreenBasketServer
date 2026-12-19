import { z } from "zod";
import { PRODUCT_UNITS } from "../../models/product.model.js";

const objectId = z.string().regex(/^[a-fA-F0-9]{24}$/, "Invalid id");
const dollar = z
  .number()
  .min(0.01, "Price must be at least $0.01")
  .max(10000, "Price must be at most $10000")
  .refine((v) => Math.round(v * 100) === v * 100, { message: "Use at most 2 decimal places" });

export const createProductSchema = z.object({
  name: z.string().trim().min(2, "Name is too short").max(120, "Name is too long"),
  description: z.string().trim().min(10, "Description is too short").max(1000, "Description is too long"),
  categoryId: objectId,
  image: z.string().trim().url("Image must be a valid URL"),
  unit: z.enum(PRODUCT_UNITS),
  price: dollar,
  discountPrice: dollar.optional().nullable(),
  stock: z.coerce.number().int().min(0, "Stock cannot be negative"),
});

export const updateProductSchema = createProductSchema.partial().refine(
  (value) => Object.keys(value).length > 0,
  { message: "Provide at least one field to update." },
);

export const listManagerProductsQuerySchema = z.object({
  q: z.string().trim().optional(),
  status: z.enum(["all", "available", "low", "out"]).default("all"),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});
