import "server-only";

import { Timestamp } from "firebase-admin/firestore";

import {
  PLAN_ENTITLEMENTS,
  resolveEffectivePlan,
} from "@/lib/entitlements/plan-entitlements";
import { getFeedPage, type FeedPost } from "@/lib/feed/server";
import { adminDb } from "@/lib/firebase/admin";
import { getUnreadNotificationCount } from "@/lib/messages/server";
import { getForumPage, type ForumThreadSummary } from "@/lib/forum/server";
import {
  projectAnalytics,
  type AnalyticsView,
} from "@/lib/dashboard/analytics-policy";
import {
  getNetworkList,
  type EducatorDiscoveryResult,
} from "@/lib/network/server";
import {
  listIncompleteResources,
  listOwnedResources,
  listResources,
  type ResourceSummary,
} from "@/lib/resources/server";
import {
  userAnalyticsAggregateSchema,
  type VerifiedAnalyticsSnapshot,
} from "@/schemas/dashboard";
import { profileDocumentSchema } from "@/schemas/profile";
import type {
  Plan,
  SubscriptionRecord,
  SubscriptionStatus,
  UserRole,
} from "@/types/models";

export interface DashboardQuota {
  label: string;
  used: number;
  limit: number | null;
  period: "day" | "month" | "total";
  href: string;
}

export interface DashboardActionItem {
  id: string;
  title: string;
  detail: string;
  href: string;
  kind:
    | "resource-draft"
    | "lesson-draft"
    | "worksheet-draft"
    | "notification"
    | "resource-tip"
    | "profile-tip"
    | "billing";
}

export interface DashboardData {
  viewer: {
    uid: string;
    firstName: string;
    firstDay?: boolean;
    displayName: string;
    photoURL: string | null;
    subjects: string[];
    gradeLevel: string;
    connectionCount: number;
    resourceCount: number;
    postCount: number;
  };
  plan: Plan;
  resetsAt: string;
  subscription: {
    status: SubscriptionStatus;
    currentPeriodEnd: string | null;
    trialEndsAt: string | null;
    cancelAtPeriodEnd: boolean;
  };
  analytics: AnalyticsView;
  quotas: DashboardQuota[];
  recommendations: {
    educators: EducatorDiscoveryResult[];
    resources: ResourceSummary[];
    posts: FeedPost[];
    discussions: ForumThreadSummary[];
  };
  topResources: ResourceSummary[];
  actionItems: DashboardActionItem[];
}

function number(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.max(0, Math.trunc(value))
    : 0;
}

function date(value: unknown): Date | null {
  return value instanceof Timestamp ? value.toDate() : null;
}

function subscriptionRecord(
  data: FirebaseFirestore.DocumentData | undefined,
): SubscriptionRecord | null {
  if (!data) return null;
  return {
    plan: data.plan === "plus" ? "plus" : "free",
    status: String(data.status ?? "free") as SubscriptionStatus,
    stripeCustomerId:
      typeof data.stripeCustomerId === "string" ? data.stripeCustomerId : null,
    stripeSubscriptionId:
      typeof data.stripeSubscriptionId === "string"
        ? data.stripeSubscriptionId
        : null,
    stripePriceId:
      typeof data.stripePriceId === "string" ? data.stripePriceId : null,
    billingInterval:
      data.billingInterval === "month" || data.billingInterval === "year"
        ? data.billingInterval
        : null,
    currentPeriodEnd: date(data.currentPeriodEnd),
    cancelAtPeriodEnd: data.cancelAtPeriodEnd === true,
    trialStartedAt: date(data.trialStartedAt),
    trialEndsAt: date(data.trialEndsAt),
    trialConsumed: data.trialConsumed === true,
    updatedAt: date(data.updatedAt) ?? new Date(0),
  };
}

function dayKey(now: Date): string {
  return now.toISOString().slice(0, 10);
}

function monthKey(now: Date): string {
  return now.toISOString().slice(0, 7);
}

function rankResource(
  resource: ResourceSummary,
  subjects: string[],
  gradeLevel: string,
): number {
  return (
    Number(
      subjects.some(
        (subject) => subject.toLowerCase() === resource.subject.toLowerCase(),
      ),
    ) *
      4 +
    Number(resource.gradeLevel === gradeLevel) * 2 +
    Math.min(resource.ratingAverage, 5) +
    Math.min(resource.downloadCount / 100, 3)
  );
}

