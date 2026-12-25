import { describe, expect, it } from "vitest";
import { complimentaryChange, managementSchema } from "./management";

describe("administrator boundaries", () => {
  const free = { plan: "free", status: "free" };
  const granted = { plan: "plus", status: "active", complimentary: true };
  it("only allows a reversible complimentary change on a clean record", () => {
    expect(complimentaryChange(free, false)).toBe("grant");
    expect(complimentaryChange(granted, false)).toBe("remove");
    expect(complimentaryChange(undefined, false)).toBeNull();
    expect(complimentaryChange(free, true)).toBeNull();
    expect(
      complimentaryChange({ ...granted, complimentary: false }, false),
    ).toBeNull();
    for (const key of [
      "stripeCustomerId",
      "stripeSubscriptionId",
      "stripePriceId",
      "trialEndsAt",
      "currentPeriodEnd",
      "billingInterval",
      "cancelAtPeriodEnd",
    ]) {
      for (const record of [free, granted])
        expect(
          complimentaryChange({ ...record, [key]: "set" }, false),
        ).toBeNull();
    }
  });
  it("rejects arbitrary paths, roles, passwords and alternate reset destinations", () => {
    const reset = {
      action: "user.reset",
      uid: "teacher",
      reason: "Teacher request",
    };
    expect(managementSchema.safeParse(reset).success).toBe(true);
    for (const extra of [
      { uid: "a/b/c" },
      { email: "else@example.com" },
      { password: "chosen" },
      { reason: "" },
    ])
      expect(managementSchema.safeParse({ ...reset, ...extra }).success).toBe(
        false,
      );
    expect(
      managementSchema.safeParse({
        action: "user.create",
        displayName: "Teacher",
        email: "test@example.com",
        role: "platform_admin",
        reason: "Request",
      }).success,
    ).toBe(false);
  });
});
