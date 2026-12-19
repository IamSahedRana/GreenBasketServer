import mongoose from "mongoose";
import { AppError } from "../../lib/errors.js";
import { uniqueSlug } from "../../lib/slug.js";
import { StoreModel } from "../../models/store.model.js";
import { ProductModel } from "../../models/product.model.js";
import { UserModel } from "../../models/user.model.js";

type StoreInput = { name: string; description: string; address: string; logo: string; managerId?: string | null };
type StoreUpdate = Partial<StoreInput & { isActive: boolean }>;

async function assertManager(managerId: string, storeId?: string) {
  const user = await UserModel.findById(managerId).lean();
  if (!user || user.role !== "manager") {
    throw new AppError(400, "Manager not found.");
  }
  const assigned = await StoreModel.findOne({ managerId });
  if (assigned && String(assigned._id) !== storeId) {
    throw new AppError(409, "Manager already has a store.");
  }
}

export async function listStores(query: { page: number; limit: number; q?: string }) {
  const filter: Record<string, unknown> = {};
  if (query.q) filter.name = { $regex: query.q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" };
  const total = await StoreModel.countDocuments(filter);
  const totalPages = Math.max(1, Math.ceil(total / query.limit));
  const page = Math.min(query.page, totalPages);
  const stores = await StoreModel.find(filter)
    .sort({ createdAt: -1 })
    .skip((page - 1) * query.limit)
    .limit(query.limit)
    .lean();
  const storeIds = stores.map((s) => s._id);
  const counts = await ProductModel.aggregate<{ _id: unknown; count: number }>([
    { $match: { storeId: { $in: storeIds }, isDeleted: false } },
    { $group: { _id: "$storeId", count: { $sum: 1 } } },
  ]);
  const countMap = new Map(counts.map((c) => [String(c._id), c.count]));
  const managerIds = stores.map((s) => s.managerId).filter(Boolean);
  const managers = await UserModel.find({ _id: { $in: managerIds } }, { name: 1, email: 1 }).lean();
  const managerMap = new Map(managers.map((m) => [String(m._id), { _id: m._id, name: m.name, email: m.email }]));

  return {
    data: stores.map((s) => ({
      _id: s._id,
      name: s.name,
      slug: s.slug,
      description: s.description,
      address: s.address,
      logo: s.logo,
      isActive: s.isActive,
      manager: s.managerId ? managerMap.get(String(s.managerId)) ?? null : null,
      productCount: countMap.get(String(s._id)) ?? 0,
    })),
    meta: { page, limit: query.limit, total, totalPages },
  };
}

export async function createStore(input: StoreInput) {
  if (input.managerId) await assertManager(input.managerId);
  const slug = await uniqueSlug(StoreModel, input.name);
  const store = await StoreModel.create({ ...input, slug, managerId: input.managerId ?? null });
  return store.toObject();
}

export async function updateStore(id: string, input: StoreUpdate) {
  const store = await StoreModel.findById(id);
  if (!store) throw new AppError(404, "Store not found.");
  if (input.managerId !== undefined) {
    if (input.managerId === null) {
      store.set("managerId", null);
    } else {
      await assertManager(input.managerId, id);
      store.set("managerId", input.managerId);
    }
  }
  if (input.name) { store.name = input.name; store.slug = await uniqueSlug(StoreModel, input.name, id); }
  if (input.description) store.description = input.description;
  if (input.address) store.address = input.address;
  if (input.logo) store.logo = input.logo;
  if (input.isActive !== undefined) store.isActive = input.isActive;
  await store.save();
  return store.toObject();
}

export async function deleteStore(id: string) {
  const store = await StoreModel.findById(id);
  if (!store) throw new AppError(404, "Store not found.");
  const hasProducts = await ProductModel.exists({ storeId: store._id, isDeleted: false });
  if (hasProducts) throw new AppError(409, "Store has products or orders.");
  const OrderModel = mongoose.models.Order;
  if (OrderModel) {
    const hasOrders = await OrderModel.exists({ storeId: store._id });
    if (hasOrders) throw new AppError(409, "Store has products or orders.");
  }
  await store.deleteOne();
  return { _id: store._id };
}
