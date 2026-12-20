import { z } from "zod";

export const listTransactionsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
  q: z.string().trim().optional(),
  status: z.enum(["pending", "success", "failed", "cancelled", "expired"]).optional(),
});
