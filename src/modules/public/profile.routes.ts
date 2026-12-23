import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../../middleware/require-auth.js";
import { validate } from "../../middleware/validate.js";
import { ok } from "../../lib/respond.js";
import { AppError } from "../../lib/errors.js";
import { UserModel } from "../../models/user.model.js";

export const profileRouter = Router();

const updateSchema = z.object({
  name: z.string().trim().min(2).max(60).optional(),
  image: z.string().trim().url().nullable().optional(),
  phone: z.string().trim().regex(/^\+?[0-9][0-9\s-]{6,17}$/, "Enter a valid phone number.").nullable().optional(),
  address: z.string().trim().max(250).nullable().optional(),
  role: z.enum(["customer", "manager"]).optional(),
}).refine((v) => Object.keys(v).length > 0, { message: "Provide at least one field to update." });

profileRouter.get("/me", requireAuth, async (req, res) => {
  const user = await UserModel.findById(req.user!.id).lean();
  if (!user) throw new AppError(404, "User not found.");
  return ok(res, {
    name: user.name ?? "",
    email: user.email ?? "",
    image: user.image ?? null,
    phone: (user as { phone?: string | null }).phone ?? null,
    address: (user as { address?: string | null }).address ?? null,
    role: (user as { role?: string }).role ?? "customer",
  });
});

profileRouter.patch("/", requireAuth, validate({ body: updateSchema }), async (req, res) => {
  const body = req.body as { name?: string; image?: string | null; phone?: string | null; address?: string | null; role?: "customer" | "manager" };
  const user = await UserModel.findById(req.user!.id);
  if (!user) throw new AppError(404, "User not found.");
  const currentRole = (user as unknown as { role?: string }).role;
  if (body.role !== undefined && currentRole !== "admin") {
    (user as unknown as { role?: string }).role = body.role;
  }
  if (body.name !== undefined) user.name = body.name;
  if (body.image !== undefined) (user as unknown as { image?: string | null }).image = body.image;
  if (body.phone !== undefined) (user as unknown as { phone?: string | null }).phone = body.phone;
  if (body.address !== undefined) (user as unknown as { address?: string | null }).address = body.address;
  await user.save();
  return ok(res, {
    name: user.name ?? "",
    email: (user as unknown as { email?: string }).email ?? "",
    image: (user as unknown as { image?: string | null }).image ?? null,
    phone: (user as unknown as { phone?: string | null }).phone ?? null,
    address: (user as unknown as { address?: string | null }).address ?? null,
    role: (user as unknown as { role?: string }).role ?? "customer",
  }, undefined, "Profile updated.");
});
