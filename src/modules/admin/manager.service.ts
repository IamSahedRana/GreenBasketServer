import { AppError } from "../../lib/errors.js";
import { UserModel } from "../../models/user.model.js";
import { StoreModel } from "../../models/store.model.js";

export async function listManagers(query: { page: number; limit: number; q?: string; unassigned?: boolean }) {
  const filter: Record<string, unknown> = { role: "manager" };
  if (query.q) {
    const rx = { $regex: query.q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" };
    filter.$or = [{ name: rx }, { email: rx }];
  }

  const stores = await StoreModel.find({}, { name: 1, managerId: 1 }).lean();
  const storeByManager = new Map(stores.filter((s) => s.managerId).map((s) => [String(s.managerId), s]));
  if (query.unassigned) {
    const assignedIds = stores.map((s) => s.managerId).filter(Boolean);
    filter._id = { $nin: assignedIds };
  }

  const total = await UserModel.countDocuments(filter);
  const totalPages = Math.max(1, Math.ceil(total / query.limit));
  const page = Math.min(query.page, totalPages);
  const users = await UserModel.find(filter, { name: 1, email: 1, image: 1, role: 1, isActive: 1, createdAt: 1 })
    .sort({ createdAt: -1 })
    .skip((page - 1) * query.limit)
    .limit(query.limit)
    .lean();

  return {
    data: users.map((u) => ({
      _id: u._id,
      name: u.name,
      email: u.email,
      image: u.image ?? null,
      role: u.role,
      isActive: u.isActive !== false,
      storeName: storeByManager.get(String(u._id))?.name ?? null,
      createdAt: u.createdAt,
    })),
    meta: { page, limit: query.limit, total, totalPages },
  };
}

export async function updateManagerStatus(id: string, isActive: boolean) {
  const user = await UserModel.findById(id);
  if (!user || user.role !== "manager") throw new AppError(404, "Manager not found.");
  user.isActive = isActive;
  await user.save();
  return { _id: user._id, name: user.name, email: user.email, isActive: user.isActive };
}
