import type { NextFunction, Request, Response } from "express";
import { connectDb } from "../config/db.js";
import { connectMongoClient } from "../config/mongo-client.js";

export async function ensureDb(
  _req: Request,
  _res: Response,
  next: NextFunction,
) {
  await Promise.all([connectDb(), connectMongoClient()]);
  next();
}