async function getLiveAnalytics(
  uid: string,
  stored: ReturnType<typeof userAnalyticsAggregateSchema.parse>,
) {
  const db = adminDb();
  const [posts, resources, threads, replies, lessons] = await Promise.all([
    db
      .collection("posts")
      .where("authorId", "==", uid)
      .select("likeCount", "commentCount", "shareCount", "bookmarkCount")
      .get(),
    db
      .collection("resources")
      .where("authorId", "==", uid)
      .select("downloadCount")
      .get(),
    db.collection("forumThreads").where("authorId", "==", uid).count().get(),
    db.collectionGroup("replies").where("authorId", "==", uid).count().get(),
    db.collection("lessons").where("ownerId", "==", uid).count().get(),
  ]);
  return {
    ...stored,
    postEngagements: posts.docs.reduce(
      (total, document) =>
        total +
        number(document.data().likeCount) +
        number(document.data().commentCount) +
        number(document.data().shareCount) +
        number(document.data().bookmarkCount),
      0,
    ),
    resourceDownloadsTotal: resources.docs.reduce(
      (total, document) => total + number(document.data().downloadCount),
      0,
    ),
    forumContributions: threads.data().count + replies.data().count,
    lessonsGeneratedTotal: lessons.data().count,
  };
}

async function getDashboardActionItems(
  uid: string,
  resources: Promise<ResourceSummary[]>,
): Promise<DashboardActionItem[]> {
  const db = adminDb();
  const [resourceDrafts, lessons, worksheets, unreadCount, ownedResources] =
    await Promise.all([
      listIncompleteResources(uid),
      db
        .collection("lessons")
        .where("ownerId", "==", uid)
        .orderBy("updatedAt", "desc")
        .limit(15)
        .get(),
      db
        .collection("worksheets")
        .where("ownerId", "==", uid)
        .orderBy("updatedAt", "desc")
        .limit(5)
        .get(),
      getUnreadNotificationCount(uid),
      resources,
    ]);
  const items: DashboardActionItem[] = resourceDrafts
    .slice(0, 3)
    .map((draft) => ({
      id: `resource_${draft.id}`,
      kind: "resource-draft",
      title: `Finish “${draft.title}”`,
      detail:
        "Add subject, grade level, and a file so educators can find and use it.",
      href: `/resources?complete=${encodeURIComponent(draft.id)}#resource-drafts-heading`,
    }));
  const planning: Array<DashboardActionItem & { updated: number }> = [];
  lessons.docs
    .filter(
      (lesson) =>
        lesson.data().visibility === "draft" && Boolean(lesson.data().content),
    )
    .slice(0, 3)
    .forEach((lesson) => {
      planning.push({
        updated: date(lesson.data().updatedAt)?.getTime() ?? 0,
        id: `lesson_${lesson.id}`,
        kind: "lesson-draft",
        title: `Continue “${String(lesson.data().content?.title ?? "lesson draft")}”`,
        detail: "Refine the plan or publish it to Resources when it is ready.",
        href: `/ai-lessons?lesson=${encodeURIComponent(lesson.id)}`,
      });
    });
  for (const worksheet of worksheets.docs
    .filter((doc) => Boolean(doc.data().content))
    .slice(0, 2)) {
    planning.push({
      updated: date(worksheet.data().updatedAt)?.getTime() ?? 0,
      id: `worksheet_${worksheet.id}`,
      kind: "worksheet-draft",
      title: `Continue “${String(worksheet.data().content?.title ?? "worksheet")}”`,
      detail: "Review the worksheet and matching answer key.",
      href: `/worksheets/${encodeURIComponent(worksheet.id)}`,
    });
  }
  items.unshift(
    ...planning.sort((left, right) => right.updated - left.updated),
  );
  if (unreadCount > 0)
    items.push({
      id: "unread_notifications",
      kind: "notification",
      title: `${unreadCount} unread notification${unreadCount === 1 ? "" : "s"}`,
      detail:
        "Check the notification bell so you do not miss community activity.",
      href: "/notifications",
    });
  const quietResource = ownedResources.find(
    (resource) => resource.downloadCount === 0,
  );
  if (quietResource)
    items.push({
      id: `tip_${quietResource.id}`,
      kind: "resource-tip",
      title: `Help “${quietResource.title}” get discovered`,
      detail:
        "Review its title, description, and tags to improve search visibility.",
      href: `/resources/${quietResource.id}`,
    });
  return items.slice(0, 8);
}

