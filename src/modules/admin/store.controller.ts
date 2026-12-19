import type { Request, Response } from "express";
import { ok } from "../../lib/respond.js";
import * as service from "./store.service.js";

export async function list(req: Request, res: Response) {
  const query = req.query as unknown as { page: number; limit: number; q?: string };
  const { data, meta } = await service.listStores(query);
  return ok(res, data, meta);
}

export async function create(req: Request, res: Response) {
  const data = await service.createStore(req.body);
  return ok(res, data, undefined, "Store created.", 201);
}

export async function update(req: Request, res: Response) {
  const data = await service.updateStore(req.params.id as string, req.body);
  return ok(res, data, undefined, "Store updated.");
}

export async function remove(req: Request, res: Response) {
  const data = await service.deleteStore(req.params.id as string);
  return ok(res, data, undefined, "Store deleted.");
}
