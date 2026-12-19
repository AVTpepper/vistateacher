import "server-only";

import { firestoreIso, usageNumber } from "@/lib/ai/usage";
import { adminDb } from "@/lib/firebase/admin";
import { getLesson } from "@/lib/lessons/server";

export type PackWorksheet = {
  id: string;
  title: string;
  currentVersion: number;
  sourceVersion: number;
  updatedAt: string;
};

export async function getTeachingPack(uid: string, lessonId: string) {
  // Unlike the community lesson route, getLesson requires the active owner.
  const lesson = await getLesson(uid, lessonId);
  const documents = await adminDb()
    .collection("worksheets")
    .where("ownerId", "==", uid)
    .where("reference.lessonId", "==", lesson.id)
    // Only metadata is needed here. Do not fetch worksheet questions or keys.
    .select(
      "ownerId",
      "reference.lessonId",
      "reference.version",
      "content.title",
      "currentVersion",
      "updatedAt",
    )
    .get();
  const worksheets = documents.docs.flatMap((document): PackWorksheet[] => {
    const data = document.data();
    const title = data.content?.title;
    const sourceVersion = data.reference?.version;
    if (
      data.ownerId !== uid ||
      data.reference?.lessonId !== lesson.id ||
      typeof title !== "string" ||
      !title.trim() ||
      typeof sourceVersion !== "number" ||
      !Number.isSafeInteger(sourceVersion) ||
      sourceVersion < 1
    )
      return []; // Excludes failed/pending generations and invalid references.
    return [
      {
        id: document.id,
        title,
        currentVersion: usageNumber(data.currentVersion),
        sourceVersion,
        updatedAt: firestoreIso(data.updatedAt),
      },
    ];
  });
  worksheets.sort(
    (a, b) =>
      b.updatedAt.localeCompare(a.updatedAt) || a.id.localeCompare(b.id),
  );
  return { lesson, worksheets };
}
