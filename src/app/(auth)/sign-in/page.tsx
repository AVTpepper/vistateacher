import type { Metadata } from "next";
import Link from "next/link";

import { plusPriceLabel } from "@/lib/billing/pricing";
import { AuthForm } from "@/features/auth/auth-form";
import { hrefWithReturnTo, safeReturnTo } from "@/lib/auth/return-to";
import { parsePlanIntent, planIntentHref } from "@/lib/billing/plan-intent";

export const metadata: Metadata = { title: "Sign in" };

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{
    error?: string;
    plan?: string | string[];
    interval?: string | string[];
    returnTo?: string | string[];
  }>;
}) {
  const params = await searchParams;
  const planIntent = parsePlanIntent(params.plan, params.interval);
  const returnTo = safeReturnTo(
    Array.isArray(params.returnTo) ? params.returnTo[0] : params.returnTo,
  );
  return (
    <>
      <h1 className="font-serif text-3xl">Welcome back</h1>
      <p className="text-muted-foreground mt-2 mb-7 text-sm">
        {planIntent
          ? "Sign in to continue with VistaTeacher Plus."
          : "Sign in to your educator community."}
      </p>
      {params.error === "account-unavailable" && (
        <p role="alert" className="bg-muted mb-5 rounded-xl p-4 text-sm">
          This account is unavailable.{" "}
          <Link className="font-bold underline" href="/help#contact">
            Contact support
          </Link>{" "}
          if you need help accessing your account.
        </p>
      )}
      {planIntent && (
        <p className="bg-muted mb-5 rounded-xl p-3 text-sm">
          <strong>Plus · {plusPriceLabel(planIntent.interval)}</strong>
          <br />
          You can review your selection before paying. Renewal is automatic
          until canceled.
        </p>
      )}
      <AuthForm mode="sign-in" planIntent={planIntent} returnTo={returnTo} />
      <p className="text-muted-foreground mt-7 text-center text-sm">
        New to VistaTeacher?{" "}
        <Link
          className="text-primary font-bold hover:underline"
          href={hrefWithReturnTo(
            planIntentHref("/sign-up", planIntent),
            returnTo,
          )}
        >
          Create an account
        </Link>
      </p>
    </>
  );
}
