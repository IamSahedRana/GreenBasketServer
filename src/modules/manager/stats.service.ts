import mongoose from "mongoose";
import { hiddenUnpaidStripeFilter } from "../../lib/order-filters.js";
import { OrderModel } from "../../models/order.model.js";
import { ProductModel } from "../../models/product.model.js";

function dayKey(date: Date) {
  return date.toISOString().slice(0, 10);
}

function lastNDays(n: number) {
  const days: string[] = [];
  const now = new Date();
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    d.setUTCDate(d.getUTCDate() - i);
    days.push(dayKey(d));
  }
  return days;
}

export async function getManagerStats(storeId: string) {
  const days = lastNDays(14);
  const since = new Date(`${days[0]}T00:00:00.000Z`);
  const sid = new mongoose.Types.ObjectId(storeId);
  const orderMatch = { ...hiddenUnpaidStripeFilter, storeId: sid };

  const [productAgg, orderAgg, salesAgg, salesByDayAgg] = await Promise.all([
    ProductModel.aggregate<{
      products: number;
      available: number;
      lowStock: number;
      outOfStock: number;
    }>([
      { $match: { storeId: sid, isDeleted: false } },
      {
        $group: {
          _id: null,
          products: { $sum: 1 },
          available: { $sum: { $cond: [{ $gt: ["$stock", 5] }, 1, 0] } },
          lowStock: { $sum: { $cond: [{ $and: [{ $gte: ["$stock", 1] }, { $lte: ["$stock", 5] }] }, 1, 0] } },
          outOfStock: { $sum: { $cond: [{ $lte: ["$stock", 0] }, 1, 0] } },
        },
      },
    ]),
    OrderModel.aggregate<{
      orders: number;
      pending: number;
      completed: number;
      byStatus: { status: string; count: number }[];
    }>([
      { $match: orderMatch },
      {
        $facet: {
          totals: [
            {
              $group: {
                _id: null,
                orders: { $sum: 1 },
                pending: { $sum: { $cond: [{ $eq: ["$orderStatus", "pending"] }, 1, 0] } },
                completed: { $sum: { $cond: [{ $eq: ["$orderStatus", "delivered"] }, 1, 0] } },
              },
            },
          ],
          byStatus: [{ $group: { _id: "$orderStatus", count: { $sum: 1 } } }, { $sort: { _id: 1 } }],
        },
      },
      {
        $project: {
          orders: { $ifNull: [{ $arrayElemAt: ["$totals.orders", 0] }, 0] },
          pending: { $ifNull: [{ $arrayElemAt: ["$totals.pending", 0] }, 0] },
          completed: { $ifNull: [{ $arrayElemAt: ["$totals.completed", 0] }, 0] },
          byStatus: {
            $map: { input: "$byStatus", as: "s", in: { status: "$$s._id", count: "$$s.count" } },
          },
        },
      },
    ]),
    OrderModel.aggregate<{ sales: number }>([
      { $match: { ...orderMatch, paymentStatus: "paid" } },
      { $group: { _id: null, sales: { $sum: "$total" } } },
    ]),
    OrderModel.aggregate<{ _id: string; sales: number }>([
      { $match: { ...orderMatch, paymentStatus: "paid", createdAt: { $gte: since } } },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: "UTC" } },
          sales: { $sum: "$total" },
        },
      },
      { $sort: { _id: 1 } },
    ]),
  ]);

  const p = productAgg[0] ?? { products: 0, available: 0, lowStock: 0, outOfStock: 0 };
  const o = orderAgg[0] ?? { orders: 0, pending: 0, completed: 0, byStatus: [] as { status: string; count: number }[] };
  const sales = salesAgg[0]?.sales ?? 0;
  const salesMap = new Map(salesByDayAgg.map((r) => [r._id, r.sales]));
  const salesByDay = days.map((date) => ({ date, sales: salesMap.get(date) ?? 0 }));

  return {
    counts: {
      products: p.products,
      available: p.available,
      lowStock: p.lowStock,
      outOfStock: p.outOfStock,
      orders: o.orders,
      pending: o.pending,
      completed: o.completed,
    },
    sales,
    salesByDay,
    ordersByStatus: o.byStatus,
    stockBreakdown: [
      { label: "Available" as const, count: p.available },
      { label: "Low stock" as const, count: p.lowStock },
      { label: "Out of stock" as const, count: p.outOfStock },
    ],
  };
}
