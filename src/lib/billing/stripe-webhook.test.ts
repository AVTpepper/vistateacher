// @vitest-environment node
import Stripe from "stripe";
import { afterEach, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

it.each(["TEST", "LIVE"])(
  "accepts only signed %s events from the matching mode",
  async (mode) => {
    const secret = "whsec_local_fixture";
    const key = mode === "LIVE" ? "rk_live_fixture" : "sk_test_fixture";
    vi.stubEnv("STRIPE_MODE", mode);
    vi.stubEnv("STRIPE_SECRET_KEY", key);
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", secret);
    const { getBillingProvider } = await import("./stripe-provider");
    const stripe = new Stripe(key);
    function receive(livemode: boolean, signingSecret = secret) {
      const payload = JSON.stringify({
        id: "evt_fixture",
        object: "event",
        type: "checkout.session.completed",
        created: Math.floor(Date.now() / 1000),
        livemode,
        data: {
          object: {
            id: "cs_fixture",
            mode: "subscription",
            payment_status: "paid",
            client_reference_id: "teacher",
            customer: "cus_fixture",
            subscription: "sub_fixture",
            metadata: { interval: "year" },
          },
        },
      });
      const signature = stripe.webhooks.generateTestHeaderString({
        payload,
        secret: signingSecret,
      });
      return getBillingProvider().constructWebhookEvent(payload, signature);
    }
    expect(receive(mode === "LIVE")).toMatchObject({ id: "evt_fixture" });
    expect(() => receive(mode !== "LIVE")).toThrow(/mode does not match/);
    expect(() => receive(mode === "LIVE", "whsec_wrong")).toThrow();
  },
);
