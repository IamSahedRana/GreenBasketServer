import { env } from "../config/env.js";
import { AppError } from "./errors.js";

export async function uploadImage(buffer: Buffer): Promise<string> {
  if (!env.IMGBB_API_KEY) {
    throw new AppError(500, "Image upload is not configured.");
  }

  const form = new FormData();
  form.append("image", buffer.toString("base64"));

  const response = await fetch(`https://api.imgbb.com/1/upload?key=${env.IMGBB_API_KEY}`, {
    method: "POST",
    body: form,
  });

  const json = (await response.json().catch(() => null)) as
    | { success?: boolean; data?: { url?: string }; error?: { message?: string } }
    | null;

  if (!response.ok || !json?.success || !json.data?.url) {
    const message = json?.error?.message ?? "Image upload failed. Please try again.";
    throw new AppError(502, message);
  }

  return json.data.url;
}
