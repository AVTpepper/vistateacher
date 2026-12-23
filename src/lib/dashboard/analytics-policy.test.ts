import { describe, expect, it } from "vitest";

import { projectAnalytics } from "./analytics-policy";

const aggregate = {
  profileViews: 120,
  postEngagements: 36,
  resourceDownloadsTotal: 48,
  forumContributions: 9,
  lessonsGeneratedTotal: 12,
  followerGrowth: [{ period: "Aug", value: 4 }],
  resourceDownloads: [{ period: "Aug", value: 8 }],
  profileViewTrend: [{ period: "Aug", value: 25 }],
  engagementTrend: [{ period: "Aug", value: 11 }],
};

describe("dashboard analytics projection", () => {
  it("keeps aggregate summaries available on Free without exposing series", () => {
    expect(projectAnalytics("free", aggregate)).toMatchObject({
      summary: { profileViews: 120, resourceDownloadsTotal: 48 },
      fullAnalytics: false,
      series: null,
    });
  });

  it("does not display unverified historic series for Plus", () => {
    expect(projectAnalytics("plus", aggregate)).toMatchObject({
      fullAnalytics: true,
      series: { followerGrowth: [], profileViewTrend: [] },
    });
  });
  it("uses only recorded monthly snapshots without filling missing months", () => {
    const result = projectAnalytics("plus", {
      ...aggregate,
      verifiedMonthlySnapshots: [
        {
          period: "2026-12",
          connections: 4,
          profileViews: 23,
          downloads: 5,
          engagements: 7,
        },
        {
          period: "2026-10",
          connections: 2,
          profileViews: 12,
          downloads: 3,
          engagements: 4,
        },
      ],
    });
    expect(result.series?.followerGrowth).toEqual([
      { period: "2026-10", value: 2 },
      { period: "2026-12", value: 4 },
    ]);
  });
});
