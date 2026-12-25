# Community and Plus launch follow-up

**Hold the joint launch.** This work builds on [Dot’s merged changes](https://github.com/AVTpepper/vistateacher/pull/7) at `e2e88e2`. Keep both plans together. No live checkout, provider request, deployment or production migration was performed in this review.

## What teachers will see

- Dashboard opens after ordinary sign-in. A requested destination or selected plan takes priority. Teachers can resume recently edited work, see remaining actions and their UTC reset, start a lesson, worksheet or discussion, share a resource and catch up with recent posts.
- Community includes three monthly AI actions. One lesson, a worksheet and one refinement use all three. Plus keeps the $9 monthly and $79 yearly prices. Twenty lessons and twenty worksheets leave ten of fifty actions for refinements. The annual plan saves $29. Both plans include manual editing, teaching packs and standard exports.
- The homepage keeps the classroom photo and founding teacher invitation. Signing in from a public educator profile returns to that educator. The navigation, billing links, help pages and teaching tools use consistent labels.
- Online status is off by default. Eligible Plus viewers can see the status of an educator who opts in. Blocking either way prevents visibility. Turning the option off clears the private timestamp.

## Before opening both plans

1. **Billing.** The checked-in App Hosting configuration selects Stripe test mode. Verify the target environment, both recurring USD price IDs, portal and webhook configuration. Reconcile checkout, subscription, receipt and entitlement for monthly and annual purchases. Include cancellation, renewal and failed-payment recovery. Browser checks intercept the checkout API before any charge.
2. **AI delivery.** The checked-in configuration does not supply `OPENAI_PROJECT_ID` or `OPENAI_BUDGET_EPOCH`. Verify runtime overrides and the matching audited budget record. The current model path has a cutoff in [spend.ts](../src/lib/ai/spend.ts). Validate the replacement, metering and representative lesson and worksheet quality before activation. Preserve reservations and spending controls. See the [provider handoff](launch-handoff-2026-12-23.md) and [release procedure](release.md).
3. **Access.** Compare current administrators with Firebase Auth claims. A stored profile role alone no longer grants administrator access. After a grant, sign in again to issue a fresh session. Check an active admin, a revoked admin and a regular teacher.
4. **Privacy.** Verify deployed rules and the private heartbeat path before cleaning old records. Use the procedure below. Recheck opt-in, opt-out and blocked viewers on the target environment.
5. **Final checks.** Confirm the final domain, classroom photo, verification and reset links, Google sign-in, support delivery, and both plan flows on real devices. Confirm that classroom exports do not include private keys or speaker notes in student materials.

## Cleaning legacy public timestamps

Run `pnpm exec tsx scripts/clean-public-presence.ts --project PROJECT_ID` from an authorized operator environment. The default run only counts public profiles with a legacy field. It logs counts and the target project, omitting identities and activity times.

After reviewing the count and project, the operator can append `--apply --confirm-project PROJECT_ID`. This removes only `users/{uid}.lastActiveAt`. It never copies values into private records and never changes sharing preferences. Each batch checks document versions. If a batch conflicts, inspect the cause and repeat the dry run before continuing. Previously completed batches need no rollback. Confirm a final count of zero. For local testing, use a loopback Firestore emulator and a `demo-` project.

## Verification scope

Local testing used the optimized Next.js build, demo Firebase services, mock AI and intercepted payment requests. Browser checks covered desktop Chromium, mobile Chrome emulation and selected mobile WebKit journeys. Selected accessibility scans and viewport tests are not a full accessibility audit. Local tests cannot establish the configuration or availability of live providers.