export async function getDashboardData(
  uid: string,
  role: UserRole,
  now = new Date(),
): Promise<DashboardData> {
  const db = adminDb();
  const [
    profileSnapshot,
    subscriptionSnapshot,
    analyticsSnapshot,
    dailyUsage,
    monthlyUsage,
  ] = await Promise.all([
    db.doc(`users/${uid}`).get(),
    db.doc(`subscriptions/${uid}`).get(),
    db.doc(`userAnalytics/${uid}`).get(),
    db.doc(`usage/${uid}_${dayKey(now)}`).get(),
    db.doc(`usage/${uid}_${monthKey(now)}`).get(),
  ]);
  const profile = profileDocumentSchema.parse(profileSnapshot.data());
  const subscription = subscriptionRecord(subscriptionSnapshot.data());
  const plan = resolveEffectivePlan(subscription, now);
  const entitlements = PLAN_ENTITLEMENTS[plan];
  const storedAnalytics = userAnalyticsAggregateSchema.parse(
    analyticsSnapshot.data() ?? {},
  );

  const owned = listOwnedResources(uid);
  const [
    aggregate,
    educators,
    resources,
    ownedResources,
    feed,
    forum,
    actionItems,
  ] = await Promise.all([
    getLiveAnalytics(uid, storedAnalytics),
    getNetworkList(uid, uid, "suggestions"),
    listResources({ query: "", type: "", subject: "", sort: "rating" }),
    owned,
    getFeedPage(uid, "all"),
    getForumPage(uid, role, { categoryId: "", query: "", cursor: undefined }),
    getDashboardActionItems(uid, owned),
  ]);
  // At most one durable observation per UTC month, captured on an active Plus
  // dashboard visit from current server-derived counters. No scheduled job,
  // no fabricated months, and no new queries for each underlying metric.
  if (
    plan === "plus" &&
    profile.status === "active" &&
    analyticsSnapshot.data()?.demoData !== true &&
    !aggregate.verifiedMonthlySnapshots?.some(
      (snapshot) => snapshot.period === monthKey(now),
    )
  ) {
    const observation: VerifiedAnalyticsSnapshot = {
      period: monthKey(now),
      connections: profile.connectionCount,
      profileViews: aggregate.profileViews,
      downloads: aggregate.resourceDownloadsTotal,
      engagements: aggregate.postEngagements,
    };
    try {
      aggregate.verifiedMonthlySnapshots = await db.runTransaction(
        async (transaction) => {
          const ref = db.doc(`userAnalytics/${uid}`);
          const user = await transaction.get(db.doc(`users/${uid}`));
          const latest = await transaction.get(ref);
          if (
            !user.exists ||
            user.data()?.status !== "active" ||
            latest.data()?.demoData === true
          )
            return [];
          const existing =
            userAnalyticsAggregateSchema.parse(latest.data() ?? {})
              .verifiedMonthlySnapshots ?? [];
          if (
            existing.some((snapshot) => snapshot.period === observation.period)
          )
            return existing;
          const next = [...existing, observation]
            .sort((a, b) => a.period.localeCompare(b.period))
            .slice(-24);
          transaction.set(
            ref,
            { verifiedMonthlySnapshots: next },
            { merge: true },
          );
          return next;
        },
      );
    } catch {
      // Analytics is optional; a write failure must not block lesson access.
    }
  }
  const recommendedResources = resources
    .filter((resource) => resource.author.uid !== uid)
    .sort(
      (left, right) =>
        rankResource(right, profile.subjects, profile.gradeLevel) -
        rankResource(left, profile.subjects, profile.gradeLevel),
    )
    .slice(0, 3);
  // The feed is newest first. Keep chronological order on the landing page.
  const posts = feed.posts.filter((post) => !post.ownedByViewer).slice(0, 3);
  const firstName = profile.displayName.trim().split(/\s+/)[0] ?? "Educator";
  const billingAction: DashboardActionItem | null = subscription
    ? subscription.status === "past_due"
      ? {
          id: "billing_payment_due",
          kind: "billing",
          title: "Update your Plus payment",
          detail:
            "Plus remains active while Stripe retries the payment. Review your payment method to prevent interruption.",
          href: "/settings/billing/manage",
        }
      : ["unpaid", "paused"].includes(subscription.status)
        ? {
            id: "billing_access_interrupted",
            kind: "billing",
            title: "Restore VistaTeacher Plus",
            detail:
              "Your paid access is interrupted. Update billing to restore Plus benefits.",
            href: "/settings/billing/manage",
          }
        : subscription.status === "incomplete"
          ? {
              id: "billing_incomplete",
              kind: "billing",
              title: "Finish setting up Plus",
              detail:
                "Your subscription setup is incomplete. Review billing to finish activation.",
              href: "/settings/billing/manage",
            }
          : subscription.cancelAtPeriodEnd
            ? {
                id: "billing_cancellation_scheduled",
                kind: "billing",
                title: "Plus renewal is turned off",
                detail:
                  "Your Plus benefits remain available through the current billing period. You can restore renewal before access ends.",
                href: "/settings/billing/manage",
              }
            : null
    : null;

  return {
    viewer: {
      uid,
      firstName,
      firstDay:
        (date(profile.createdAt)?.getTime() ?? 0) > now.getTime() - 86400000,
      displayName: profile.displayName,
      photoURL: profile.photoURL,
      subjects: profile.subjects,
      gradeLevel: profile.gradeLevel,
      connectionCount: profile.connectionCount,
      resourceCount: profile.resourceCount,
      postCount: profile.postCount,
    },
    plan,
    resetsAt: new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1),
    ).toISOString(),
    subscription: {
      status: subscription?.status ?? "free",
      currentPeriodEnd: subscription?.currentPeriodEnd?.toISOString() ?? null,
      trialEndsAt: subscription?.trialEndsAt?.toISOString() ?? null,
      cancelAtPeriodEnd: subscription?.cancelAtPeriodEnd ?? false,
    },
    analytics: projectAnalytics(plan, aggregate),
    quotas: [
      {
        label: "Connections",
        used: profile.connectionCount,
        limit: entitlements.maxConnections,
        period: "total",
        href: "/network",
      },
      {
        label: "Messages",
        used: number(dailyUsage.data()?.messages),
        limit: entitlements.messagesPerDay,
        period: "day",
        href: "/messages",
      },
      {
        label: "Resource uploads",
        used: number(monthlyUsage.data()?.resourceUploads),
        limit: entitlements.resourceUploadsPerMonth,
        period: "month",
        href: "/resources",
      },
      {
        label: "Resource downloads",
        used: number(monthlyUsage.data()?.resourceDownloads),
        limit: entitlements.resourceDownloadsPerMonth,
        period: "month",
        href: "/resources",
      },
      {
        label: "AI actions",
        used: number(monthlyUsage.data()?.aiLessons),
        limit: entitlements.aiLessonsPerMonth,
        period: "month",
        href: "/ai-lessons",
      },
      {
        label: "Lesson exports",
        used: number(monthlyUsage.data()?.lessonExports),
        limit: entitlements.lessonExportsPerMonth,
        period: "month",
        href: "/ai-lessons",
      },
    ],
    recommendations: {
      educators: educators.slice(0, 4),
      resources: recommendedResources,
      posts,
      discussions: forum.threads.slice(0, 3),
    },
    topResources: ownedResources
      .sort((left, right) => right.downloadCount - left.downloadCount)
      .slice(0, 4),
    actionItems: [
      ...(billingAction ? [billingAction] : []),
      ...actionItems,
      ...(!profile.bio
        ? [
            {
              id: "profile_completion",
              kind: "profile-tip" as const,
              title: "Make your profile your own",
              detail:
                "Add a bio, location, and teaching experience whenever you're ready.",
              href: "/settings/profile",
            },
          ]
        : []),
    ],
  };
}
