import { z } from "zod";

const objectId = z.string().regex(/^[a-fA-F0-9]{24}$/, "Invalid id");

export const createStoreSchema = z.object({
  name: z.string().trim().min(2, "Name is required"),
  description: z.string().trim().min(10, "Description is required"),
  address: z.string().trim().min(5, "Address is required"),
  logo: z.string().trim().url("Logo must be a valid URL"),
  managerId: objectId.optional().nullable(),
});

export const updateStoreSchema = createStoreSchema
  .extend({ isActive: z.boolean().optional() })
  .partial()
  .refine((value) => Object.keys(value).length > 0, {
    message: "Provide at least one field to update.",
  });

export const listStoresQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
  q: z.string().trim().optional(),
});
