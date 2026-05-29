import Razorpay from "razorpay";
import crypto from "crypto";

if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_SECRET) {
  console.warn(
    "[razorpay] RAZORPAY_KEY_ID or RAZORPAY_SECRET not set — payment features will not work"
  );
}

// Singleton Razorpay client — used server-side only
export const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID ?? "",
  key_secret: process.env.RAZORPAY_SECRET ?? "",
});

/** ₹9 listing fee in paise (Razorpay uses smallest currency unit) */
export const LISTING_FEE_PAISE = 900; // ₹9 = 900 paise
export const LISTING_FEE_INR = 9;

/**
 * Creates a Razorpay order for the ₹9 listing fee.
 * Returns the order ID that the frontend passes to the Razorpay checkout widget.
 */
export async function createListingFeeOrder(listingId: string): Promise<{
  orderId: string;
  amount: number;
  currency: string;
}> {
  const order = await razorpay.orders.create({
    amount: LISTING_FEE_PAISE,
    currency: "INR",
    receipt: `listing_fee_${listingId}`,
    notes: {
      type: "listing_fee",
      listingId,
    },
  });

  return {
    orderId: order.id,
    amount: LISTING_FEE_PAISE,
    currency: "INR",
  };
}

/**
 * Verifies the Razorpay payment signature (HMAC-SHA256).
 * Must be called server-side before activating the listing.
 * Throws if the signature is invalid.
 */
export function verifyPaymentSignature({
  orderId,
  paymentId,
  signature,
}: {
  orderId: string;
  paymentId: string;
  signature: string;
}): void {
  const secret = process.env.RAZORPAY_SECRET ?? "";
  const expected = crypto
    .createHmac("sha256", secret)
    .update(`${orderId}|${paymentId}`)
    .digest("hex");

  if (expected !== signature) {
    throw new Error("Payment signature verification failed — possible tampering detected");
  }
}
