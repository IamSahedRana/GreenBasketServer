import { Router } from "express";
import { requireAuth } from "../../middleware/require-auth.js";
import { requireRole } from "../../middleware/require-role.js";
import { requireStore } from "../../middleware/require-store.js";
import { getStats } from "./stats.controller.js";

export const managerStatsRouter = Router();

managerStatsRouter.use(requireAuth, requireRole("manager"), requireStore);
managerStatsRouter.get("/", getStats);
