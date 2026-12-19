import type { NextFunction, Request, Response } from "express";
import { AppError } from "../lib/errors.js";

export function requireRole(...roles: Array<"customer" | "manager" | "admin">) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const role = req.user?.role;
    if (!role || !roles.includes(role)) {
      throw new AppError(403, "You do not have access to this action.");
    }
    next();
  };
}
