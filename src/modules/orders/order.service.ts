import mongoose from "mongoose";
import { env } from "../../config/env.js";
import { AppError } from "../../lib/errors.js";
import { makeOrderNumber } from "../../lib/order-number.js";
import { fromCents, toCents } from "../../lib/money.js";
import { calculateTotals } from "../../lib/pricing.js";
import { getStripe } from "../../lib/stripe.js";
import { CartModel } from "../../models/cart.model.js";
import { OrderModel } from "../../models/order.model.js";
import { ProductModel } from "../../models/product.model.js";
import { StoreModel } from "../../models/store.model.js";
import { TransactionModel } from "../../models/transaction.model.js";
import { UserModel } from "../../models/user.model.js";
import { releaseStaleOnlineOrders } from "../payments/payments.service.js";

type CreateOrderInput = {
  name: string;
  phone: string;
  address: string;
  paymentMethod: "cod" | "stripe";
};

function mapOrder(o: Record<string, unknown>) {
  const items = ((o.items as Array<Record<string, unknown>>) ?? []).map((i) => ({
    ...i,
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

export async function createOrder(userId: string, input: CreateOrderInput) {
  await releaseStaleOnlineOrders(userId);

  const cart = await CartModel.findOne({ userId }).lean();
  if (!cart || cart.items.length === 0) {
    throw new AppError(400, "Your cart is empty.");
  }

  const productIds = cart.items.map((i) => i.productId);
  const products = await ProductModel.find({ _id: { $in: productIds } })
    .populate("storeId", "name isActive")
    .lean();
  const byId = new Map(products.map((p) => [String(p._id), p]));

  const store = await StoreModel.findById(cart.storeId, { name: 1, isActive: 1 }).lean();
  if (!store || !store.isActive) {
    throw new AppError(400, "This store is not available.");
  }

  for (const item of cart.items) {
    const product = byId.get(String(item.productId));
    if (!product || product.isDeleted) {
      throw new AppError(400, "Some items in your cart are no longer available. Please review your cart.");
    }
    const pStore = product.storeId as unknown as { isActive?: boolean };
    if (!pStore?.isActive) {
      throw new AppError(400, "Some items in your cart are no longer available. Please review your cart.");
    }
    if (product.stock <= 0) {
      throw new AppError(409, `${product.name} is out of stock.`, "OUT_OF_STOCK");
    }
    if (item.quantity > product.stock) {
      throw new AppError(409, `Only ${product.stock} left for ${product.name}.`, "INSUFFICIENT_STOCK");
    }
  }

  const orderItems = cart.items.map((item) => {
    const product = byId.get(String(item.productId))!;
    return {
      productId: product._id,
      name: product.name,
      image: product.image,
      unit: product.unit,
      price: product.effectivePrice,
      quantity: item.quantity,
    };
  });

  const totals = calculateTotals(
    cart.items.map((item) => {
      const product = byId.get(String(item.productId))!;
      return { price: product.price, effectivePrice: product.effectivePrice, quantity: item.quantity };
    }),
  );

  if (input.paymentMethod === "stripe" && toCents(totals.total) < 50) {
    throw new AppError(400, "Online payment requires a minimum total of $0.50.");
  }

  const isStripe = input.paymentMethod === "stripe";
  const session = await mongoose.startSession();
  let orderId = "";
  let orderNumber = "";
  try {
    await session.withTransaction(async () => {
      for (const item of orderItems) {
        const result = await ProductModel.updateOne(
          { _id: item.productId, isDeleted: false, stock: { $gte: item.quantity } },
          { $inc: { stock: -item.quantity } },
          { session },
        );
        if (result.modifiedCount === 0) {
          const fresh = await ProductModel.findById(item.productId, { name: 1, stock: 1 }).lean();
          const remaining = fresh?.stock ?? 0;
          throw new AppError(409, `${item.name} has only ${remaining} left in stock.`, "INSUFFICIENT_STOCK");
        }
      }

      let created = null;
      for (let attempt = 0; attempt < 5; attempt++) {
        orderNumber = makeOrderNumber();
        try {
          const [doc] = await OrderModel.create(
            [
              {
                orderNumber,
                customerId: userId,
                storeId: cart.storeId,
                storeName: store.name,
                items: orderItems,
                ...totals,
                delivery: { name: input.name, phone: input.phone, address: input.address },
                paymentMethod: input.paymentMethod,
                paymentStatus: "unpaid",
                awaitingPayment: isStripe,
                orderStatus: "pending",
                statusHistory: [{ status: "pending", at: new Date(), note: "Order placed" }],
                stockRestored: false,
                refundNeeded: false,
              },
            ],
            { session },
          );
          created = doc;
          break;
        } catch (err: unknown) {
          const code = (err as { code?: number }).code;
          if (code === 11000 && attempt < 4) continue;
          throw err;
        }
      }
      if (!created) throw new AppError(500, "Could not create order. Please try again.");

      if (!isStripe) {
        await CartModel.deleteOne({ userId }, { session });
      }

      orderId = String(created._id);
      orderNumber = created.orderNumber;
    });
  } finally {
    await session.endSession();
  }

  if (!isStripe) {
    return { orderId, orderNumber };
  }

  const user = await UserModel.findById(userId, { name: 1, email: 1 }).lean();
  const customerEmail = user?.email ?? undefined;
  const customerName = user?.name ?? input.name;

  try {
    const stripe = getStripe();
    const checkout = await stripe.checkout.sessions.create({
      mode: "payment",
      line_items: [
        ...orderItems.map((item) => ({
          price_data: {
            currency: "usd",
            unit_amount: toCents(item.price),
            product_data: {
              name: item.name,
              ...(item.image.startsWith("https://") ? { images: [item.image] } : {}),
            },
          },
          quantity: item.quantity,
        })),
        ...(totals.deliveryCharge > 0
          ? [
              {
                price_data: {
                  currency: "usd",
                  unit_amount: toCents(totals.deliveryCharge),
                  product_data: { name: "Delivery" },
                },
                quantity: 1,
              },
            ]
          : []),
      ],
      client_reference_id: orderId,
      ...(customerEmail ? { customer_email: customerEmail } : {}),
      metadata: { orderId, orderNumber },
      payment_intent_data: { metadata: { orderId, orderNumber } },
      expires_at: Math.floor(Date.now() / 1000) + 31 * 60,
      success_url: `${env.CLIENT_URL}/payment/success?order=${orderId}&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${env.CLIENT_URL}/payment/cancel?order=${orderId}`,
    });

    if (!checkout.url) {
      throw new Error("Missing checkout url");
    }

    await TransactionModel.create({
      tranId: checkout.id,
      orderId,
      orderNumber,
      customerId: userId,
      customerName,
      customerEmail: customerEmail ?? "",
      storeId: cart.storeId,
      amount: totals.total,
      currency: "usd",
      method: "stripe",
      status: "pending",
    });

    return { orderId, orderNumber, paymentUrl: checkout.url };
  } catch (err) {
    console.error("Stripe checkout creation failed", err);
    await cancelUnpaidStripeOrder(orderId);
    throw new AppError(502, "Could not start the payment. Please try again.");
  }
}

async function cancelUnpaidStripeOrder(orderId: string) {
  const dbSession = await mongoose.startSession();
  try {
    await dbSession.withTransaction(async () => {
      const order = await OrderModel.findById(orderId).session(dbSession);
      if (!order || !order.awaitingPayment || order.stockRestored) return;
      order.orderStatus = "cancelled";
      order.awaitingPayment = false;
      order.statusHistory.push({
        status: "cancelled",
        at: new Date(),
        note: "Payment could not be started",
      } as never);
      for (const item of order.items) {
        await ProductModel.updateOne(
          { _id: item.productId },
          { $inc: { stock: item.quantity } },
          { session: dbSession },
        );
      }
      order.stockRestored = true;
      await order.save({ session: dbSession });
    });
  } finally {
    await dbSession.endSession();
  }
}

export async function listMyOrders(
  userId: string,
  query: { page: number; limit: number; status?: string },
) {
  await releaseStaleOnlineOrders(userId);

  const filter: Record<string, unknown> = { customerId: userId };
  if (query.status) filter.orderStatus = query.status;

  const total = await OrderModel.countDocuments(filter);
  const totalPages = Math.max(1, Math.ceil(total / query.limit));
  const page = Math.min(query.page, totalPages);

  const orders = await OrderModel.find(filter)
    .sort({ createdAt: -1 })
    .skip((page - 1) * query.limit)
    .limit(query.limit)
    .lean();

  return {
    data: orders.map((o) => mapOrder(o as unknown as Record<string, unknown>)),
    meta: { page, limit: query.limit, total, totalPages },
  };
}

export async function getMyOrder(userId: string, orderId: string) {
  if (!mongoose.isValidObjectId(orderId)) throw new AppError(404, "Order not found.");
  const o = await OrderModel.findOne({ _id: orderId, customerId: userId }).lean();
  if (!o) throw new AppError(404, "Order not found.");
  return mapOrder(o as unknown as Record<string, unknown>);
}

export async function cancelMyOrder(userId: string, orderId: string) {
  if (!mongoose.isValidObjectId(orderId)) throw new AppError(404, "Order not found.");

  const dbSession = await mongoose.startSession();
  try {
    await dbSession.withTransaction(async () => {
      const order = await OrderModel.findOne({ _id: orderId, customerId: userId }).session(dbSession);
      if (!order) throw new AppError(404, "Order not found.");

      if (order.orderStatus !== "pending" && order.orderStatus !== "confirmed") {
        throw new AppError(400, "This order can no longer be cancelled.");
      }

      order.orderStatus = "cancelled";
      order.statusHistory.push({ status: "cancelled", at: new Date(), note: "Cancelled by customer" } as never);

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

      await order.save({ session: dbSession });
    });
    return getMyOrder(userId, orderId);
  } finally {
    await dbSession.endSession();
  }
}
