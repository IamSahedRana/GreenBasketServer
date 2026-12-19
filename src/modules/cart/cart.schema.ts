import { z } from "zod";

export const addCartItemSchema = z.object({
  productId: z.string().min(1),
  quantity: z.coerce.number().int().min(1).max(999).default(1),
  replace: z.boolean().optional(),
});

export const updateCartItemSchema = z.object({
  quantity: z.coerce.number().int().min(1).max(999),
});

export const cartProductIdParamSchema = z.object({
  productId: z.string().min(1),
});
