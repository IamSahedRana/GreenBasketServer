import { AppError } from "../../lib/errors.js";
import { uniqueSlug } from "../../lib/slug.js";
import { CategoryModel } from "../../models/category.model.js";
import { ProductModel } from "../../models/product.model.js";

export async function listCategories() {
  const categories = await CategoryModel.find().sort({ name: 1 }).lean();
  const counts = await ProductModel.aggregate<{ _id: unknown; count: number }>([
    { $match: { isDeleted: false } },
    { $group: { _id: "$categoryId", count: { $sum: 1 } } },
  ]);
  const map = new Map(counts.map((c) => [String(c._id), c.count]));
  return categories.map((c) => ({
    _id: c._id,
    name: c.name,
    slug: c.slug,
    image: c.image,
    productCount: map.get(String(c._id)) ?? 0,
  }));
}

export async function createCategory(input: { name: string; image: string }) {
  const slug = await uniqueSlug(CategoryModel, input.name);
  const category = await CategoryModel.create({ ...input, slug });
  return { _id: category._id, name: category.name, slug: category.slug, image: category.image, productCount: 0 };
}

export async function updateCategory(id: string, input: { name?: string; image?: string }) {
  const category = await CategoryModel.findById(id);
  if (!category) throw new AppError(404, "Category not found.");
  if (input.name) {
    category.name = input.name;
    category.slug = await uniqueSlug(CategoryModel, input.name, id);
  }
  if (input.image) category.image = input.image;
  await category.save();
  const productCount = await ProductModel.countDocuments({ categoryId: category._id, isDeleted: false });
  return { _id: category._id, name: category.name, slug: category.slug, image: category.image, productCount };
}

export async function deleteCategory(id: string) {
  const category = await CategoryModel.findById(id);
  if (!category) throw new AppError(404, "Category not found.");
  const inUse = await ProductModel.exists({ categoryId: category._id, isDeleted: false });
  if (inUse) throw new AppError(409, "Category has products.");
  await category.deleteOne();
  return { _id: category._id };
}
