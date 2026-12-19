import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { TeachingSlidesEditor } from "@/features/teaching-slides/editor";
import { requireCurrentAccount } from "@/lib/auth/session";
import { LessonActionError } from "@/lib/lessons/server";
import { teachingSlidesWorkspace } from "@/lib/teaching-slides/server";
import { lessonActionSchema } from "@/schemas/lesson";

export const metadata: Metadata = { title: "Teaching Slides" };

export default async function TeachingSlidesPage({
  params,
}: {
  params: Promise<{ lessonId: string }>;
}) {
  const account = await requireCurrentAccount();
  const result = lessonActionSchema.safeParse(await params);
  if (!result.success) notFound();
  const { lessonId } = result.data;
  const workspace = await teachingSlidesWorkspace(account.uid, lessonId).catch(
    (error) => {
      if (
        error instanceof LessonActionError &&
        ["not-found", "inactive", "busy"].includes(error.code)
      )
        notFound();
      throw error;
    },
  );

  return (
    <div className="page-container">
      <TeachingSlidesEditor
        key={`${account.uid}:${lessonId}`}
        uid={account.uid}
        lessonId={lessonId}
        initialWorkspace={workspace}
      />
    </div>
  );
}
