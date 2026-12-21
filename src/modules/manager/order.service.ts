import mongoose from "mongoose";
import { AppError } from "../../lib/errors.js";
import { hiddenUnpaidStripeFilter } from "../../lib/order-filters.js";
import { fromCents, toCents } from "../../lib/money.js";
import { OrderModel, type OrderStatus } from "../../models/order.model.js";
import { ProductModel } from "../../models/product.model.js";
import { TransactionModel } from "../../models/transaction.model.js";
import { UserModel } from "../../models/user.model.js";

const ALLOWED: Record<OrderStatus, OrderStatus[]> = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["processing", "cancelled"],
  processing: ["ready", "cancelled"],
  ready: ["out_for_delivery", "cancelled"],
  out_for_delivery: ["delivered"],
  delivered: [],
  cancelled: [],
};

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
  const customer = o.customerId as { _id?: unknown; name?: string; email?: string } | null;
  return {
    _id: o._id,
    orderNumber: o.orderNumber,
    store: { _id: o.storeId, name: o.storeName },
    customer: customer && typeof customer === "object" && "name" in customer
      ? { _id: customer._id, name: customer.name, email: customer.email }
      : undefined,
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

export async function listManagerOrders(
  storeId: string,
  query: { page: number; limit: number; status?: OrderStatus; q?: string },
) {
  const filter: Record<string, unknown> = {
    ...hiddenUnpaidStripeFilter,
    storeId: new mongoose.Types.ObjectId(storeId),
  };
  if (query.status) filter.orderStatus = query.status;
  if (query.q) filter.orderNumber = { $regex: query.q, $options: "i" };

  const total = await OrderModel.countDocuments(filter);
  const totalPages = Math.max(1, Math.ceil(total / query.limit));
  const page = Math.min(query.page, totalPages);

  const orders = await OrderModel.find(filter)
    .sort({ createdAt: -1 })
    .skip((page - 1) * query.limit)
    .limit(query.limit)
    .populate({ path: "customerId", select: "name email", model: UserModel })
    .lean();

  return {
    data: orders.map((o) => mapOrder(o as unknown as Record<string, unknown>)),
    meta: { page, limit: query.limit, total, totalPages },
  };
}

export async function getManagerOrder(storeId: string, orderId: string) {
  if (!mongoose.isValidObjectId(orderId)) throw new AppError(404, "Order not found.");
  const filter: Record<string, unknown> = { _id: orderId, storeId, ...hiddenUnpaidStripeFilter };
  const o = await OrderModel.findOne(filter)
    .populate({ path: "customerId", select: "name email", model: UserModel })
    .lean();
  if (!o) throw new AppError(404, "Order not found.");
  return mapOrder(o as unknown as Record<string, unknown>);
}

export async function updateOrderStatus(
  storeId: string,
  orderId: string,
  input: { status: OrderStatus; note?: string },
) {
  if (!mongoose.isValidObjectId(orderId)) throw new AppError(404, "Order not found.");

  const dbSession = await mongoose.startSession();
  try {
    let updatedId = "";
    await dbSession.withTransaction(async () => {
      const filter: Record<string, unknown> = { _id: orderId, storeId, ...hiddenUnpaidStripeFilter };
      const order = await OrderModel.findOne(filter).session(dbSession);
      if (!order) throw new AppError(404, "Order not found.");

      const allowed = ALLOWED[order.orderStatus as OrderStatus] ?? [];
      if (!allowed.includes(input.status)) {
        throw new AppError(400, `Cannot move an order from ${order.orderStatus} to ${input.status}.`);
      }

      if (input.status === "cancelled") {
        if (!order.stockRestored) {
          for (const item of order.items) {
            await ProductModel.updateOne(
              { _id: item.productId },
              { $inc: { stock: item.quantity } },
              { session: dbSession },
            );
          }
          order.stockRestored = true;
        }
        if (order.paymentStatus === "paid") {
          order.refundNeeded = true;
        }
      }

      if (input.status === "delivered" && order.paymentMethod === "cod") {
        order.paymentStatus = "paid";
        const tranId = `COD-${order.orderNumber}`;
        const exists = await TransactionModel.findOne({ tranId }).session(dbSession).lean();
        if (!exists) {
          const customer = await UserModel.findById(order.customerId, { name: 1, email: 1 })
            .session(dbSession)
            .lean();
          const delivery = order.delivery as { name?: string } | undefined;
          await TransactionModel.create(
            [
              {
                tranId,
                orderId: (order as unknown as { _id: mongoose.Types.ObjectId })._id,
                orderNumber: order.orderNumber,
                customerId: order.customerId,
                customerName: customer?.name ?? delivery?.name ?? "Customer",
                customerEmail: customer?.email ?? "",
                storeId: order.storeId,
                amount: order.total,
                currency: "usd",
                method: "cod",
                status: "success",
                paidAt: new Date(),
              },
            ],
            { session: dbSession },
          );
        }
      }

      order.orderStatus = input.status;
      order.statusHistory.push({
        status: input.status,
        at: new Date(),
        ...(input.note ? { note: input.note } : {}),
      } as never);
      await order.save({ session: dbSession });
      updatedId = String((order as unknown as { _id: mongoose.Types.ObjectId })._id);
    });
    return getManagerOrder(storeId, updatedId);
  } finally {
    await dbSession.endSession();
  }
}



