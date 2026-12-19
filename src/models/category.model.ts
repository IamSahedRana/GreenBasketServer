import mongoose, { Schema, model, type HydratedDocument, type InferSchemaType } from "mongoose";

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

const categoryModel = model("Category", categorySchema);
export const CategoryModel = (mongoose.models.Category as typeof categoryModel) ?? categoryModel;
