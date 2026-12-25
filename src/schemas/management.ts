import { z } from "zod";
import { profileUpdateSchema } from "@/schemas/profile";

export const siteControlsPath = "siteControls/current";
const uid = z.string().regex(/^[A-Za-z0-9_-]{1,128}$/);
const reason = z.string().trim().min(3).max(500);
export const managedProfile = profileUpdateSchema
  .pick({
    displayName: true,
    school: true,
    city: true,
    country: true,
    bio: true,
  })
  .strict();
export const managementSchema = z.discriminatedUnion("action", [
  z.strictObject({
    action: z.literal("site.pause"),
    control: z.enum(["signupsPaused", "aiPaused"]),
    paused: z.boolean(),
    reason,
  }),
  z.strictObject({
    action: z.literal("user.create"),
    displayName: managedProfile.shape.displayName,
    email: z.email().max(254),
    reason,
  }),
  z.strictObject({ action: z.literal("user.reset"), uid, reason }),
  z.strictObject({
    action: z.literal("user.edit"),
    uid,
    profile: managedProfile,
    reason,
  }),
  z.strictObject({
    action: z.literal("user.plus"),
    uid,
    grant: z.boolean(),
    reason,
  }),
]);
export type ManagementAction = z.infer<typeof managementSchema>;
export type ManagedProfile = z.infer<typeof managedProfile>;
export function complimentaryChange(
  data: FirebaseFirestore.DocumentData | undefined,
  checkout: boolean,
) {
  if (
    !data ||
    checkout ||
    data.stripeCustomerId ||
    data.stripeSubscriptionId ||
    data.stripePriceId ||
    data.billingInterval ||
    data.currentPeriodEnd ||
    data.trialEndsAt ||
    data.cancelAtPeriodEnd
  )
    return null;
  if (data.plan === "free" && data.status === "free" && !data.complimentary)
    return "grant";
  if (
    data.plan === "plus" &&
    data.status === "active" &&
    data.complimentary === true
  )
    return "remove";
  return null;
}
