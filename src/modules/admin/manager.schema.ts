import { z } from "zod";

export const listManagersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
  q: z.string().trim().optional(),
  unassigned: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => v === "true"),
});

export const updateManagerStatusSchema = z.object({
  isActive: z.boolean(),
});
