import type { NextFunction, Request, Response } from "express";
import type { ZodTypeAny } from "zod";

type Schemas = {
  body?: ZodTypeAny;
  query?: ZodTypeAny;
  params?: ZodTypeAny;
};

function setValidated(req: Request, key: "body" | "query" | "params", value: unknown) {
  const target = req[key] as unknown;
  if (target && typeof target === "object") {
    const obj = target as Record<string, unknown>;
    for (const k of Object.keys(obj)) delete obj[k];
    Object.assign(obj, value as Record<string, unknown>);
    return;
  }
  Object.defineProperty(req, key, { value, writable: true, configurable: true, enumerable: true });
}

export function validate(schemas: Schemas) {
  return (req: Request, res: Response, next: NextFunction) => {
    const errors: string[] = [];

    for (const key of ["body", "query", "params"] as const) {
      const schema = schemas[key];
      if (!schema) continue;

      const result = schema.safeParse(req[key]);
      if (!result.success) {
        for (const issue of result.error.issues) {
          errors.push(issue.message);
        }
        continue;
      }

      setValidated(req, key, result.data);
    }

    if (errors.length > 0) {
      return res.status(400).json({
        success: false,
        message: errors[0],
        errors,
      });
    }

    next();
  };
}
