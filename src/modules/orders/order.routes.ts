import { Router } from "express";
import { requireAuth } from "../../middleware/require-auth.js";
import { requireRole } from "../../middleware/require-role.js";
import { validate } from "../../middleware/validate.js";
import * as c from "./order.controller.js";
import { createOrderSchema, listOrdersQuerySchema } from "./order.schema.js";

export const orderRouter = Router();

orderRouter.use(requireAuth, requireRole("customer"));
orderRouter.post("/", validate({ body: createOrderSchema }), c.create);
orderRouter.get("/me", validate({ query: listOrdersQuerySchema }), c.listMine);
orderRouter.get("/:id", c.getOne);
orderRouter.patch("/:id/cancel", c.cancel);
