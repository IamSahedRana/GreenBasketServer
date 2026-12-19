import type { Request, Response } from "express";
import { ok } from "../../lib/respond.js";
import * as service from "./manager.service.js";

export async function list(req: Request, res: Response) {
  const query = req.query as unknown as { page: number; limit: number; q?: string; unassigned?: boolean };
  const { data, meta } = await service.listManagers(query);
  return ok(res, data, meta);
}

export async function updateStatus(req: Request, res: Response) {
  const data = await service.updateManagerStatus(req.params.id as string, req.body.isActive);
  return ok(res, data, undefined, "Manager status updated.");
}
