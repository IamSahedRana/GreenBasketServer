export const hiddenUnpaidStripeFilter = {
  $nor: [{ paymentMethod: "stripe", paymentStatus: "unpaid" }],
};
