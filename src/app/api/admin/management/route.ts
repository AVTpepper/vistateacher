import { NextResponse, type NextRequest } from "next/server";
import { hasTrustedOrigin } from "@/lib/auth/request";
import { getPlatformAdminRouteAccount } from "@/lib/admin/auth";
import { manage } from "@/lib/admin/management";
import { AdminActionError } from "@/lib/admin/server";
import { managementSchema } from "@/schemas/management";
export async function POST(request: NextRequest) {
  const fail = (error: string, status: number) =>
    NextResponse.json({ error }, { status });
  if (!hasTrustedOrigin(request)) return fail("Invalid request origin.", 403);
  const actor = await getPlatformAdminRouteAccount(request);
  if (!actor) return fail("Administrator access required.", 403);
  const parsed = managementSchema.safeParse(
    await request.json().catch(() => null),
  );
  if (!parsed.success)
    return fail(
      "Check the fields and enter a reason of at least three characters.",
      400,
    );
  try {
    return NextResponse.json({ message: await manage(actor, parsed.data) });
  } catch (e) {
    if (e instanceof AdminActionError)
      return fail(
        e.code === "conflict"
          ? "Refresh and check the site settings, billing or checkout status."
          : "This account is protected or does not support this action.",
        409,
      );
    if (
      e &&
      typeof e === "object" &&
      "code" in e &&
      e.code === "auth/email-already-exists"
    )
      return fail(
        "That email already has an account. Use Forgot password if setup is incomplete.",
        409,
      );
    return fail(
      "Unable to complete the request. Check the account before retrying.",
      503,
    );
  }
}
