import type { Metadata } from "next";
import Link from "next/link";

import { AuthForm } from "@/features/auth/auth-form";
import { hrefWithReturnTo, safeReturnTo } from "@/lib/auth/return-to";
import { parsePlanIntent, planIntentHref } from "@/lib/billing/plan-intent";

export const metadata: Metadata = { title: "Reset password" };

export default async function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{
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
      <h1 className="font-serif text-3xl">Reset your password</h1>
      <p className="text-muted-foreground mt-2 mb-7 text-sm leading-6">
        We’ll send a secure reset link to your account email.
      </p>
      <AuthForm mode="reset" planIntent={planIntent} returnTo={returnTo} />
      <p className="mt-7 text-center text-sm">
        <Link
          className="text-primary font-bold hover:underline"
          href={hrefWithReturnTo(
            planIntentHref("/sign-in", planIntent),
            returnTo,
          )}
        >
          Back to sign in
        </Link>
      </p>
    </>
  );
}
