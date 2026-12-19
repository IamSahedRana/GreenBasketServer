import { Router } from "express";
import { requireAuth } from "../../middleware/require-auth.js";
import { requireRole } from "../../middleware/require-role.js";
import { requireStore } from "../../middleware/require-store.js";
import { ok } from "../../lib/respond.js";

export const managerStoreRouter = Router();

managerStoreRouter.use(requireAuth, requireRole("manager"), requireStore);

managerStoreRouter.get("/", (req, res) => {
  const store = req.store!;
  return ok(res, {
    _id: store._id,
    name: store.name,
    slug: store.slug,
    description: store.description,
    address: store.address,
    logo: store.logo,
    isActive: store.isActive,
  });
});
