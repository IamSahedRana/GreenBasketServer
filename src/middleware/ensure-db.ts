import type { NextFunction, Request, Response } from "express";
import { connectDb } from "../config/db.js";

export async function ensureDb(
  _req: Request,
  _res: Response,
  next: NextFunction,
) {
  await connectDb();
  next();
}
