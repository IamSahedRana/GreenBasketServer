import mongoose from "mongoose";
import { AppError } from "../../lib/errors.js";
import { toProductDTO } from "../../lib/product-dto.js";
import { CategoryModel } from "../../models/category.model.js";
import { ProductModel } from "../../models/product.model.js";
import { StoreModel } from "../../models/store.model.js";

function escapeRx(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function isObjectId(value: string) {
  return mongoose.isValidObjectId(value);
}

export async function listCategories() {
  const categories = await CategoryModel.find().sort({ name: 1 }).lean();
  const counts = await ProductModel.aggregate<{ _id: unknown; count: number }>([
    { $match: { isDeleted: false } },
    { $group: { _id: "$categoryId", count: { $sum: 1 } } },
  ]);
  const map = new Map(counts.map((c) => [String(c._id), c.count]));
  return categories.map((c) => ({ _id: c._id, name: c.name, slug: c.slug, image: c.image, productCount: map.get(String(c._id)) ?? 0 }));
}

export async function listStores() {
  const stores = await StoreModel.find({ isActive: true }).sort({ name: 1 }).lean();
  const counts = await ProductModel.aggregate<{ _id: unknown; count: number }>([
    { $match: { isDeleted: false } },
    { $group: { _id: "$storeId", count: { $sum: 1 } } },
  ]);
  const map = new Map(counts.map((c) => [String(c._id), c.count]));
  return stores.map((s) => ({
    _id: s._id, name: s.name, slug: s.slug, description: s.description,
    address: s.address, logo: s.logo, isActive: s.isActive, productCount: map.get(String(s._id)) ?? 0,
  }));
}

type ProductQuery = {
  q?: string; category?: string; store?: string; minPrice?: number; maxPrice?: number;
  inStock?: boolean; discount?: boolean; sort: "newest" | "price_asc" | "price_desc" | "discount";
  page: number; limit: number;
};

export async function listProducts(query: ProductQuery) {
  const activeStores = await StoreModel.find({ isActive: true }, { _id: 1 }).lean();
  const activeStoreIds = activeStores.map((s) => s._id);
  const filter: Record<string, unknown> = { isDeleted: false, storeId: { $in: activeStoreIds } };

  if (query.q) filter.name = { $regex: escapeRx(query.q), $options: "i" };
  if (query.category) {
    filter.categoryId = isObjectId(query.category) ? query.category : (await CategoryModel.findOne({ slug: query.category }, { _id: 1 }).lean())?._id;
    if (!filter.categoryId) return { data: [], meta: { page: 1, limit: query.limit, total: 0, totalPages: 1 } };
  }
  if (query.store) {
    filter.storeId = isObjectId(query.store) ? query.store : (await StoreModel.findOne({ slug: query.store, isActive: true }, { _id: 1 }).lean())?._id;
    if (!filter.storeId) return { data: [], meta: { page: 1, limit: query.limit, total: 0, totalPages: 1 } };
  }
  if (query.minPrice !== undefined || query.maxPrice !== undefined) {
    const price: Record<string, number> = {};
    if (query.minPrice !== undefined) price.$gte = query.minPrice;
    if (query.maxPrice !== undefined) price.$lte = query.maxPrice;
    filter.effectivePrice = price;
  }
  if (query.inStock) filter.stock = { $gt: 0 };
  if (query.discount) filter.discountPrice = { $ne: null };

  const sort: Record<string, 1 | -1> =
    query.sort === "price_asc" ? { effectivePrice: 1, createdAt: -1 }
    : query.sort === "price_desc" ? { effectivePrice: -1, createdAt: -1 }
    : query.sort === "discount" ? { createdAt: -1 }
    : { createdAt: -1 };

  const total = await ProductModel.countDocuments(filter);
  const totalPages = Math.max(1, Math.ceil(total / query.limit));
  const page = Math.min(query.page, totalPages);

  let products = await ProductModel.find(filter)
    .sort(sort)
    .skip((page - 1) * query.limit)
    .limit(query.limit)
    .populate("storeId", "name slug")
    .populate("categoryId", "name slug")
    .lean();

  if (query.sort === "discount") {
    products = [...products].sort((a, b) => {
      const da = a.discountPrice != null ? (a.price - a.discountPrice) / a.price : 0;
      const db = b.discountPrice != null ? (b.price - b.discountPrice) / b.price : 0;
      return db - da;
    });
  }

  return { data: products.map((p) => toProductDTO(p as never)), meta: { page, limit: query.limit, total, totalPages } };
}

export async function getProductById(id: string) {
  if (!isObjectId(id)) throw new AppError(404, "Product not found.");
  const product = await ProductModel.findOne({ _id: id, isDeleted: false } as never)
    .populate("storeId", "name slug isActive")
    .populate("categoryId", "name slug")
    .lean();
  if (!product) throw new AppError(404, "Product not found.");
  const store = product.storeId as unknown as { _id: unknown; name: string; slug: string; isActive?: boolean };
  if (store?.isActive === false) throw new AppError(404, "Product not found.");

  const related = await ProductModel.find({
    _id: { $ne: product._id },
    categoryId: (product.categoryId as unknown as { _id: unknown })._id,
    isDeleted: false,
  } as never)
    .sort({ createdAt: -1 })
    .limit(4)
    .populate("storeId", "name slug")
    .populate("categoryId", "name slug")
    .lean();

  return { ...toProductDTO(product as never), related: related.map((p) => toProductDTO(p as never)) };
}
