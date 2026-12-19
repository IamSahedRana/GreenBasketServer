import type { Request, Response } from "express";
import { ok } from "../../lib/respond.js";
import * as service from "./product.service.js";

function storeId(req: Request) {
  return String(req.store!._id);
}

export async function create(req: Request, res: Response) {
  const data = await service.createProduct(storeId(req), req.body);
  return ok(res, data, undefined, "Product created.", 201);
}

export async function list(req: Request, res: Response) {
  const query = req.query as unknown as { q?: string; status: "all" | "available" | "low" | "out"; page: number; limit: number };
  const { data, meta } = await service.listProducts(storeId(req), query);
  return ok(res, data, meta);
}

export async function getOne(req: Request, res: Response) {
  const data = await service.getProduct(req.params.id as string, storeId(req));
  return ok(res, data);
}

export async function update(req: Request, res: Response) {
  const data = await service.updateProduct(req.params.id as string, storeId(req), req.body);
  return ok(res, data, undefined, "Product updated.");
}

export async function remove(req: Request, res: Response) {
  const data = await service.deleteProduct(req.params.id as string, storeId(req));
  return ok(res, data, undefined, "Product deleted.");
}
