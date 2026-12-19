import { Schema, model, models, type HydratedDocument, type InferSchemaType } from "mongoose";

const categorySchema = new Schema(
  {
    name: { type: String, required: true, unique: true, trim: true },
    slug: { type: String, required: true, unique: true, trim: true },
    image: { type: String, required: true, trim: true },
  },
  { timestamps: true },
);

export type Category = InferSchemaType<typeof categorySchema>;
export type CategoryDoc = HydratedDocument<Category>;

export const CategoryModel =
  models.Category ?? model("Category", categorySchema);
