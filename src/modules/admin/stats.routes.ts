import { Router } from "express";
import { requireAuth } from "../../middleware/require-auth.js";
import { requireRole } from "../../middleware/require-role.js";
import * as c from "./stats.controller.js";

export const adminStatsRouter = Router();

adminStatsRouter.use(requireAuth, requireRole("admin"));
adminStatsRouter.get("/", c.getStats);
