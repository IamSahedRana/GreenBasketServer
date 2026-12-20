import { hiddenUnpaidStripeFilter } from "../../lib/order-filters.js";
import { OrderModel } from "../../models/order.model.js";
import { ProductModel } from "../../models/product.model.js";
import { StoreModel } from "../../models/store.model.js";
import { TransactionModel } from "../../models/transaction.model.js";
import { UserModel } from "../../models/user.model.js";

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

export async function getAdminStats() {
  const days = lastNDays(14);
  const since = new Date(`${days[0]}T00:00:00.000Z`);

  const [customers, managers, stores, products, orderAgg, revenueAgg, revenueByDayAgg, topStoresAgg] =
    await Promise.all([
      UserModel.countDocuments({ role: "customer" }),
      UserModel.countDocuments({ role: "manager" }),
      StoreModel.countDocuments(),
      ProductModel.countDocuments({ isDeleted: false }),
      OrderModel.aggregate<{
        orders: number;
        pendingOrders: number;
        deliveredOrders: number;
        byStatus: { status: string; count: number }[];
      }>([
        { $match: hiddenUnpaidStripeFilter },
        {
          $facet: {
            totals: [
              {
                $group: {
                  _id: null,
                  orders: { $sum: 1 },
                  pendingOrders: { $sum: { $cond: [{ $eq: ["$orderStatus", "pending"] }, 1, 0] } },
                  deliveredOrders: { $sum: { $cond: [{ $eq: ["$orderStatus", "delivered"] }, 1, 0] } },
                },
              },
            ],
            byStatus: [{ $group: { _id: "$orderStatus", count: { $sum: 1 } } }, { $sort: { _id: 1 } }],
          },
        },
        {
          $project: {
            orders: { $ifNull: [{ $arrayElemAt: ["$totals.orders", 0] }, 0] },
            pendingOrders: { $ifNull: [{ $arrayElemAt: ["$totals.pendingOrders", 0] }, 0] },
            deliveredOrders: { $ifNull: [{ $arrayElemAt: ["$totals.deliveredOrders", 0] }, 0] },
            byStatus: {
              $map: { input: "$byStatus", as: "s", in: { status: "$$s._id", count: "$$s.count" } },
            },
          },
        },
      ]),
      TransactionModel.aggregate<{ revenue: number }>([
        { $match: { status: "success" } },
        { $group: { _id: null, revenue: { $sum: "$amount" } } },
      ]),
      TransactionModel.aggregate<{ _id: string; revenue: number }>([
        { $match: { status: "success", paidAt: { $gte: since } } },
        {
          $group: {
            _id: { $dateToString: { format: "%Y-%m-%d", date: "$paidAt", timezone: "UTC" } },
            revenue: { $sum: "$amount" },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      OrderModel.aggregate<{ name: string; revenue: number }>([
        { $match: { ...hiddenUnpaidStripeFilter, paymentStatus: "paid" } },
        { $group: { _id: { storeId: "$storeId", name: "$storeName" }, revenue: { $sum: "$total" } } },
        { $sort: { revenue: -1 } },
        { $limit: 5 },
        { $project: { _id: 0, name: "$_id.name", revenue: 1 } },
      ]),
    ]);

  const totals = orderAgg[0] ?? { orders: 0, pendingOrders: 0, deliveredOrders: 0, byStatus: [] as { status: string; count: number }[] };
  const revenue = revenueAgg[0]?.revenue ?? 0;
  const revenueMap = new Map(revenueByDayAgg.map((r) => [r._id, r.revenue]));
  const revenueByDay = days.map((date) => ({ date, revenue: revenueMap.get(date) ?? 0 }));

  return {
    counts: {
      customers,
      managers,
      stores,
      products,
      orders: totals.orders,
      pendingOrders: totals.pendingOrders,
      deliveredOrders: totals.deliveredOrders,
    },
    revenue,
    revenueByDay,
    ordersByStatus: totals.byStatus,
    topStores: topStoresAgg,
  };
}
