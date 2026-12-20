import { Router } from "express";
import { requireAuth } from "../../middleware/require-auth.js";
import { requireRole } from "../../middleware/require-role.js";
import { validate } from "../../middleware/validate.js";
import * as c from "./transaction.controller.js";
import { listTransactionsQuerySchema } from "./transaction.schema.js";

export const adminTransactionRouter = Router();

adminTransactionRouter.use(requireAuth, requireRole("admin"));
adminTransactionRouter.get("/", validate({ query: listTransactionsQuerySchema }), c.list);
