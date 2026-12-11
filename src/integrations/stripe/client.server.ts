import Stripe from "stripe";

export function getStripe(): Stripe {
  const key = process.env["STRIPE_SECRET_KEY"];
  if (!key) throw new Error("Payments are not configured yet.");
  return new Stripe(key, { apiVersion: "2026-03-25.dahlia" as Stripe.StripeConfig["apiVersion"], httpClient: Stripe.createFetchHttpClient() });
}
export function isStripeConfigured() { return Boolean(process.env["STRIPE_SECRET_KEY"]); }
