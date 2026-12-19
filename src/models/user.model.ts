import { Schema, model, models } from "mongoose";

const userSchema = new Schema(
  {
    name: { type: String },
    email: { type: String },
    image: { type: String, default: null },
    role: { type: String, enum: ["customer", "manager", "admin"], default: "customer" },
    isActive: { type: Boolean, default: true },
    phone: { type: String, default: null },
    address: { type: String, default: null },
  },
  { collection: "user", timestamps: true },
);

export const UserModel = models.User ?? model("User", userSchema);
