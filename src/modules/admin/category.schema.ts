import { z } from "zod";

export const createCategorySchema = z.object({
  name: z.string().trim().min(2, "Name is required"),
  image: z.string().trim().url("Image must be a valid URL"),
});

export const updateCategorySchema = createCategorySchema.partial().refine(
  (value) => Object.keys(value).length > 0,
  { message: "Provide at least one field to update." },
);
