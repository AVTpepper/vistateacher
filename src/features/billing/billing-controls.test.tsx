import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { BillingControls, type BillingView } from "./billing-controls";

const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
const billing: BillingView = {
  effectivePlan: "free",
  lifecycle: "free",
  billingInterval: null,
  currentPeriodEnd: null,
  cancelAtPeriodEnd: false,
  trialEndsAt: null,
  canStartTrial: false,
  canCheckout: true,
  canManageBilling: false,
};
describe("billing interval", () => {
  it("uses the current pricing selection after navigation without a conflicting selector", async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <BillingControls billing={billing} compact preferredInterval="month" />,
    );
    rerender(
      <BillingControls billing={billing} compact preferredInterval="year" />,
    );
    expect(
      screen.queryByRole("button", { name: "$9 USD monthly" }),
    ).not.toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: "Choose Plus · $79 USD yearly" }),
    );
    expect(push).toHaveBeenLastCalledWith(
      "/settings/billing/checkout?interval=year",
    );
  });
  it("retains a single editable interval for settings", async () => {
    const user = userEvent.setup();
    render(<BillingControls billing={billing} preferredInterval="year" />);
    await user.click(screen.getByRole("button", { name: "$9 USD monthly" }));
    await user.click(
      screen.getByRole("button", { name: "Choose Plus · $9 USD monthly" }),
    );
    expect(push).toHaveBeenLastCalledWith(
      "/settings/billing/checkout?interval=month",
    );
  });
});
