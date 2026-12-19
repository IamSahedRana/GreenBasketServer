import type { Request, Response } from "express";
import { ok } from "../../lib/respond.js";
import * as service from "./category.service.js";

export async function list(req: Request, res: Response) {
  const data = await service.listCategories();
  return ok(res, data);
}

export async function create(req: Request, res: Response) {
  const data = await service.createCategory(req.body);
  return ok(res, data, undefined, "Category created.", 201);
}

export async function update(req: Request, res: Response) {
  const id = req.params.id as string;
  const data = await service.updateCategory(id, req.body);
  return ok(res, data, undefined, "Category updated.");
}

export async function remove(req: Request, res: Response) {
  const id = req.params.id as string;
  const data = await service.deleteCategory(id);
  return ok(res, data, undefined, "Category deleted.");
}
