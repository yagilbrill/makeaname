import { describe, expect, it } from "vitest";
import { formatOf, linkType, safeExternal, uploadedFileType, youtubeId } from "@/lib/content";
import { contentSchema, idList, programSchema, summarySchema, trainingErrorCode } from "@/lib/validation/training";

const coach = "3f1c1f0e-6a0b-4d5e-9a51-0c9d2a7b1e11";
const file = "9a1c1f0e-6a0b-4d5e-9a51-0c9d2a7b1e22";

describe("training content", () => {
  it("finds the video in every common YouTube address and nowhere else", () => {
    for (const url of ["https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=3", "https://youtu.be/dQw4w9WgXcQ?si=x", "https://m.youtube.com/shorts/dQw4w9WgXcQ", "https://www.youtube.com/embed/dQw4w9WgXcQ"]) {
      expect(youtubeId(url)).toBe("dQw4w9WgXcQ");
    }
    for (const url of ["https://www.youtube.com/results?search_query=x", "https://youtube.com.evil.test/watch?v=dQw4w9WgXcQ", "javascript:alert(1)", null]) {
      expect(youtubeId(url)).toBeNull();
    }
  });
  it("never lets through links that are not http(s)", () => {
    expect(safeExternal("javascript:alert(1)")).toBeNull();
    expect(safeExternal("data:text/html,x")).toBeNull();
    expect(safeExternal("https://example.com/a")).toBe("https://example.com/a");
  });
  it("classifies links and existing types", () => {
    expect(linkType("https://youtu.be/dQw4w9WgXcQ")).toBe("youtube");
    expect(linkType("https://vimeo.com/1")).toBe("video_link");
    expect(linkType("https://example.com")).toBe("link");
    expect([formatOf("youtube"), formatOf("pdf"), formatOf("exercise")]).toEqual(["link", "file", "text"]);
  });
  it("accepts only files inside the coach's own folder", () => {
    expect(uploadedFileType(`${coach}/${file}.pdf`, coach)).toBe("pdf");
    expect(uploadedFileType(`${file}/${file}.pdf`, coach)).toBeNull();
    expect(uploadedFileType(`${coach}/../${file}.pdf`, coach)).toBeNull();
    expect(uploadedFileType(`${coach}/${file}.html`, coach)).toBeNull();
  });
  it("asks for the part that matches the chosen format", () => {
    const base = { title: "קיר", visibility: "draft", duration_minutes: "" };
    const code = (v: object) => { const r = contentSchema.safeParse({ ...base, ...v }); return r.success ? "ok" : trainingErrorCode(r.error); };
    expect(code({ format: "link", external_url: "javascript:alert(1)" })).toBe("invalid_link");
    expect(code({ format: "text", body: " " })).toBe("text_required");
    expect(code({ format: "file", storage_path: "" })).toBe("file_required");
    expect(code({ format: "text", body: "x" })).toBe("ok");
  });
  it("turns lines into goals and limits progress", () => {
    const ok = { title: "תוכנית", goals: " א \n\n ב\r\n", progress: "40", target_date: "", status: "active" };
    expect(programSchema.parse(ok)).toMatchObject({ goals: ["א", "ב"], progress: 40, target_date: null });
    expect(programSchema.safeParse({ ...ok, progress: "101" }).success).toBe(false);
  });
  it("keeps a summary private unless sharing was switched on", () => {
    expect(summarySchema.parse({ achievements: "טוב" })).toMatchObject({ publish: false, achievements: "טוב", objectives: null, private_notes: "" });
    expect(summarySchema.parse({ publish: "on" }).publish).toBe(true);
    expect(idList(["not-an-id"]).success).toBe(false);
  });
});
