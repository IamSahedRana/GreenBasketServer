import mongoose, { Schema, model, type HydratedDocument, type InferSchemaType } from "mongoose";

const aiUsageSchema = new Schema(
  {
    key: { type: String, required: true, trim: true },
    day: { type: String, required: true, trim: true },
    count: { type: Number, required: true, default: 0, min: 0 },
  },
  { timestamps: true },
);

aiUsageSchema.index({ key: 1, day: 1 }, { unique: true });

export type AiUsage = InferSchemaType<typeof aiUsageSchema>;
export type AiUsageDoc = HydratedDocument<AiUsage>;

const aiUsageModel = model("AiUsage", aiUsageSchema);
export const AiUsageModel = (mongoose.models.AiUsage as typeof aiUsageModel) ?? aiUsageModel;
