import type { NextFunction, Request, Response } from "express";
import { AppError } from "../lib/errors.js";
import { StoreModel } from "../models/store.model.js";

export async function requireStore(req: Request, _res: Response, next: NextFunction) {
  const userId = req.user?.id;
  if (!userId) {
    throw new AppError(401, "Please log in to continue.");
  }

  const store = await StoreModel.findOne({ managerId: userId });
  if (!store) {
    throw new AppError(403, "No store has been assigned to your account yet.");
  }
  if (!store.isActive) {
    throw new AppError(403, "Your store is inactive.");
  }

  req.store = store;
  next();
}
