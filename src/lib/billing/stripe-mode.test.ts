import { describe, expect, it } from "vitest";

import { resolveStripeMode, resolveStripePublishableKey } from "./stripe-mode";

describe("Stripe mode", () => {
  it("accepts matching test and live secret keys", () => {
    expect(resolveStripeMode("TEST", "sk_test_example")).toBe("TEST");
    expect(resolveStripeMode("LIVE", "sk_live_example")).toBe("LIVE");
    expect(resolveStripeMode("LIVE", "rk_live_example")).toBe("LIVE");
    expect(resolveStripeMode("TEST", "rk_test_example")).toBe("TEST");
  });

  it("defaults to the safer test mode", () => {
    expect(resolveStripeMode(undefined, "sk_test_example")).toBe("TEST");
  });

  it("rejects mode and key mismatches", () => {
    expect(() => resolveStripeMode("LIVE", "sk_test_example")).toThrow(
      "STRIPE_MODE=LIVE requires a matching server key.",
    );
    expect(() => resolveStripeMode("TEST", "sk_live_example")).toThrow(
      "STRIPE_MODE=TEST requires a matching server key.",
    );
  });

  it("rejects cross-mode restricted keys and non-secret values", () => {
    expect(() => resolveStripeMode("LIVE", "rk_test_example")).toThrow();
    expect(() => resolveStripeMode(undefined, "rk_live_example")).toThrow();
    for (const key of [
      "pk_live_example",
      "mk_example",
      "rk_live_",
      undefined,
    ]) {
      expect(() => resolveStripeMode("LIVE", key)).toThrow();
    }
  });

  it("requires a publishable key from the configured mode", () => {
    expect(resolveStripePublishableKey("TEST", "pk_test_example")).toBe(
      "pk_test_example",
    );
    expect(() =>
      resolveStripePublishableKey("LIVE", "pk_test_example"),
    ).toThrow("STRIPE_MODE=LIVE requires a pk_live_ key.");
  });
});
