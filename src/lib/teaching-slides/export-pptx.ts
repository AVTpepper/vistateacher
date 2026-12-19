import "server-only";

import pptxgen from "pptxgenjs";
import { teachingDeckSchema, type TeachingDeck } from "./deck";

const palette = {
  background: "F3F7F9",
  paper: "FFFFFF",
  ink: "172D3B",
  accent: "096859",
  muted: "365766",
};

// A widescreen classroom layout, with editable text rather than screenshots.
// Separate fixed text areas prevent a long point from pushing other points off
// slide, and shrink-to-fit handles unusually wide glyphs/fallback fonts.
export async function teachingDeckToPptx(input: TeachingDeck): Promise<Buffer> {
  const deck = teachingDeckSchema.parse(input);
  const pptx = new pptxgen();
  pptx.layout = "LAYOUT_WIDE";
  pptx.author = "VistaTeacher";
  pptx.title = deck.title;
  pptx.subject = "Classroom teaching slides";
  pptx.theme = { headFontFace: "Arial", bodyFontFace: "Arial" };

  deck.slides.forEach(({ title, bullets }, index) => {
    const slide = pptx.addSlide();
    slide.background = { color: palette.background };
    slide.addShape(pptx.ShapeType.rect, {
      x: 0.65,
      y: 0.52,
      w: 0.1,
      h: 1.36,
      fill: { color: palette.accent },
      line: { transparency: 100 },
    });
    slide.addText(title, {
      x: 0.93,
      y: 0.52,
      w: 11.42,
      h: 1.35,
      margin: 0,
      bold: true,
      fontSize: title.length > 44 ? 31 : 39,
      color: palette.ink,
      valign: "middle",
      fit: "shrink",
      isTextBox: true,
      objectName: "Slide title",
    });
    if (bullets.length > 0) {
      slide.addShape(pptx.ShapeType.rect, {
        x: 0.65,
        y: 2,
        w: 12.03,
        h: 4.65,
        fill: { color: palette.paper },
        line: { transparency: 100 },
      });
    }
    const rowHeight = Math.min(1.05, 4.18 / Math.max(1, bullets.length));
    bullets.forEach((text, bulletIndex) => {
      slide.addText(text, {
        x: 1.02,
        y: 2.19 + bulletIndex * rowHeight,
        w: 11.24,
        h: rowHeight - 0.025,
        bullet: { indent: 26 },
        margin: 0,
        fontSize: text.length > 88 ? 19 : 23,
        color: palette.ink,
        valign: "middle",
        fit: "shrink",
        isTextBox: true,
        objectName: `Point ${bulletIndex + 1}`,
      });
    });
    slide.addText(`${index + 1} / ${deck.slides.length}`, {
      x: 11.15,
      y: 6.85,
      w: 1.52,
      h: 0.3,
      margin: 0,
      align: "right",
      fontSize: 13,
      color: palette.muted,
      isTextBox: true,
      objectName: "Slide number",
    });
    // Deliberately never pass speakerNotes to this package. The download is a
    // student-facing copy; private notes remain editable in VistaTeacher.
  });

  const output = await pptx.write({
    outputType: "nodebuffer",
    compression: true,
  });
  if (!Buffer.isBuffer(output))
    throw new Error("PowerPoint export did not return a buffer.");
  return output;
}
