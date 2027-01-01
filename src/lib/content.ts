export const TEXT_TYPES = ["exercise", "article", "instruction"] as const;
export type ContentFormat = "link" | "file" | "text";

/** Extensions accepted for upload; the storage bucket enforces the same types. */
export const FILE_TYPES: Record<string, { type: "pdf" | "image" | "video_upload"; mime: string }> = {
  pdf: { type: "pdf", mime: "application/pdf" },
  png: { type: "image", mime: "image/png" },
  jpg: { type: "image", mime: "image/jpeg" },
  jpeg: { type: "image", mime: "image/jpeg" },
  webp: { type: "image", mime: "image/webp" },
  mp4: { type: "video_upload", mime: "video/mp4" },
  webm: { type: "video_upload", mime: "video/webm" },
  mov: { type: "video_upload", mime: "video/quicktime" },
};
export const MAX_FILE_MB = 50;

export function formatOf(type: string): ContentFormat {
  if (["youtube", "video_link", "link"].includes(type)) return "link";
  if (["pdf", "image", "video_upload"].includes(type)) return "file";
  return "text";
}

/** Only http(s) links are ever rendered. */
export function safeExternal(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.toString() : null;
  } catch {
    return null;
  }
}

function hostOf(url: URL) {
  return url.hostname.replace(/^(www|m)\./, "");
}

/** Video id of a YouTube watch, share, shorts or embed address; null for anything else. */
export function youtubeId(url: string | null | undefined): string | null {
  const safe = safeExternal(url);
  if (!safe) return null;
  const parsed = new URL(safe);
  const host = hostOf(parsed);
  let id: string | null = null;
  if (host === "youtu.be") id = parsed.pathname.slice(1);
  else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    id = parsed.pathname === "/watch" ? parsed.searchParams.get("v") : (/^\/(?:shorts|embed|live)\/([^/]+)/.exec(parsed.pathname)?.[1] ?? null);
  }
  return id && /^[\w-]{11}$/.test(id) ? id : null;
}

export function linkType(url: string): "youtube" | "video_link" | "link" {
  const host = hostOf(new URL(url));
  if (host === "youtube.com" || host === "youtu.be") return "youtube";
  return host === "vimeo.com" || host === "player.vimeo.com" ? "video_link" : "link";
}

/** Uploaded files live at <coach id>/<uuid>.<extension>; anything else is refused. */
export function uploadedFileType(path: string, coachId: string) {
  const match = /^([0-9a-f-]{36})\/[0-9a-f-]{36}\.([a-z0-9]+)$/.exec(path);
  return match && match[1] === coachId ? (FILE_TYPES[match[2]]?.type ?? null) : null;
}
