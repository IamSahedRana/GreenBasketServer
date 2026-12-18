import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import { AppError } from "../lib/errors.js";

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
) {
  if (err instanceof AppError) {
    return res.status(err.status).json({
      success: false,
      message: err.message,
      ...(err.code ? { code: err.code } : {}),
    });
  }

  if (err instanceof ZodError) {
    const errors = err.issues.map((issue) => issue.message);
    return res.status(400).json({
      success: false,
      message: errors[0] ?? "Invalid request data.",
      errors,
    });
  }

  console.error(err);
  return res.status(500).json({
    success: false,
    message: "Something went wrong. Please try again.",
  });
}
