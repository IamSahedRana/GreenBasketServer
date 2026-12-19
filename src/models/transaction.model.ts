import mongoose, { Schema, model, type HydratedDocument, type InferSchemaType } from "mongoose";

const transactionSchema = new Schema(
  {
    tranId: { type: String, required: true, unique: true },
    orderId: { type: Schema.Types.ObjectId, ref: "Order", required: true },
    orderNumber: { type: String, required: true },
    customerId: { type: Schema.Types.ObjectId, ref: "user", required: true },
    customerName: { type: String, required: true },
    customerEmail: { type: String, required: true },
    storeId: { type: Schema.Types.ObjectId, ref: "Store", required: true },
    amount: { type: Number, required: true },
    currency: { type: String, default: "usd" },
    method: { type: String, enum: ["cod", "stripe"], required: true },
    status: {
      type: String,
      enum: ["pending", "success", "failed", "cancelled", "expired"],
      required: true,
    },
    paymentIntentId: { type: String },
    gatewayResponse: { type: Schema.Types.Mixed },
    paidAt: { type: Date },
  },
  { timestamps: true },
);

export type Transaction = InferSchemaType<typeof transactionSchema>;
export type TransactionDoc = HydratedDocument<Transaction>;

const transactionModel = model("Transaction", transactionSchema);
export const TransactionModel =
  (mongoose.models.Transaction as typeof transactionModel) ?? transactionModel;
