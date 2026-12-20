import Stripe from "stripe";
import { env } from "../config/env.js";
import { AppError } from "./errors.js";

let stripe: Stripe | null = null;

export function getStripe() {
  if (!env.STRIPE_SECRET_KEY) {
    throw new AppError(503, "Online payment is not configured");
  }
  if (!stripe) {
    stripe = new Stripe(env.STRIPE_SECRET_KEY);
  }
  return stripe;
}
