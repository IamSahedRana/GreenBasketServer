import mongoose from "mongoose";
import { OrderModel } from "../../models/order.model.js";
import { fromCents, toCents } from "../../lib/money.js";

function monthKey(date: Date) {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

function lastNMonths(n: number) {
  const months: string[] = [];
  const now = new Date();
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    months.push(monthKey(d));
  }
  return months;
}

function mapOrder(o: Record<string, unknown>) {
  const items = ((o.items as Array<Record<string, unknown>>) ?? []).map((i) => ({
    productId: i.productId,
    name: i.name,
    image: i.image,
    unit: i.unit,
    price: i.price,
    quantity: i.quantity,
    lineTotal: fromCents(toCents(Number(i.price)) * Number(i.quantity)),
  }));
  return {
    _id: o._id,
    orderNumber: o.orderNumber,
    store: { _id: o.storeId, name: o.storeName },
    items,
    subtotal: o.subtotal,
    discount: o.discount,
    deliveryCharge: o.deliveryCharge,
    total: o.total,
    delivery: o.delivery,
    paymentMethod: o.paymentMethod,
    paymentStatus: o.paymentStatus,
    orderStatus: o.orderStatus,
    statusHistory: o.statusHistory,
    refundNeeded: o.refundNeeded,
    createdAt: o.createdAt,
  };
}

export async function getCustomerStats(userId: string) {
  const uid = new mongoose.Types.ObjectId(userId);
  const months = lastNMonths(6);
  const since = new Date(`${months[0]}-01T00:00:00.000Z`);
  const pendingStatuses = ["pending", "confirmed", "processing", "ready", "out_for_delivery"];

  const [agg, recent] = await Promise.all([
    OrderModel.aggregate([
      { $match: { customerId: uid } },
      {
        $facet: {
          totals: [
            {
              $group: {
                _id: null,
                total: { $sum: 1 },
                pending: { $sum: { $cond: [{ $in: ["$orderStatus", pendingStatuses] }, 1, 0] } },
                completed: { $sum: { $cond: [{ $eq: ["$orderStatus", "delivered"] }, 1, 0] } },
                cancelled: { $sum: { $cond: [{ $eq: ["$orderStatus", "cancelled"] }, 1, 0] } },
                totalSpent: {
                  $sum: {
                    $cond: [
                      { $or: [{ $eq: ["$orderStatus", "delivered"] }, { $eq: ["$paymentStatus", "paid"] }] },
                      "$total",
                      0,
                    ],
                  },
                },
              },
            },
          ],
          byStatus: [{ $group: { _id: "$orderStatus", count: { $sum: 1 } } }, { $sort: { _id: 1 } }],
          spendByMonth: [
            {
              $match: {
                createdAt: { $gte: since },
                $or: [{ orderStatus: "delivered" }, { paymentStatus: "paid" }],
              },
            },
            {
              $group: {
                _id: { $dateToString: { format: "%Y-%m", date: "$createdAt", timezone: "UTC" } },
                amount: { $sum: "$total" },
              },
            },
            { $sort: { _id: 1 } },
          ],
        },
      },
      {
        $project: {
          total: { $ifNull: [{ $arrayElemAt: ["$totals.total", 0] }, 0] },
          pending: { $ifNull: [{ $arrayElemAt: ["$totals.pending", 0] }, 0] },
          completed: { $ifNull: [{ $arrayElemAt: ["$totals.completed", 0] }, 0] },
          cancelled: { $ifNull: [{ $arrayElemAt: ["$totals.cancelled", 0] }, 0] },
          totalSpent: { $ifNull: [{ $arrayElemAt: ["$totals.totalSpent", 0] }, 0] },
          byStatus: { $map: { input: "$byStatus", as: "s", in: { status: "$$s._id", count: "$$s.count" } } },
          spendByMonth: { $map: { input: "$spendByMonth", as: "m", in: { month: "$$m._id", amount: "$$m.amount" } } },
        },
      },
    ]),
    OrderModel.find({ customerId: uid }).sort({ createdAt: -1 }).limit(5).lean(),
  ]);

  const row = (agg[0] ?? {}) as {
    total?: number; pending?: number; completed?: number; cancelled?: number; totalSpent?: number;
    byStatus?: { status: string; count: number }[]; spendByMonth?: { month: string; amount: number }[];
  };
  const spendMap = new Map((row.spendByMonth ?? []).map((m) => [m.month, m.amount]));
  const spendByMonth = months.map((month) => ({ month, amount: spendMap.get(month) ?? 0 }));

  return {
    counts: {
      total: row.total ?? 0,
      pending: row.pending ?? 0,
      completed: row.completed ?? 0,
      cancelled: row.cancelled ?? 0,
    },
    totalSpent: row.totalSpent ?? 0,
    ordersByStatus: row.byStatus ?? [],
    spendByMonth,
    recentOrders: recent.map((o) => mapOrder(o as unknown as Record<string, unknown>)),
  };
}

