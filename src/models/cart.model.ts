import mongoose, { Schema, model, type HydratedDocument, type InferSchemaType } from "mongoose";

const cartItemSchema = new Schema(
  {
    productId: { type: Schema.Types.ObjectId, ref: "Product", required: true },
    quantity: { type: Number, required: true, min: 1 },
  },
  { _id: false },
);

const cartSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "user", required: true, unique: true },
    storeId: { type: Schema.Types.ObjectId, ref: "Store", required: true },
    items: { type: [cartItemSchema], default: [] },
  },
  { timestamps: true },
);

export type Cart = InferSchemaType<typeof cartSchema>;
export type CartDoc = HydratedDocument<Cart>;

const cartModel = model("Cart", cartSchema);
export const CartModel = (mongoose.models.Cart as typeof cartModel) ?? cartModel;
