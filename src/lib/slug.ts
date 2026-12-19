import type { Model } from "mongoose";

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

export async function uniqueSlug(
  model: Model<{ slug: string }>,
  name: string,
  excludeId?: string,
): Promise<string> {
  const base = slugify(name) || "item";
  let slug = base;
  let n = 2;

  while (true) {
    const query: Record<string, unknown> = { slug };
    if (excludeId) query._id = { $ne: excludeId };
    const exists = await model.exists(query);
    if (!exists) return slug;
    slug = `${base}-${n}`;
    n += 1;
  }
}
