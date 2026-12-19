import type { NextRequest } from "next/server";

import { lessonRoute } from "@/lib/lessons/route-response";
import { LessonActionError } from "@/lib/lessons/server";
import { teachingDeckToPptx } from "@/lib/teaching-slides/export-pptx";
import { teachingSlidesWorkspace } from "@/lib/teaching-slides/server";
import { lessonActionSchema } from "@/schemas/lesson";

export const runtime = "nodejs";

type Context = { params: Promise<{ lessonId: string }> };

export async function GET(request: NextRequest, { params }: Context) {
  return lessonRoute(request, async (uid) => {
    const { lessonId } = lessonActionSchema.parse(await params);
    const { saved } = await teachingSlidesWorkspace(uid, lessonId);
    if (!saved) throw new LessonActionError("not-found");

    const bytes = await teachingDeckToPptx(saved.deck);
    const fileStem =
      saved.deck.title
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .slice(0, 100)
        .replace(/^-|-$/g, "") || "lesson-slides";
    return new Response(new Uint8Array(bytes), {
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.presentationml.presentation",
        "Content-Disposition": `attachment; filename="${fileStem}.pptx"`,
        "X-Content-Type-Options": "nosniff",
      },
    });
  });
}
