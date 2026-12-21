import type { Request, Response } from "express";
import { ok } from "../../lib/respond.js";
import { getManagerStats } from "./stats.service.js";

export async function getStats(req: Request, res: Response) {
  const data = await getManagerStats(String(req.store!._id));
  return ok(res, data);
}
