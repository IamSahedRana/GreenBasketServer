import mongoose from "mongoose";
import { AppError } from "../../lib/errors.js";
import { makeOrderNumber } from "../../lib/order-number.js";
import { fromCents, toCents } from "../../lib/money.js";
import { calculateTotals } from "../../lib/pricing.js";
import { CartModel } from "../../models/cart.model.js";
import { OrderModel } from "../../models/order.model.js";
import { ProductModel } from "../../models/product.model.js";
import { StoreModel } from "../../models/store.model.js";

type CreateOrderInput = {
  name: string;
  phone: string;
  address: string;
  paymentMethod: "cod" | "stripe";
};

export async function createOrder(userId: string, input: CreateOrderInput) {
  if (input.paymentMethod === "stripe") {
    throw new AppError(400, "Online payment is coming soon");
  }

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

  // Validate all items are purchasable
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

  const session = await mongoose.startSession();
  try {
    let orderId = "";
    let orderNumber = "";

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

      // create order with unique orderNumber retry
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
                awaitingPayment: false,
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

      await CartModel.deleteOne({ userId }, { session });
      orderId = String(created._id);
      orderNumber = created.orderNumber;
    });

    return { orderId, orderNumber };
  } finally {
    await session.endSession();
  }
}

export async function listMyOrders(
  userId: string,
  query: { page: number; limit: number; status?: string },
) {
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

  const data = orders.map((o) => ({
    _id: o._id,
    orderNumber: o.orderNumber,
    store: { _id: o.storeId, name: o.storeName },
    items: o.items.map((i) => ({ ...i, lineTotal: fromCents(toCents(i.price) * i.quantity) })),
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
  }));

  return { data, meta: { page, limit: query.limit, total, totalPages } };
}

export async function getMyOrder(userId: string, orderId: string) {
  if (!mongoose.isValidObjectId(orderId)) throw new AppError(404, "Order not found.");
  const o = await OrderModel.findOne({ _id: orderId, customerId: userId }).lean();
  if (!o) throw new AppError(404, "Order not found.");
  return {
    _id: o._id,
    orderNumber: o.orderNumber,
    store: { _id: o.storeId, name: o.storeName },
    items: o.items.map((i) => ({ ...i, lineTotal: fromCents(toCents(i.price) * i.quantity) })),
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

export async function cancelMyOrder(userId: string, orderId: string) {
  if (!mongoose.isValidObjectId(orderId)) throw new AppError(404, "Order not found.");

  const session = await mongoose.startSession();
  try {
    let result: Awaited<ReturnType<typeof getMyOrder>> | null = null;
    await session.withTransaction(async () => {
      const order = await OrderModel.findOne({ _id: orderId, customerId: userId }).session(session);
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
            { session },
          );
        }
        order.stockRestored = true;
      }

      if (order.paymentStatus === "paid") {
        order.refundNeeded = true;
      }

      await order.save({ session });
      result = {
        _id: order._id,
        orderNumber: order.orderNumber,
        store: { _id: order.storeId, name: order.storeName },
        items: order.items.map((i) => ({ ...i, lineTotal: fromCents(toCents(i.price) * i.quantity) })),
        subtotal: order.subtotal,
        discount: order.discount,
        deliveryCharge: order.deliveryCharge,
        total: order.total,
        delivery: order.delivery,
        paymentMethod: order.paymentMethod,
        paymentStatus: order.paymentStatus,
        orderStatus: order.orderStatus,
        statusHistory: order.statusHistory,
        refundNeeded: order.refundNeeded,
        createdAt: order.createdAt,
      } as Awaited<ReturnType<typeof getMyOrder>>;
    });
    return result!;
  } finally {
    await session.endSession();
  }
}





