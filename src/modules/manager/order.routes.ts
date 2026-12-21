import { Router } from "express";
import { requireAuth } from "../../middleware/require-auth.js";
import { requireRole } from "../../middleware/require-role.js";
import { requireStore } from "../../middleware/require-store.js";
import { validate } from "../../middleware/validate.js";
import * as c from "./order.controller.js";
import { listManagerOrdersQuerySchema, updateOrderStatusSchema } from "./order.schema.js";

export const managerOrderRouter = Router();

managerOrderRouter.use(requireAuth, requireRole("manager"), requireStore);
managerOrderRouter.get("/", validate({ query: listManagerOrdersQuerySchema }), c.list);
managerOrderRouter.get("/:id", c.getOne);
managerOrderRouter.patch("/:id/status", validate({ body: updateOrderStatusSchema }), c.updateStatus);
