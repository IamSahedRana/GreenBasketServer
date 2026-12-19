import mongoose, { Schema, model } from "mongoose";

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

const userModel = model("User", userSchema);
export const UserModel = (mongoose.models.User as typeof userModel) ?? userModel;
