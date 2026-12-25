import { PLAN_ENTITLEMENTS } from "@/lib/entitlements/plan-entitlements";

export const PLAN_COPY = {
  communityConnections: "Unlimited connections",
  communityMessages: "Unlimited messaging, with anti-spam protections",
  communityLessons: `${PLAN_ENTITLEMENTS.free.aiLessonsPerMonth} AI actions per month for lessons, worksheets or regeneration`,
  communityExports: "Unlimited standard PDF and Word exports",
  plusGenerations: `${PLAN_ENTITLEMENTS.plus.aiLessonsPerMonth} AI actions per month for lessons, worksheets or regeneration`,
  communityExample: "Try a lesson, a matching worksheet and one AI refinement.",
  plusExample:
    "For example, create 20 lessons and 20 worksheets, with 10 AI refinements left.",
  communityPromise:
    "Meet fellow educators, exchange resources, and share your expertise.",
  plusPromise: "Prepare lessons and worksheets throughout the month.",
} as const;
