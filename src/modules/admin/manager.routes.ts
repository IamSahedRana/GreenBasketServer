import { Router } from "express";
import { validate } from "../../middleware/validate.js";
import { requireAuth } from "../../middleware/require-auth.js";
import { requireRole } from "../../middleware/require-role.js";
import * as c from "./manager.controller.js";
import { listManagersQuerySchema, updateManagerStatusSchema } from "./manager.schema.js";

export const adminManagerRouter = Router();

adminManagerRouter.use(requireAuth, requireRole("admin"));
adminManagerRouter.get("/", validate({ query: listManagersQuerySchema }), c.list);
adminManagerRouter.patch("/:id/status", validate({ body: updateManagerStatusSchema }), c.updateStatus);
