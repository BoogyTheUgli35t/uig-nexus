import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import Stripe from "stripe";
import { handleStripeWebhook } from "./stripe-webhook.server";

// Synthetic fixtures only: no real Stripe account or secret is used.
const fixtureSecret = "whsec_unit_test_fixture_not_a_real_secret";
const fixtureStripe = new Stripe("sk_test_unit_test_fixture_not_a_real_key");
vi.mock("@/integrations/stripe/client.server", () => ({ getStripe: () => new Stripe("sk_test_unit_test_fixture_not_a_real_key") }));
function request(body: string, signature: string) {
  return new Request("https://example.test/api/public/stripe-webhook", { method: "POST", headers: { "stripe-signature": signature }, body });
}
describe("Stripe webhook boundary", () => {
  beforeEach(() => { vi.stubEnv("STRIPE_WEBHOOK_SECRET", fixtureSecret); vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_unit_test_fixture_not_a_real_key"); });
  afterEach(() => vi.unstubAllEnvs());
  it("rejects forged signatures", async () => {
    expect((await handleStripeWebhook(request("{}", "t=1,v1=forged"))).status).toBe(400);
  });
  it("rejects expired signed events", async () => {
    const body = JSON.stringify({ id: "evt_fixture", type: "product.created", livemode: false, data: { object: {} } });
    const signature = fixtureStripe.webhooks.generateTestHeaderString({ payload: body, secret: fixtureSecret, timestamp: 1 });
    expect((await handleStripeWebhook(request(body, signature))).status).toBe(400);
  });
  it("rejects live events at a test receiver", async () => {
    const body = JSON.stringify({ id: "evt_fixture", type: "product.created", livemode: true, data: { object: {} } });
    const signature = fixtureStripe.webhooks.generateTestHeaderString({ payload: body, secret: fixtureSecret });
    expect((await handleStripeWebhook(request(body, signature))).status).toBe(400);
  });
  it("acknowledges irrelevant valid events without granting access", async () => {
    const body = JSON.stringify({ id: "evt_fixture", type: "product.created", livemode: false, data: { object: {} } });
    const signature = fixtureStripe.webhooks.generateTestHeaderString({ payload: body, secret: fixtureSecret });
    expect((await handleStripeWebhook(request(body, signature))).status).toBe(200);
  });
  it("fails closed without the signing secret", async () => {
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", "");
    expect((await handleStripeWebhook(request("{}", ""))).status).toBe(503);
  });
});