import { z } from "zod";

export const analyticsPointSchema = z.object({
  period: z.string().trim().min(1).max(20),
  value: z.number().finite().nonnegative(),
});

export const verifiedAnalyticsSnapshotSchema = z.object({
  period: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
  connections: z.number().int().nonnegative(),
  profileViews: z.number().int().nonnegative(),
  downloads: z.number().int().nonnegative(),
  engagements: z.number().int().nonnegative(),
});
export type VerifiedAnalyticsSnapshot = z.infer<
  typeof verifiedAnalyticsSnapshotSchema
>;

export const userAnalyticsAggregateSchema = z.object({
  profileViews: z.number().int().nonnegative().default(0),
  postEngagements: z.number().int().nonnegative().default(0),
  resourceDownloadsTotal: z.number().int().nonnegative().default(0),
  forumContributions: z.number().int().nonnegative().default(0),
  lessonsGeneratedTotal: z.number().int().nonnegative().default(0),
  followerGrowth: z.array(analyticsPointSchema).max(24).default([]),
  resourceDownloads: z.array(analyticsPointSchema).max(24).default([]),
  profileViewTrend: z.array(analyticsPointSchema).max(24).default([]),
  engagementTrend: z.array(analyticsPointSchema).max(24).default([]),
  verifiedMonthlySnapshots: z
    .array(verifiedAnalyticsSnapshotSchema)
    .max(24)
    .optional(),
});

export type UserAnalyticsAggregate = z.infer<
  typeof userAnalyticsAggregateSchema
>;
