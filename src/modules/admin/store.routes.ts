import { Router } from "express";
import { validate } from "../../middleware/validate.js";
import { requireAuth } from "../../middleware/require-auth.js";
import { requireRole } from "../../middleware/require-role.js";
import * as c from "./store.controller.js";
import { createStoreSchema, listStoresQuerySchema, updateStoreSchema } from "./store.schema.js";

export const adminStoreRouter = Router();

adminStoreRouter.use(requireAuth, requireRole("admin"));
adminStoreRouter.get("/", validate({ query: listStoresQuerySchema }), c.list);
adminStoreRouter.post("/", validate({ body: createStoreSchema }), c.create);
adminStoreRouter.patch("/:id", validate({ body: updateStoreSchema }), c.update);
adminStoreRouter.delete("/:id", c.remove);
