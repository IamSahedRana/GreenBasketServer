import type { Request, Response } from "express";
import { z } from "zod";
import { env } from "../../config/env.js";
import { AppError } from "../../lib/errors.js";
import { ok } from "../../lib/respond.js";
import { getStripe } from "../../lib/stripe.js";
import { OrderModel } from "../../models/order.model.js";
import { TransactionModel } from "../../models/transaction.model.js";
import { expireStripeSession, failSession, mapOrder, settleSession } from "./payments.service.js";

const confirmSchema = z.object({ session_id: z.string().min(1) });

export async function confirm(req: Request, res: Response) {
  const parsed = confirmSchema.safeParse(req.query);
  if (!parsed.success) throw new AppError(400, "session_id is required.");
  const sessionId = parsed.data.session_id;

  const tx = await TransactionModel.findOne({ tranId: sessionId }).lean();
  if (!tx || String(tx.customerId) !== req.user!.id) {
    throw new AppError(404, "Payment record not found.");
  }

  const result = await settleSession(sessionId);
  if (result.status === "expired") {
    await failSession(sessionId, "expired");
    const order = await OrderModel.findById(tx.orderId).lean();
    return ok(res, { status: "failed", order: order ? mapOrder(order as unknown as Record<string, unknown>) : result.order });
  }

  if (result.status === "pending") {
    return ok(res, { status: "pending", order: result.order });
  }

  return ok(res, { status: "paid", order: result.order });
}

export async function abandon(req: Request, res: Response) {
  const orderId = req.params.orderId as string;
  const tx = await TransactionModel.findOne({
    orderId,
    customerId: req.user!.id,
    method: "stripe",
  }).lean();
  if (!tx) throw new AppError(404, "Payment record not found.");

  const order = await OrderModel.findOne({ _id: orderId, customerId: req.user!.id }).lean();
  if (!order) throw new AppError(404, "Order not found.");
  if (!order.awaitingPayment) {
    return ok(res, { status: order.orderStatus === "cancelled" ? "cancelled" : "ok" });
  }

  await expireStripeSession(tx.tranId);
  await failSession(tx.tranId, "cancelled");
  return ok(res, { status: "cancelled" });
}

export async function webhook(req: Request, res: Response) {
  const signature = req.headers["stripe-signature"];
  if (typeof signature !== "string") {
    return res.status(400).json({ success: false, message: "Missing stripe signature." });
  }
  if (!env.STRIPE_WEBHOOK_SECRET) {
    return res.status(503).json({ success: false, message: "Online payment is not configured" });
  }

  const stripe = getStripe();
  let event;
  try {
    event = stripe.webhooks.constructEvent(req.body as Buffer, signature, env.STRIPE_WEBHOOK_SECRET);
  } catch {
    return res.status(400).json({ success: false, message: "Invalid signature." });
  }

  try {
    switch (event.type) {
      case "checkout.session.completed":
      case "checkout.session.async_payment_succeeded": {
        const session = event.data.object;
        if (session.payment_status === "paid") {
          await settleSession(session.id);
        }
        break;
      }
      case "checkout.session.async_payment_failed": {
        const session = event.data.object;
        await failSession(session.id, "failed");
        break;
      }
      case "checkout.session.expired": {
        const session = event.data.object;
        await failSession(session.id, "expired");
        break;
      }
      default:
        break;
    }
  } catch (err) {
    console.error("Stripe webhook handler error", event.type, err);
    return res.status(500).json({ success: false, message: "Webhook handling failed." });
  }

  return res.status(200).json({ received: true });
}
