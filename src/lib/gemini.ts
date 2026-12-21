import { ApiError, GoogleGenAI, Type, type Schema } from "@google/genai";
import { env } from "../config/env.js";
import { AppError } from "./errors.js";

const TIMEOUT_MS = 15_000;
const BUSY_MESSAGE = "The assistant is busy. Please try again in a moment.";

export class GeminiUnavailableError extends AppError {
  constructor() {
    super(503, BUSY_MESSAGE, "AI_BUSY");
  }
}

const client = env.GEMINI_API_KEY ? new GoogleGenAI({ apiKey: env.GEMINI_API_KEY }) : null;
const model = env.GEMINI_MODEL || "gemini-2.0-flash";

function statusOf(error: unknown): number | undefined {
  if (error instanceof ApiError) return error.status;
  if (typeof error === "object" && error !== null) {
    const value = error as { status?: unknown; statusCode?: unknown };
    const status = Number(value.status ?? value.statusCode);
    if (Number.isFinite(status) && status > 0) return status;
  }
  return undefined;
}

function isServerError(error: unknown) {
  const status = statusOf(error);
  return status !== undefined && status >= 500;
}

export async function generateJson<T>(
  systemInstruction: string,
  userContent: string,
  schema: Schema,
): Promise<T> {
  if (!client) throw new GeminiUnavailableError();

  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const response = await client.models.generateContent({
        model,
        contents: userContent,
        config: {
          systemInstruction,
          responseMimeType: "application/json",
          responseSchema: schema,
          abortSignal: AbortSignal.timeout(TIMEOUT_MS),
          temperature: 0,
        },
      });

      const text = response.text?.trim();
      if (!text) throw new Error("Empty Gemini response");
      return JSON.parse(text) as T;
    } catch (error) {
      if (attempt === 0 && isServerError(error)) continue;
      throw new GeminiUnavailableError();
    }
  }

  throw new GeminiUnavailableError();
}
