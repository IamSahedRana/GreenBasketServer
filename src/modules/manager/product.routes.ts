import { Router } from "express";
import { validate } from "../../middleware/validate.js";
import { requireAuth } from "../../middleware/require-auth.js";
import { requireRole } from "../../middleware/require-role.js";
import { requireStore } from "../../middleware/require-store.js";
import * as c from "./product.controller.js";
import { createProductSchema, listManagerProductsQuerySchema, updateProductSchema } from "./product.schema.js";

export const managerProductRouter = Router();

managerProductRouter.use(requireAuth, requireRole("manager"), requireStore);
managerProductRouter.get("/", validate({ query: listManagerProductsQuerySchema }), c.list);
managerProductRouter.post("/", validate({ body: createProductSchema }), c.create);
managerProductRouter.get("/:id", c.getOne);
managerProductRouter.patch("/:id", validate({ body: updateProductSchema }), c.update);
managerProductRouter.delete("/:id", c.remove);
