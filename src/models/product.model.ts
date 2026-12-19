import mongoose, {
  Schema,
  model,
  type HydratedDocument,
  type InferSchemaType,
} from "mongoose";
import { toCents } from "../lib/money.js";

export const PRODUCT_UNITS = ["kg", "g", "litre", "ml", "pc", "dozen", "pack"] as const;
export type ProductUnit = (typeof PRODUCT_UNITS)[number];

const productSchema = new Schema(
  {
    storeId: { type: Schema.Types.ObjectId, ref: "Store", required: true },
    categoryId: { type: Schema.Types.ObjectId, ref: "Category", required: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    image: { type: String, required: true, trim: true },
    unit: { type: String, enum: PRODUCT_UNITS, required: true },
    price: { type: Number, required: true, min: 0.01 },
    discountPrice: { type: Number, min: 0.01, default: null },
    effectivePrice: { type: Number, required: true, min: 0.01 },
    stock: { type: Number, required: true, min: 0 },
    isDeleted: { type: Boolean, default: false },
  },
  { timestamps: true },
);

productSchema.index({ storeId: 1, categoryId: 1, effectivePrice: 1, createdAt: 1, isDeleted: 1 });

productSchema.pre("validate", function () {
  if (this.discountPrice != null && toCents(this.discountPrice) >= toCents(this.price)) {
    throw new Error("Discount price must be lower than price.");
  }
  this.effectivePrice = this.discountPrice ?? this.price;
});

export type Product = InferSchemaType<typeof productSchema>;
export type ProductDoc = HydratedDocument<Product>;

const productModel = model("Product", productSchema);
export const ProductModel = (mongoose.models.Product as typeof productModel) ?? productModel;
