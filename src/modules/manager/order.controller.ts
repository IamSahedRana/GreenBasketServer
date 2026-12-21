import type { Request, Response } from "express";
import { ok } from "../../lib/respond.js";
import * as service from "./order.service.js";

function storeId(req: Request) {
  return String(req.store!._id);
}

export async function list(req: Request, res: Response) {
  const query = req.query as unknown as { page: number; limit: number; status?: "pending" | "confirmed" | "processing" | "ready" | "out_for_delivery" | "delivered" | "cancelled"; q?: string };
  const { data, meta } = await service.listManagerOrders(storeId(req), query);
  return ok(res, data, meta);
}

export async function getOne(req: Request, res: Response) {
  const data = await service.getManagerOrder(storeId(req), req.params.id as string);
  return ok(res, data);
}

export async function updateStatus(req: Request, res: Response) {
  const data = await service.updateOrderStatus(storeId(req), req.params.id as string, req.body);
  return ok(res, data, undefined, "Order status updated.");
}
