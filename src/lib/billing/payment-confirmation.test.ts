// @vitest-environment node
import { beforeEach, expect, it, vi } from "vitest";
import Stripe from "stripe";
import { createMemoryFirestore } from "../../../tests/memory-firestore";
import { POST } from "@/app/api/billing/webhook/route";
import { getBillingState } from "./server";

const db = createMemoryFirestore();
const deliver = vi.fn(async (email: { text: string }) => ({
  data: { id: "local", text: email.text },
  error: null,
}));
vi.mock("@/lib/firebase/admin", () => ({
  adminDb: () => db,
  adminAuth: () => ({
    getUser: async () => ({ email: "teacher@example.invalid" }),
  }),
}));
vi.mock("resend", () => ({
  Resend: class {
    emails = { send: deliver };
  },
}));
const secret = "whsec_test_fixture",
  stripe = new Stripe("sk_test_fixture");
beforeEach(() => {
  db.documents.clear();
  deliver.mockClear();
  db.documents.set("subscriptions/teacher", { plan: "free", status: "free" });
  vi.stubEnv("STRIPE_MODE", "TEST");
  vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_fixture");
  vi.stubEnv("STRIPE_WEBHOOK_SECRET", secret);
  vi.stubEnv("RESEND_API_KEY", "local");
  vi.stubEnv("RESEND_FROM_EMAIL", "local@example.invalid");
});
const metadata = { uid: "teacher", interval: "month" },
  customer = "cus_fixture",
  subscription = "sub_fixture";
const session = {
  mode: "subscription",
  customer,
  subscription,
  metadata,
  status: "complete",
};
const sub = {
  id: subscription,
  metadata,
  customer,
  status: "active",
  cancel_at_period_end: false,
  items: {
    data: [
      {
        price: { id: "price_fixture", recurring: { interval: "month" } },
        current_period_end: 2000000000,
      },
    ],
  },
};
const invoice = {
  id: "in_fixture",
  customer,
  parent: { subscription_details: { subscription, metadata } },
  customer_email: "teacher@example.invalid",
  amount_paid: 900,
  currency: "usd",
  hosted_invoice_url: "https://invoice.example.invalid/receipt",
};
async function receive(type: string, object: object, created = 1700000000) {
  const payload = JSON.stringify({
    id: type + "_" + created,
    type,
    created,
    livemode: false,
    data: { object },
  });
  const signature = stripe.webhooks.generateTestHeaderString({
    payload,
    secret,
  });
  const result = await POST(
    new Request("https://example.invalid/webhook", {
      method: "POST",
      body: payload,
      headers: { "stripe-signature": signature },
    }),
  );
  expect(result.status).toBe(200);
}
it("keeps an unpaid Checkout and an unconfirmed active subscription on Community", async () => {
  await receive("checkout.session.completed", {
    ...session,
    payment_status: "unpaid",
  });
  expect((await getBillingState("teacher")).effectivePlan).toBe("free");
  await receive("customer.subscription.created", sub);
  await receive("invoice.payment_failed", { ...invoice, amount_due: 900 });
  expect(await getBillingState("teacher")).toMatchObject({
    effectivePlan: "free",
    canCheckout: false,
  });
  expect(deliver.mock.calls[0][0].text).not.toContain("Plus remains available");
  await receive("invoice.paid", invoice, 1700000010);
  expect((await getBillingState("teacher")).effectivePlan).toBe("plus");
});
it("handles an invoice before the subscription, duplicate delivery, cancellation and late events", async () => {
  await receive("invoice.paid", invoice);
  await receive("invoice.paid", invoice);
  expect(deliver).toHaveBeenCalledTimes(1);
  expect(deliver.mock.calls[0][0].text).toContain("$9.00");
  expect(deliver.mock.calls[0][0].text).toContain(invoice.hosted_invoice_url);
  await receive("customer.subscription.created", sub);
  expect((await getBillingState("teacher")).effectivePlan).toBe("plus");
  await receive(
    "customer.subscription.updated",
    { ...sub, cancel_at_period_end: true },
    1700000001,
  );
  await receive("checkout.session.completed", {
    ...session,
    payment_status: "paid",
  });
  expect(await getBillingState("teacher")).toMatchObject({
    effectivePlan: "plus",
    cancelAtPeriodEnd: true,
  });
  expect(
    (await getBillingState("teacher", new Date(2000000001000))).effectivePlan,
  ).toBe("free");
  await receive(
    "customer.subscription.deleted",
    { ...sub, status: "canceled" },
    1700000002,
  );
  await receive(
    "checkout.session.async_payment_succeeded",
    { ...session, payment_status: "paid" },
    1700000003,
  );
  expect((await getBillingState("teacher")).effectivePlan).toBe("free");
});
it("allows delayed success for the matching subscription only", async () => {
  await receive("customer.subscription.created", sub);
  await receive("invoice.paid", {
    ...invoice,
    parent: { subscription_details: { subscription: "sub_old", metadata } },
  });
  expect((await getBillingState("teacher")).effectivePlan).toBe("free");
  await receive("checkout.session.async_payment_succeeded", {
    ...session,
    payment_status: "paid",
  });
  expect((await getBillingState("teacher")).effectivePlan).toBe("plus");
});
