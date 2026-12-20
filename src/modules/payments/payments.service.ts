import mongoose from "mongoose";
import { AppError } from "../../lib/errors.js";
import { toCents } from "../../lib/money.js";
import { getStripe } from "../../lib/stripe.js";
import { CartModel } from "../../models/cart.model.js";
import { OrderModel } from "../../models/order.model.js";
import { ProductModel } from "../../models/product.model.js";
import { TransactionModel } from "../../models/transaction.model.js";

type FailReason = "failed" | "cancelled" | "expired";

const failNotes: Record<FailReason, string> = {
  failed: "Payment failed",
  cancelled: "Payment cancelled",
  expired: "Payment session expired",
};

export function mapOrder(o: Record<string, unknown>) {
  const items = ((o.items as Array<Record<string, unknown>>) ?? []).map((i) => ({
    ...i,
    lineTotal: (toCents(Number(i.price)) * Number(i.quantity)) / 100,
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

export async function settleSession(sessionId: string) {
  const stripe = getStripe();
  const session = await stripe.checkout.sessions.retrieve(sessionId);
  const tx = await TransactionModel.findOne({ tranId: sessionId });
  if (!tx) throw new AppError(404, "Payment record not found.");

  const orderDoc = await OrderModel.findById(tx.orderId).lean();
  if (!orderDoc) throw new AppError(404, "Order not found.");

  if (tx.status === "success") {
    return { status: "paid" as const, order: mapOrder(orderDoc as unknown as Record<string, unknown>) };
  }

  if (session.status === "expired") {
    return { status: "expired" as const, order: mapOrder(orderDoc as unknown as Record<string, unknown>) };
  }

  if (session.payment_status !== "paid") {
    return { status: "pending" as const, order: mapOrder(orderDoc as unknown as Record<string, unknown>) };
  }

  const expectedAmount = toCents(Number(orderDoc.total));
  const metaOrderId = session.metadata?.orderId;
  const valid =
    session.currency === "usd" &&
    session.amount_total === expectedAmount &&
    metaOrderId === String(orderDoc._id);

  if (!valid) {
    console.error("Stripe settlement mismatch", {
      sessionId,
      payment_status: session.payment_status,
      currency: session.currency,
      amount_total: session.amount_total,
      expectedAmount,
      metaOrderId,
      orderId: String(orderDoc._id),
    });
    throw new AppError(409, "Payment verification failed.");
  }

  const dbSession = await mongoose.startSession();
  try {
    await dbSession.withTransaction(async () => {
      const freshTx = await TransactionModel.findOne({ tranId: sessionId }).session(dbSession);
      if (!freshTx || freshTx.status === "success") return;

      const freshOrder = await OrderModel.findById(tx.orderId).session(dbSession);
      if (!freshOrder) throw new AppError(404, "Order not found.");

      freshTx.status = "success";
      freshTx.paymentIntentId =
        typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id;
      freshTx.paidAt = new Date();
      freshTx.gatewayResponse = {
        id: session.id,
        payment_status: session.payment_status,
        amount_total: session.amount_total,
        currency: session.currency,
      };
      await freshTx.save({ session: dbSession });

      freshOrder.paymentStatus = "paid";
      freshOrder.awaitingPayment = false;
      freshOrder.statusHistory.push({
        status: freshOrder.orderStatus,
        at: new Date(),
        note: "Payment received",
      } as never);

      if (freshOrder.orderStatus === "cancelled") {
        freshOrder.refundNeeded = true;
      }

      await freshOrder.save({ session: dbSession });
      await CartModel.deleteOne({ userId: freshOrder.customerId }, { session: dbSession });
    });
  } finally {
    await dbSession.endSession();
  }

  const updatedOrder = await OrderModel.findById(tx.orderId).lean();
  return { status: "paid" as const, order: mapOrder((updatedOrder ?? orderDoc) as unknown as Record<string, unknown>) };
}

export async function failSession(sessionId: string, reason: FailReason) {
  const tx = await TransactionModel.findOne({ tranId: sessionId });
  if (!tx || tx.status !== "pending") return { changed: false };

  const dbSession = await mongoose.startSession();
  try {
    await dbSession.withTransaction(async () => {
      const freshTx = await TransactionModel.findOne({ tranId: sessionId }).session(dbSession);
      if (!freshTx || freshTx.status !== "pending") return;

      freshTx.status = reason;
      await freshTx.save({ session: dbSession });

      const order = await OrderModel.findById(freshTx.orderId).session(dbSession);
      if (!order) return;
      if (order.orderStatus === "cancelled" && order.stockRestored) return;

      if (order.orderStatus !== "cancelled") {
        order.orderStatus = "cancelled";
        order.awaitingPayment = false;
        order.statusHistory.push({
          status: "cancelled",
          at: new Date(),
          note: failNotes[reason],
        } as never);
      } else {
        order.awaitingPayment = false;
      }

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

      await order.save({ session: dbSession });
    });
  } finally {
    await dbSession.endSession();
  }

  return { changed: true };
}

export async function releaseStaleOnlineOrders(customerId?: string) {
  const cutoff = new Date(Date.now() - 35 * 60 * 1000);
  const filter: Record<string, unknown> = {
    paymentMethod: "stripe",
    awaitingPayment: true,
    createdAt: { $lt: cutoff },
  };
  if (customerId) filter.customerId = customerId;

  const staleOrders = await OrderModel.find(filter, { _id: 1 }).lean();
  for (const o of staleOrders) {
    const tx = await TransactionModel.findOne({ orderId: o._id, method: "stripe", status: "pending" }).lean();
    if (tx) {
      await failSession(tx.tranId, "expired");
    }
  }
}

export async function expireStripeSession(sessionId: string) {
  const stripe = getStripe();
  try {
    await stripe.checkout.sessions.expire(sessionId);
  } catch {
    // ignore if already expired or not expirable
  }
}
