import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { TeachingPackView } from "@/features/teaching-packs/teaching-pack-view";
import { requireCurrentAccount } from "@/lib/auth/session";
import { LessonActionError } from "@/lib/lessons/server";
import { getTeachingPack } from "@/lib/teaching-packs/server";
import { lessonActionSchema } from "@/schemas/lesson";

export const metadata: Metadata = { title: "Teaching Pack" };

export default async function TeachingPackPage({
  params,
}: {
  params: Promise<{ lessonId: string }>;
}) {
  const account = await requireCurrentAccount();
  const result = lessonActionSchema.safeParse(await params);
  if (!result.success) notFound();

  const pack = await getTeachingPack(account.uid, result.data.lessonId).catch(
    (error) => {
      if (
        error instanceof LessonActionError &&
        ["not-found", "not-owner", "inactive", "busy"].includes(error.code)
      )
        notFound();
      throw error;
    },
  );

  return (
    <div className="page-container">
      <TeachingPackView {...pack} />
    </div>
  );
}
