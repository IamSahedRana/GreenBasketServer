import { Router } from "express";
import { validate } from "../../middleware/validate.js";
import { requireAuth } from "../../middleware/require-auth.js";
import { requireRole } from "../../middleware/require-role.js";
import * as c from "./category.controller.js";
import { createCategorySchema, updateCategorySchema } from "./category.schema.js";

export const adminCategoryRouter = Router();

adminCategoryRouter.use(requireAuth, requireRole("admin"));
adminCategoryRouter.get("/", c.list);
adminCategoryRouter.post("/", validate({ body: createCategorySchema }), c.create);
adminCategoryRouter.patch("/:id", validate({ body: updateCategorySchema }), c.update);
adminCategoryRouter.delete("/:id", c.remove);
