import { Router } from "express";
import { requireAuth } from "../../middleware/require-auth.js";
import { requireRole } from "../../middleware/require-role.js";
import { validate } from "../../middleware/validate.js";
import * as c from "./cart.controller.js";
import { addCartItemSchema, cartProductIdParamSchema, updateCartItemSchema } from "./cart.schema.js";

export const cartRouter = Router();

cartRouter.use(requireAuth, requireRole("customer"));
cartRouter.get("/", c.getCart);
cartRouter.post("/items", validate({ body: addCartItemSchema }), c.addItem);
cartRouter.patch(
  "/items/:productId",
  validate({ params: cartProductIdParamSchema, body: updateCartItemSchema }),
  c.updateItem,
);
cartRouter.delete("/items/:productId", validate({ params: cartProductIdParamSchema }), c.removeItem);
cartRouter.delete("/", c.clear);
