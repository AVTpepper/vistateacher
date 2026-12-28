import type { NextRequest } from "next/server";
import { Resend } from "resend";
import { hasTrustedOrigin } from "@/lib/auth/request";
import { adminAuth, adminDb } from "@/lib/firebase/admin";
import { hrefWithReturnTo } from "@/lib/auth/return-to";
import { parsePlanIntent, planIntentHref } from "@/lib/billing/plan-intent";
import { sessionRequestSchema } from "@/schemas/auth";
import { createHash } from "node:crypto";

export async function POST(request: NextRequest) {
  const fail = (status: number) => new Response(null, { status });
  if (!hasTrustedOrigin(request)) return fail(403);
  const body = await request.json().catch(() => null);
  const parsed = sessionRequestSchema.safeParse(body);
  if (!parsed.success) return fail(400);
  const key = process.env.RESEND_API_KEY,
    from = process.env.RESEND_FROM_EMAIL;
  if (!key || !from) return fail(503);
  const token = await adminAuth()
    .verifyIdToken(parsed.data.idToken, true)
    .catch(() => null);
  if (
    !token?.email ||
    token.email_verified ||
    token.firebase.sign_in_provider !== "password"
  )
    return fail(403);
  try {
    const now = Date.now();
    const db = adminDb();
    const buckets = [token.email.toLowerCase(), "global"].map((id) =>
      db.doc(
        "verificationLimits/" + createHash("sha256").update(id).digest("hex"),
      ),
    );
    const allowed = await db.runTransaction(async (tx) => {
      const [recipient, total] = await tx.getAll(...buckets);
      const count = (d: typeof recipient) =>
        d.get("day") === Math.floor(now / 86400000)
          ? Number(d.get("count"))
          : 0;
      if (
        now - (recipient.get("last") ?? 0) < 60000 ||
        count(recipient) >= 5 ||
        count(total) >= 500
      )
        return false;
      for (const d of [recipient, total])
        tx.set(d.ref, {
          day: Math.floor(now / 86400000),
          last: now,
          count: count(d) + 1,
        });
      return true;
    });
    if (!allowed) return fail(429);
    const params = new URLSearchParams(
      typeof body.query === "string" ? body.query : "",
    );
    const path = hrefWithReturnTo(
      planIntentHref(
        "/verify-email",
        parsePlanIntent(
          params.get("plan") ?? undefined,
          params.get("interval") ?? undefined,
        ),
      ),
      params.get("returnTo"),
    );
    const link = await adminAuth().generateEmailVerificationLink(token.email, {
      url: new URL(
        path,
        process.env.NEXT_PUBLIC_APP_URL || "https://vistateacher.com",
      ).href,
    });
    const result = await new Resend(key).emails.send({
      from: "VistaTeacher <" + from + ">",
      to: token.email,
      subject: "Verify your email for VistaTeacher",
      text: [
        "Welcome to VistaTeacher!",
        "Open this link and select Complete verification:",
        link,
        "Return to your original tab and choose Check verification to finish your teaching profile.",
        "If you didn't sign up, ignore this email.",
      ].join("\n\n"),
    });
    return fail(result.error ? 503 : 204);
  } catch {
    return fail(503);
  }
}
