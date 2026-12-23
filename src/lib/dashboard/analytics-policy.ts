import type { UserAnalyticsAggregate } from "@/schemas/dashboard";
import type { Plan } from "@/types/models";

export interface AnalyticsView {
  summary: Pick<
    UserAnalyticsAggregate,
    | "profileViews"
    | "postEngagements"
    | "resourceDownloadsTotal"
    | "forumContributions"
    | "lessonsGeneratedTotal"
  >;
  fullAnalytics: boolean;
  series: Pick<
    UserAnalyticsAggregate,
    | "followerGrowth"
    | "resourceDownloads"
    | "profileViewTrend"
    | "engagementTrend"
  > | null;
}

export function projectAnalytics(
  plan: Plan,
  aggregate: UserAnalyticsAggregate,
): AnalyticsView {
  const summary = {
    profileViews: aggregate.profileViews,
    postEngagements: aggregate.postEngagements,
    resourceDownloadsTotal: aggregate.resourceDownloadsTotal,
    forumContributions: aggregate.forumContributions,
    lessonsGeneratedTotal: aggregate.lessonsGeneratedTotal,
  };
  if (plan === "free") return { summary, fullAnalytics: false, series: null };
  // Legacy series lack provenance. Do not mix samples or invent missing months.
  const snapshots = aggregate.verifiedMonthlySnapshots ?? [];
  const sorted = [...snapshots].sort((a, b) =>
    a.period.localeCompare(b.period),
  );
  const points = (
    key: "connections" | "profileViews" | "downloads" | "engagements",
  ) =>
    sorted.map((snapshot) => ({
      period: snapshot.period,
      value: snapshot[key],
    }));
  return {
    summary,
    fullAnalytics: true,
    series: {
      followerGrowth: points("connections"),
      resourceDownloads: points("downloads"),
      profileViewTrend: points("profileViews"),
      engagementTrend: points("engagements"),
    },
  };
}
