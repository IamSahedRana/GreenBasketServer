import type { Request, Response } from "express";
import { ok } from "../../lib/respond.js";
import type { AiChatBody } from "./ai.schema.js";
import { enforceDailyLimit } from "./ai.limit.js";
import * as service from "./ai.service.js";

export async function chat(req: Request, res: Response) {
  await enforceDailyLimit(req);
  const data = await service.chat(req.body as AiChatBody);
  return ok(res, data);
}
