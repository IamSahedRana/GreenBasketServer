import type { Request, Response } from "express";
import { ok } from "../../lib/respond.js";
import * as service from "./stats.service.js";

export async function getStats(_req: Request, res: Response) {
  const data = await service.getAdminStats();
  return ok(res, data);
}
