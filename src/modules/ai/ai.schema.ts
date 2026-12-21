import { z } from "zod";

export const aiChatBodySchema = z.object({
  message: z.string().trim().min(1, "Message is required.").max(500, "Message must be at most 500 characters."),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        text: z.string().min(1).max(2000),
      }),
    )
    .max(6, "History can contain at most 6 messages.")
    .default([]),
});

export type AiChatBody = z.infer<typeof aiChatBodySchema>;

export const keywordResultSchema = z.object({
  keywords: z.array(z.string()).max(10).default([]),
  intent: z.enum(["list", "meal", "alternative", "quantity", "other"]),
});

export const answerResultSchema = z.object({
  reply: z.string().min(1),
  productIds: z.array(z.string()).max(8).default([]),
});

export type KeywordResult = z.infer<typeof keywordResultSchema>;
export type AnswerResult = z.infer<typeof answerResultSchema>;
