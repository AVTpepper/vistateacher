import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import { lessonJson, lessonRoute } from "@/lib/lessons/route-response";
import { teachingDeckSchema } from "@/lib/teaching-slides/deck";
import {
  TeachingSlidesConflict,
  teachingSlidesWorkspace,
} from "@/lib/teaching-slides/server";
import { lessonActionSchema } from "@/schemas/lesson";

type Context = { params: Promise<{ lessonId: string }> };
const createSchema = z.strictObject({
  sourceVersion: z.number().int().positive(),
});
const saveSchema = z.strictObject({
  revision: z.number().int().positive(),
  deck: teachingDeckSchema,
});

function slideRoute(
  request: NextRequest,
  params: Context["params"],
  action: (uid: string, lessonId: string) => Promise<unknown>,
) {
  return lessonRoute(request, async (uid) => {
    const { lessonId } = lessonActionSchema.parse(await params);
    try {
      return NextResponse.json(await action(uid, lessonId));
    } catch (error) {
      if (!(error instanceof TeachingSlidesConflict)) throw error;
      return NextResponse.json(
        { error: error.message, code: "slides-conflict" },
        { status: 409 },
      );
    }
  });
}

export async function GET(request: NextRequest, { params }: Context) {
  return slideRoute(request, params, (uid, lessonId) =>
    teachingSlidesWorkspace(uid, lessonId),
  );
}

export async function POST(request: NextRequest, { params }: Context) {
  return slideRoute(request, params, async (uid, lessonId) => {
    const input = createSchema.parse(await lessonJson(request));
    return teachingSlidesWorkspace(uid, lessonId, { kind: "create", ...input });
  });
}

export async function PATCH(request: NextRequest, { params }: Context) {
  return slideRoute(request, params, async (uid, lessonId) => {
    const input = saveSchema.parse(await lessonJson(request));
    return teachingSlidesWorkspace(uid, lessonId, { kind: "save", ...input });
  });
}
