import { TransactionModel } from "../../models/transaction.model.js";

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function listTransactions(query: {
  page: number;
  limit: number;
  q?: string;
  status?: "pending" | "success" | "failed" | "cancelled" | "expired";
}) {
  const filter: Record<string, unknown> = {};
  if (query.q) {
    const rx = { $regex: escapeRegex(query.q), $options: "i" };
    filter.$or = [{ tranId: rx }, { orderNumber: rx }, { customerName: rx }, { customerEmail: rx }];
  }
  if (query.status) filter.status = query.status;

  const total = await TransactionModel.countDocuments(filter);
  const totalPages = Math.max(1, Math.ceil(total / query.limit));
  const page = Math.min(query.page, totalPages);

  const transactions = await TransactionModel.find(filter)
    .sort({ createdAt: -1 })
    .skip((page - 1) * query.limit)
    .limit(query.limit)
    .lean();

  return {
    data: transactions.map((t) => ({
      _id: t._id,
      tranId: t.tranId,
      orderId: t.orderId,
      orderNumber: t.orderNumber,
      customerName: t.customerName,
      customerEmail: t.customerEmail,
      amount: t.amount,
      method: t.method,
      status: t.status,
      paidAt: t.paidAt ?? null,
      createdAt: t.createdAt,
    })),
    meta: { page, limit: query.limit, total, totalPages },
  };
}
