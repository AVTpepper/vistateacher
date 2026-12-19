import type { TeachingDeck } from "./deck";

export type SavedTeachingSlides = {
  sourceVersion: number;
  revision: number;
  deck: TeachingDeck;
};

export type TeachingSlidesWorkspace = {
  lessonTitle: string;
  currentLessonVersion: number;
  saved: SavedTeachingSlides | null;
};
