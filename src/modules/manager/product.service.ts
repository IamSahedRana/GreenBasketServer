import { AppError } from "../../lib/errors.js";
import { toProductDTO } from "../../lib/product-dto.js";
import { CategoryModel } from "../../models/category.model.js";
import { ProductModel, type ProductUnit } from "../../models/product.model.js";

type ProductInput = {
  name: string; description: string; categoryId: string; image: string;
  unit: ProductUnit; price: number; discountPrice?: number | null; stock: number;
};

async function ensureCategory(categoryId: string) {
  const exists = await CategoryModel.exists({ _id: categoryId });
  if (!exists) throw new AppError(400, "Category not found.");
}

function escapeRx(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function createProduct(storeId: string, input: ProductInput) {
  await ensureCategory(input.categoryId);
  const product = await ProductModel.create({ ...input, storeId, isDeleted: false });
  const populated = await ProductModel.findById(product._id).populate("storeId", "name slug").populate("categoryId", "name slug").lean();
  return toProductDTO(populated as never);
}

export async function listProducts(storeId: string, query: { q?: string; status: "all" | "available" | "low" | "out"; page: number; limit: number }) {
  const filter: Record<string, unknown> = { storeId, isDeleted: false };
  if (query.q) filter.name = { $regex: escapeRx(query.q), $options: "i" };
  if (query.status === "available") filter.stock = { $gt: 5 };
  if (query.status === "low") filter.stock = { $gt: 0, $lte: 5 };
  if (query.status === "out") filter.stock = 0;

  const total = await ProductModel.countDocuments(filter);
  const totalPages = Math.max(1, Math.ceil(total / query.limit));
  const page = Math.min(query.page, totalPages);
  const products = await ProductModel.find(filter)
    .sort({ createdAt: -1 })
    .skip((page - 1) * query.limit)
    .limit(query.limit)
    .populate("storeId", "name slug")
    .populate("categoryId", "name slug")
    .lean();

  return { data: products.map((p) => toProductDTO(p as never)), meta: { page, limit: query.limit, total, totalPages } };
}

async function findOwned(id: string, storeId: string) {
  const product = await ProductModel.findOne({ _id: id, storeId, isDeleted: false });
  if (!product) throw new AppError(404, "Product not found.");
  return product;
}

export async function getProduct(id: string, storeId: string) {
  const product = await ProductModel.findOne({ _id: id, storeId, isDeleted: false })
    .populate("storeId", "name slug").populate("categoryId", "name slug").lean();
  if (!product) throw new AppError(404, "Product not found.");
  return toProductDTO(product as never);
}

export async function updateProduct(id: string, storeId: string, input: Partial<ProductInput>) {
  const product = await findOwned(id, storeId);
  if (input.categoryId) await ensureCategory(input.categoryId);
  if (input.name !== undefined) product.name = input.name;
  if (input.description !== undefined) product.description = input.description;
  if (input.categoryId !== undefined) product.set("categoryId", input.categoryId);
  if (input.image !== undefined) product.image = input.image;
  if (input.unit !== undefined) product.unit = input.unit as never;
  if (input.price !== undefined) product.price = input.price;
  if (input.discountPrice !== undefined) product.discountPrice = input.discountPrice ?? null;
  if (input.stock !== undefined) product.stock = input.stock;
  await product.save();
  const populated = await ProductModel.findById(product._id).populate("storeId", "name slug").populate("categoryId", "name slug").lean();
  return toProductDTO(populated as never);
}

export async function deleteProduct(id: string, storeId: string) {
  const product = await findOwned(id, storeId);
  product.isDeleted = true;
  await product.save();
  return { _id: product._id };
}
