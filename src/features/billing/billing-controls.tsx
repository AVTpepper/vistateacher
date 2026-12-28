"use client";
import { plusPriceLabel } from "@/lib/billing/pricing";

import { CreditCard, LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { BillingInterval } from "@/schemas/billing";

export interface BillingView {
  effectivePlan: "free" | "plus";
  lifecycle:
    | "free"
    | "complimentary"
    | "vista_trial"
    | "active"
    | "trialing"
    | "past_due"
    | "unpaid"
    | "paused"
    | "canceled"
    | "incomplete"
    | "incomplete_expired";
  billingInterval: BillingInterval | null;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  trialEndsAt: string | null;
  canStartTrial: boolean;
  canCheckout: boolean;
  canManageBilling: boolean;
}

function formattedDate(value: string | null): string | null {
  if (!value) return null;
  return new Intl.DateTimeFormat("en", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(value));
}

export function BillingControls({
  billing,
  compact = false,
  preferredInterval,
}: {
  billing: BillingView;
  compact?: boolean;
  preferredInterval?: BillingInterval;
}) {
  const router = useRouter();
  const [localInterval, setInterval] = useState<BillingInterval>(
    preferredInterval ?? billing.billingInterval ?? "month",
  );
  // Pricing owns the interval through its URL; do not retain stale local state.
  const interval = compact ? (preferredInterval ?? "month") : localInterval;
  const [pending, setPending] = useState<"checkout" | "portal" | null>(null);

  async function action(kind: "checkout" | "portal"): Promise<void> {
    if (kind === "checkout") {
      setPending(kind);
      router.push(`/settings/billing/checkout?interval=${interval}`);
      return;
    }

    setPending(kind);
    router.push("/settings/billing/manage");
  }

  const periodEnd = formattedDate(billing.currentPeriodEnd);
  const trialEnd = formattedDate(billing.trialEndsAt);

  return (
    <div className={cn("space-y-4", compact && "mt-7")}>
      <LifecycleMessage
        billing={billing}
        periodEnd={periodEnd}
        trialEnd={trialEnd}
      />

      {billing.canCheckout && !compact && (
        <div
          className="bg-muted grid grid-cols-2 gap-1 rounded-lg p-1"
          aria-label="Billing interval"
        >
          {(["month", "year"] as const).map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={interval === value}
              onClick={() => setInterval(value)}
              className={cn(
                "h-11 rounded-xl text-sm font-bold transition-colors",
                interval === value
                  ? "bg-card text-primary shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {plusPriceLabel(value)}
            </button>
          ))}
        </div>
      )}

      <div className={cn("flex flex-wrap gap-2", compact && "flex-col")}>
        {billing.canCheckout && (
          <p className="text-muted-foreground w-full text-sm">
            Prices are in USD. Stripe may offer local currency at checkout.
          </p>
        )}
        {billing.canCheckout && (
          <Button
            className={cn(compact && "w-full")}
            size={compact ? "lg" : "default"}
            disabled={pending !== null}
            onClick={() => action("checkout")}
          >
            {pending === "checkout" ? (
              <LoaderCircle className="animate-spin" />
            ) : (
              <CreditCard />
            )}
            Choose Plus · {plusPriceLabel(interval)}
          </Button>
        )}
        {billing.canManageBilling && (
          <Button
            className={cn(compact && "w-full")}
            variant="outline"
            size={compact ? "lg" : "default"}
            disabled={pending !== null}
            onClick={() => action("portal")}
          >
            {pending === "portal" ? (
              <LoaderCircle className="animate-spin" />
            ) : (
              <CreditCard />
            )}
            Manage billing
          </Button>
        )}
      </div>
    </div>
  );
}

function LifecycleMessage({
  billing,
  periodEnd,
  trialEnd,
}: {
  billing: BillingView;
  periodEnd: string | null;
  trialEnd: string | null;
}) {
  const messages: Record<BillingView["lifecycle"], string> = {
    free: "You are using VistaTeacher Community. Your membership fee is $0.",
    complimentary: "Your Plus access is complimentary. You won’t be charged.",
    vista_trial: `Your temporary Plus access is active${trialEnd ? ` through ${trialEnd}` : ""}.`,
    active: billing.cancelAtPeriodEnd
      ? `Your Plus access continues${periodEnd ? ` through ${periodEnd}` : " until the billing period ends"}.`
      : `Your Plus membership is active${periodEnd ? ` and renews on ${periodEnd}` : ""}.`,
    trialing: `Your Plus membership is active${periodEnd ? ` through ${periodEnd}` : ""}.`,
    past_due:
      "Your latest payment needs attention. Update it in the billing portal.",
    unpaid:
      "Payment could not be recovered. Update your payment method to restore Plus.",
    paused: "Your Plus membership is paused. Manage billing to restore access.",
    canceled:
      "Your paid membership has ended. You can choose Plus again at any time.",
    incomplete:
      "Your Plus setup is incomplete. Resume checkout or manage billing.",
    incomplete_expired:
      "Your previous checkout expired. You can choose Plus again when you’re ready.",
  };
  return (
    <p
      className={cn(
        "text-sm leading-6 font-semibold",
        ["past_due", "unpaid", "paused", "incomplete"].includes(
          billing.lifecycle,
        ) && "text-destructive",
      )}
    >
      {messages[billing.lifecycle]}
    </p>
  );
}
