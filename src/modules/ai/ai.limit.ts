import type { Request } from "express";
import { fromNodeHeaders } from "better-auth/node";
import { auth } from "../../lib/auth.js";
import { AppError } from "../../lib/errors.js";
import { AiUsageModel } from "../../models/ai-usage.model.js";

export const AI_LIMIT = 30;
export const AI_LIMIT_MESSAGE = "You have reached today's assistant limit. Please try again tomorrow.";

async function usageKey(req: Request) {
  const session = await auth.api.getSession({ headers: fromNodeHeaders(req.headers) });
  if (session?.user) return session.user.id;
  return req.ip ?? req.socket.remoteAddress ?? "unknown";
}

export async function enforceDailyLimit(req: Request) {
  const key = await usageKey(req);
  const day = new Date().toISOString().slice(0, 10);

  const usage = await AiUsageModel.findOneAndUpdate(
    { key, day },
    { $inc: { count: 1 }, $setOnInsert: { key, day } },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  ).lean();

  if (!usage || usage.count > AI_LIMIT) {
    throw new AppError(429, AI_LIMIT_MESSAGE, "AI_LIMIT");
  }
}
