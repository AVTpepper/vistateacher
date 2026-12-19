import "server-only";

import { adminDb } from "@/lib/firebase/admin";
import { LessonActionError } from "@/lib/lessons/server";
import { lessonPlanSchema } from "@/schemas/lesson";

import { createTeachingSlides, teachingDeckSchema } from "./deck";
import type { SavedTeachingSlides, TeachingSlidesWorkspace } from "./workspace";

function positiveVersion(value: unknown): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 1) {
    throw new LessonActionError("busy");
  }
  return value;
}

function readSaved(
  data: FirebaseFirestore.DocumentData | undefined,
): SavedTeachingSlides | null {
  if (!data) return null;
  return {
    deck: teachingDeckSchema.parse(data.deck),
    sourceVersion: positiveVersion(data.sourceVersion),
    revision: positiveVersion(data.revision),
  };
}

type SlidesOperation =
  | { kind: "read" }
  | { kind: "create"; sourceVersion: number }
  | { kind: "save"; revision: number; deck: SavedTeachingSlides["deck"] };

export class TeachingSlidesConflict extends Error {}

export async function teachingSlidesWorkspace(
  uid: string,
  lessonId: string,
  operation: SlidesOperation = { kind: "read" },
): Promise<TeachingSlidesWorkspace> {
  const db = adminDb();
  const lessonRef = db.doc(`lessons/${lessonId}`);
  const deckRef = lessonRef.collection("teachingSlides").doc("deck");
  const execute = async (
    transaction: FirebaseFirestore.Transaction,
  ): Promise<TeachingSlidesWorkspace> => {
    const [user, lesson] = await transaction.getAll(
      db.doc(`users/${uid}`),
      lessonRef,
    );
    if (user.data()?.status !== "active")
      throw new LessonActionError("inactive");
    const lessonData = lesson.data();
    // A public lesson still does not make its owner's classroom deck public.
    if (!lessonData || lessonData.ownerId !== uid)
      throw new LessonActionError("not-found");
    if (!lessonData.content) throw new LessonActionError("busy");
    const currentLessonVersion = positiveVersion(lessonData.currentVersion);
    const lessonTitle = lessonPlanSchema.parse(lessonData.content).title;
    let saved = readSaved((await transaction.get(deckRef)).data());
    if (operation.kind === "create" && !saved) {
      if (operation.sourceVersion !== currentLessonVersion) {
        throw new TeachingSlidesConflict(
          "The lesson changed. Reload this page before creating slides.",
        );
      }
      saved = {
        revision: 1,
        sourceVersion: currentLessonVersion,
        deck: createTeachingSlides(lessonPlanSchema.parse(lessonData.content)),
      };
      transaction.create(deckRef, saved);
    }
    if (operation.kind === "save") {
      if (!saved || saved.revision !== operation.revision) {
        throw new TeachingSlidesConflict(
          "This deck was saved in another tab. Your edits are still here. Review the saved version before saving again.",
        );
      }
      saved = { ...saved, revision: saved.revision + 1, deck: operation.deck };
      transaction.set(deckRef, saved);
    }
    return { lessonTitle, currentLessonVersion, saved };
  };
  return operation.kind === "read"
    ? db.runTransaction(execute, { readOnly: true })
    : db.runTransaction(execute);
}
