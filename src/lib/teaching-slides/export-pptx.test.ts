import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { teachingDeckToPptx } from "./export-pptx";

describe("teachingDeckToPptx", () => {
  it("exports a widescreen Office archive of native editable text without teacher notes", async () => {
    const buffer = await teachingDeckToPptx({
      title: "A & B: Äventyr",
      slides: [
        {
          id: "one",
          title: "First slide <1>",
          bullets: ["Compare A & B.", "Try finding ‘å’."],
          speakerNotes: "PRIVATE_NOTES_ABCDEFGHIJKLMNOPQRSTUVWXYZ",
        },
        {
          id: "two",
          title: "W".repeat(80),
          bullets: Array.from({ length: 6 }, () => "W".repeat(120)),
          speakerNotes: "ANSWER_KEY_THAT_MUST_NOT_LEAK",
        },
      ],
    });
    expect(Buffer.isBuffer(buffer)).toBe(true);
    expect(buffer.subarray(0, 4).toString("hex")).toBe("504b0304");
    const zip = await JSZip.loadAsync(buffer);
    expect(zip.file("[Content_Types].xml")).not.toBeNull();

    async function parseEntry(path: string) {
      const file = zip.file(path);
      expect(file).not.toBeNull();
      const doc = new DOMParser().parseFromString(
        await file!.async("string"),
        "text/xml",
      );
      expect(doc.querySelector("parsererror")).toBeNull();
      return doc;
    }

    const presentation = await parseEntry("ppt/presentation.xml");
    const size = presentation.getElementsByTagNameNS("*", "sldSz")[0];
    const width = Number(size.getAttribute("cx"));
    const height = Number(size.getAttribute("cy"));
    expect(width / height).toBeCloseTo(16 / 9);
    expect(presentation.getElementsByTagNameNS("*", "sldId")).toHaveLength(2);

    const editableStrings = (doc: XMLDocument) =>
      Array.from(doc.getElementsByTagNameNS("*", "txBody")).map(
        (shape) => shape.getElementsByTagNameNS("*", "t")[0]?.textContent,
      );
    expect(editableStrings(await parseEntry("ppt/slides/slide1.xml"))).toEqual(
      expect.arrayContaining([
        "First slide <1>",
        "Compare A & B.",
        "Try finding ‘å’.",
      ]),
    );
    const maxSlide = await parseEntry("ppt/slides/slide2.xml");
    expect(
      editableStrings(maxSlide).filter((value) => value === "W".repeat(120)),
    ).toHaveLength(6);
    expect(maxSlide.getElementsByTagNameNS("*", "pic")).toHaveLength(0);
    for (const transform of maxSlide.getElementsByTagNameNS("*", "xfrm")) {
      const offset = transform.getElementsByTagNameNS("*", "off")[0];
      const extent = transform.getElementsByTagNameNS("*", "ext")[0];
      const x = Number(offset.getAttribute("x"));
      const y = Number(offset.getAttribute("y"));
      expect(x).toBeGreaterThanOrEqual(0);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(x + Number(extent.getAttribute("cx"))).toBeLessThanOrEqual(width);
      expect(y + Number(extent.getAttribute("cy"))).toBeLessThanOrEqual(height);
    }
    const archiveText = (
      await Promise.all(
        zip.file(/\.(?:xml|rels)$/).map((entry) => entry.async("string")),
      )
    ).join("");
    expect(archiveText).not.toMatch(/PRIVATE_NOTES_|ANSWER_KEY_/);
  });
});
