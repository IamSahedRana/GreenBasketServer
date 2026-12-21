import { Router } from "express";
import { requireAuth } from "../../middleware/require-auth.js";
import { requireRole } from "../../middleware/require-role.js";
import { getStats } from "./stats.controller.js";

export const customerRouter = Router();

customerRouter.use(requireAuth, requireRole("customer"));
customerRouter.get("/stats", getStats);
