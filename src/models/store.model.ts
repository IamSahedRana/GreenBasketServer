import mongoose, { Schema, model, type HydratedDocument, type InferSchemaType } from "mongoose";

const storeSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, trim: true },
    description: { type: String, required: true, trim: true },
    address: { type: String, required: true, trim: true },
    logo: { type: String, required: true, trim: true },
    managerId: {
      type: Schema.Types.ObjectId,
      ref: "user",
      unique: true,
      sparse: true,
      default: null,
    },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

export type Store = InferSchemaType<typeof storeSchema>;
export type StoreDoc = HydratedDocument<Store>;

const storeModel = model("Store", storeSchema);
export const StoreModel = (mongoose.models.Store as typeof storeModel) ?? storeModel;
