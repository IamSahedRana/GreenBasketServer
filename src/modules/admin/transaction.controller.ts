import type { Request, Response } from "express";
import { ok } from "../../lib/respond.js";
import * as service from "./transaction.service.js";

export async function list(req: Request, res: Response) {
  const query = req.query as unknown as {
    page: number;
    limit: number;
    q?: string;
    status?: "pending" | "success" | "failed" | "cancelled" | "expired";
  };
  const { data, meta } = await service.listTransactions(query);
  return ok(res, data, meta);
}
