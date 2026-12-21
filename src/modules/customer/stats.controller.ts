import type { Request, Response } from "express";
import { ok } from "../../lib/respond.js";
import { getCustomerStats } from "./stats.service.js";

export async function getStats(req: Request, res: Response) {
  const data = await getCustomerStats(req.user!.id);
  return ok(res, data);
}
