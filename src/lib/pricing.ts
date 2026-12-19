import { fromCents, toCents } from "./money.js";

type LineItem = {
  price: number;
  effectivePrice: number;
  quantity: number;
};

export function calculateTotals(items: LineItem[]) {
  let subtotalCents = 0;
  let discountCents = 0;

  for (const item of items) {
    const priceCents = toCents(item.price);
    const effectiveCents = toCents(item.effectivePrice);
    subtotalCents += effectiveCents * item.quantity;
    discountCents += (priceCents - effectiveCents) * item.quantity;
  }

  const deliveryChargeCents = subtotalCents >= 5000 || subtotalCents === 0 ? 0 : 300;
  const totalCents = subtotalCents + deliveryChargeCents;

  return {
    subtotal: fromCents(subtotalCents),
    discount: fromCents(discountCents),
    deliveryCharge: fromCents(deliveryChargeCents),
    total: fromCents(totalCents),
  };
}
