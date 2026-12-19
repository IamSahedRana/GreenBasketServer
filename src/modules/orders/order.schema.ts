import { z } from "zod";

const phoneRegex = /^\+?[0-9][0-9\s-]{6,17}$/;

export const createOrderSchema = z.object({
  name: z.string().trim().min(2).max(60),
  phone: z.string().trim().regex(phoneRegex, "Enter a valid phone number."),
  address: z.string().trim().min(10).max(250),
  paymentMethod: z.enum(["cod", "stripe"]),
});

export const listOrdersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
  status: z
    .enum(["pending", "confirmed", "processing", "ready", "out_for_delivery", "delivered", "cancelled"])
    .optional(),
});
