import { z } from "zod";

export const stripeModeSchema = z.enum(["TEST", "LIVE"]);
export const stripeServerKeySchema = z
  .string()
  .regex(/^[sr]k_(test|live)_\S+$/);

export type StripeMode = z.infer<typeof stripeModeSchema>;

export function resolveStripeMode(
  value: string | undefined,
  secretKey: string | undefined,
): StripeMode {
  const mode = stripeModeSchema.parse(value ?? "TEST");
  const parsed = stripeServerKeySchema.safeParse(secretKey);
  if (!parsed.success || parsed.data.split("_")[1] !== mode.toLowerCase()) {
    throw new Error(`STRIPE_MODE=${mode} requires a matching server key.`);
  }

  return mode;
}

export function resolveStripePublishableKey(
  mode: StripeMode,
  publishableKey: string | undefined,
): string {
  const expectedPrefix = mode === "TEST" ? "pk_test_" : "pk_live_";

  if (!publishableKey?.startsWith(expectedPrefix)) {
    throw new Error(`STRIPE_MODE=${mode} requires a ${expectedPrefix} key.`);
  }

  return publishableKey;
}
