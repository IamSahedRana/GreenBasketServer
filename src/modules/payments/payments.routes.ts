import { Router } from "express";
import { requireAuth } from "../../middleware/require-auth.js";
import * as c from "./payments.controller.js";

export const paymentsRouter = Router();

paymentsRouter.get("/confirm", requireAuth, c.confirm);
paymentsRouter.post("/orders/:orderId/abandon", requireAuth, c.abandon);
