"use client";

import { useState, type ChangeEvent } from "react";
import { useI18n } from "@/i18n/client";
import type { TranslationKey } from "@/i18n/translate";
import { FILE_TYPES, formatOf, MAX_FILE_MB, TEXT_TYPES, type ContentFormat } from "@/lib/content";
import { createClient } from "@/lib/supabase/client";
import { ActionForm } from "@/components/ui/action-form";
import { CheckList } from "@/components/ui/check-list";
import { Field, FormMessage, Input, Select, Textarea } from "@/components/ui/form";
import { saveContent } from "./actions";

interface Content {
  id: string; title: string; description: string | null; type: string; category: string | null; external_url: string | null;
  body: string | null; storage_path: string | null; duration_minutes: number | null; visibility: string;
}
type Upload = { state: "idle" } | { state: "uploading" } | { state: "done"; name: string } | { state: "error"; code: string };

/** Files go straight from the browser to private storage; the form only submits their path. */
export function ContentForm({
  coachId, content, categories, players, playerIds, topics, topicIds,
}: {
  coachId: string;
  content: Content | null;
  categories: string[];
  players: { id: string; label: string }[];
  playerIds: string[];
  topics: { id: string; label: string }[];
  topicIds: string[];
}) {
  const { t } = useI18n();
  const [format, setFormat] = useState<ContentFormat>(content ? formatOf(content.type) : "link");
  const [visibility, setVisibility] = useState(content ? (content.visibility === "private" ? "selected" : content.visibility) : "all_active");
  const [path, setPath] = useState(content?.storage_path ?? "");
  const [upload, setUpload] = useState<Upload>({ state: "idle" });

  const onFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
    const kind = FILE_TYPES[extension];
    if (!kind) return setUpload({ state: "error", code: "file_type" });
    if (file.size > MAX_FILE_MB * 1024 * 1024) return setUpload({ state: "error", code: "file_too_large" });
    setUpload({ state: "uploading" });
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    const hex = [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
    const target = `${coachId}/${hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5")}.${extension}`;
    const { error } = await createClient().storage.from("content").upload(target, file, { contentType: kind.mime });
    if (error) return setUpload({ state: "error", code: "upload_failed" });
    setPath(target);
    setUpload({ state: "done", name: file.name });
  };

  const choice = "flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-border-strong px-4 font-semibold has-checked:border-primary has-checked:bg-primary has-checked:text-white";
  return (
    <ActionForm action={saveContent.bind(null, content?.id ?? null)} submitLabel={t("common.save")} size="lg" className="max-w-3xl space-y-6">
      <Field label={t("training.contentTitle")} htmlFor="title"><Input id="title" name="title" defaultValue={content?.title} required minLength={2} maxLength={120} /></Field>
      <Field label={t("training.shortDescription")} htmlFor="description"><Input id="description" name="description" defaultValue={content?.description ?? ""} maxLength={300} /></Field>

      <fieldset>
        <legend className="mb-2 font-semibold">{t("training.format")}</legend>
        <div className="flex flex-wrap gap-2">
          {(["link", "file", "text"] as const).map((f) => (
            <label key={f} className={choice}>
              <input type="radio" name="format" value={f} checked={format === f} onChange={() => setFormat(f)} className="sr-only" />
              {t(`training.format_${f}` as TranslationKey)}
            </label>
          ))}
        </div>
      </fieldset>
      {format === "link" && (
        <Field label={t("training.url")} htmlFor="external_url" hint={t("training.urlHint")}>
          <Input id="external_url" name="external_url" type="url" dir="ltr" defaultValue={content?.external_url ?? ""} required placeholder="https://" />
        </Field>
      )}
      {format === "file" && (
        <div className="space-y-2">
          <Field label={t("training.file")} htmlFor="file" hint={t("training.fileHint", { size: MAX_FILE_MB })}>
            <input id="file" type="file" accept={Object.keys(FILE_TYPES).map((e) => `.${e}`).join(",")} onChange={onFile} disabled={upload.state === "uploading"} className="block w-full rounded-xl border border-border-strong p-2 file:me-3 file:rounded-lg file:border-0 file:bg-primary-soft file:px-3 file:py-2 file:font-semibold file:text-primary" />
          </Field>
          <input type="hidden" name="storage_path" value={path} />
          {upload.state === "uploading" && <p role="status">{t("training.uploading")}</p>}
          {upload.state === "done" && <FormMessage tone="success">{t("training.uploaded", { name: upload.name })}</FormMessage>}
          {upload.state === "error" && <FormMessage tone="error">{t(`errors.${upload.code}` as TranslationKey)}</FormMessage>}
          {upload.state === "idle" && path && <p className="text-muted">{t("training.hasFile")}</p>}
        </div>
      )}
      {format === "text" && (
        <div className="space-y-4">
          <Field label={t("calendar.type")} htmlFor="text_type">
            <Select id="text_type" name="text_type" defaultValue={content && formatOf(content.type) === "text" ? content.type : "exercise"}>
              {TEXT_TYPES.map((x) => <option key={x} value={x}>{t(`contentType.${x}` as TranslationKey)}</option>)}
            </Select>
          </Field>
          <Field label={t("training.body")} htmlFor="body"><Textarea id="body" name="body" defaultValue={content?.body ?? ""} required className="min-h-56" maxLength={20000} /></Field>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("training.category")} htmlFor="category">
          <Input id="category" name="category" list="categories" defaultValue={content?.category ?? ""} maxLength={40} />
        </Field>
        <datalist id="categories">{categories.map((c) => <option key={c} value={c} />)}</datalist>
        <Field label={t("training.minutes")} htmlFor="duration_minutes"><Input id="duration_minutes" name="duration_minutes" type="number" min={1} max={600} dir="ltr" defaultValue={content?.duration_minutes ?? ""} /></Field>
      </div>

      <Field label={t("training.whoSees")} htmlFor="visibility">
        <Select id="visibility" name="visibility" value={visibility} onChange={(e) => setVisibility(e.target.value)}>
          {(["all_active", "selected", "draft"] as const).map((v) => <option key={v} value={v}>{t(`training.visibility_${v}` as TranslationKey)}</option>)}
        </Select>
      </Field>
      {visibility === "selected" && <CheckList name="players" label={t("training.choosePlayers")} items={players} checked={playerIds} />}
      {topics.length > 0 && <CheckList name="topics" label={t("training.relatedTopics")} items={topics} checked={topicIds} />}
    </ActionForm>
  );
}
