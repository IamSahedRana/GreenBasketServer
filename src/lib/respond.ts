import type { Response } from "express";

type Meta = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

export function ok<T>(
  res: Response,
  data: T,
  meta?: Meta,
  message?: string,
  status = 200,
) {
  return res.status(status).json({
    success: true,
    data,
    ...(message ? { message } : {}),
    ...(meta ? { meta } : {}),
  });
}
