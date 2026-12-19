import type { NextFunction, Request, Response } from "express";
import { fromNodeHeaders } from "better-auth/node";
import { auth } from "../lib/auth.js";
import { AppError } from "../lib/errors.js";
import type { AuthUser } from "../types/index.js";

export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const session = await auth.api.getSession({ headers: fromNodeHeaders(req.headers) });
  if (!session?.user) {
    throw new AppError(401, "Please log in to continue.");
  }

  const user = session.user as unknown as AuthUser;
  if (user.isActive === false) {
    throw new AppError(403, "Your account is deactivated.");
  }

  req.user = user;
  next();
}
