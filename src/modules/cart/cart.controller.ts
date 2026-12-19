import type { Request, Response } from "express";
import { ok } from "../../lib/respond.js";
import * as service from "./cart.service.js";

function userId(req: Request) {
  return req.user!.id;
}

export async function getCart(req: Request, res: Response) {
  const data = await service.getCart(userId(req));
  return ok(res, data);
}

export async function addItem(req: Request, res: Response) {
  const data = await service.addCartItem(userId(req), req.body);
  return ok(res, data, undefined, "Cart updated.");
}

export async function updateItem(req: Request, res: Response) {
  const { quantity } = req.body as { quantity: number };
  const data = await service.updateCartItem(userId(req), req.params.productId as string, quantity);
  return ok(res, data, undefined, "Cart updated.");
}

export async function removeItem(req: Request, res: Response) {
  const data = await service.removeCartItem(userId(req), req.params.productId as string);
  return ok(res, data, undefined, "Item removed.");
}

export async function clear(req: Request, res: Response) {
  const data = await service.clearCart(userId(req));
  return ok(res, data, undefined, "Cart cleared.");
}
