import type { Request, Response } from "express";
import { ok } from "../../lib/respond.js";
import * as service from "./order.service.js";

function userId(req: Request) {
  return req.user!.id;
}

export async function create(req: Request, res: Response) {
  const data = await service.createOrder(userId(req), req.body);
  return ok(res, data, undefined, "Order placed.", 201);
}

export async function listMine(req: Request, res: Response) {
  const query = req.query as unknown as { page: number; limit: number; status?: string };
  const { data, meta } = await service.listMyOrders(userId(req), query);
  return ok(res, data, meta);
}

export async function getOne(req: Request, res: Response) {
  const data = await service.getMyOrder(userId(req), req.params.id as string);
  return ok(res, data);
}

export async function cancel(req: Request, res: Response) {
  const data = await service.cancelMyOrder(userId(req), req.params.id as string);
  return ok(res, data, undefined, "Order cancelled.");
}
