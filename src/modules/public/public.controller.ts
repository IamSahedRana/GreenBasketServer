import type { Request, Response } from "express";
import { ok } from "../../lib/respond.js";
import * as service from "./public.service.js";

export async function listCategories(_req: Request, res: Response) {
  return ok(res, await service.listCategories());
}

export async function listStores(_req: Request, res: Response) {
  return ok(res, await service.listStores());
}

export async function listProducts(req: Request, res: Response) {
  const query = req.query as never;
  const { data, meta } = await service.listProducts(query);
  return ok(res, data, meta);
}

export async function getProduct(req: Request, res: Response) {
  const data = await service.getProductById(req.params.id as string);
  return ok(res, data);
}
