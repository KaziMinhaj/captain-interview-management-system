"use client";

import { useRef, useState } from "react";
import { upload } from "@vercel/blob/client";
import { ACCEPT_ATTR, MAX_FILE_BYTES, mimeForName } from "@/lib/files";
import { btn2Cls, inputCls } from "@/components/ui";

type Item = { key: string; name: string; type: string; size: number };

const DOC_TYPES = [
  ["CV", "CV"],
  ["CERTIFICATE", "Certificate"],
  ["ID_COPY", "ID copy"],
  ["OFFER_LETTER", "Offer letter"],
  ["OTHER", "Other"],
];

/**
 * Uploads files as soon as they are chosen and exposes them to the surrounding form
 * as a JSON hidden field named `files`. On a phone, "Take photo" opens the camera (FR-CVI-6).
 */
export function FileUploader({ mode, initial = [] }: { mode: "blob" | "local"; initial?: Item[] }) {
  const [items, setItems] = useState<Item[]>(initial);
  const [busy, setBusy] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  async function addFiles(files: FileList | null) {
    if (!files) return;
    setError(null);
    for (const file of Array.from(files)) {
      if (!mimeForName(file.name)) { setError(`"${file.name}" is not an allowed type (PDF, DOC, DOCX, JPG, PNG).`); continue; }
      if (file.size > MAX_FILE_BYTES) { setError(`"${file.name}" is larger than 10 MB.`); continue; }
      setBusy((n) => n + 1);
      try {
        let key: string;
        if (mode === "blob") {
          const res = await upload(`cv/${file.name}`, file, { access: "private", handleUploadUrl: "/api/upload", multipart: file.size > 5 * 1024 * 1024 });
          key = res.pathname;
        } else {
          const res = await fetch(`/api/upload?filename=${encodeURIComponent(file.name)}`, { method: "POST", body: file });
          const json = await res.json();
          if (!res.ok) throw new Error(json.error ?? "Upload failed.");
          key = json.pathname;
        }
        setItems((prev) => [...prev, { key, name: file.name, type: "CV", size: file.size }]);
      } catch (e) {
        setError(`Could not upload "${file.name}": ${(e as Error).message}`);
      } finally {
        setBusy((n) => n - 1);
      }
    }
    if (input.current) input.current.value = "";
  }

  return (
    <div>
      <input type="hidden" name="files" value={JSON.stringify(items.map(({ key, name, type }) => ({ key, name, type })))} />
      <input type="hidden" name="uploading" value={busy > 0 ? "1" : ""} />
      <div className="flex flex-wrap gap-2">
        <label className={`${btn2Cls} cursor-pointer`}>
          Choose files
          <input ref={input} type="file" multiple accept={ACCEPT_ATTR} className="sr-only" onChange={(e) => addFiles(e.target.files)} />
        </label>
        <label className={`${btn2Cls} cursor-pointer sm:hidden`}>
          Take photo
          <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={(e) => addFiles(e.target.files)} />
        </label>
      </div>
      <p className="mt-1 text-xs text-slate-500">PDF, DOC, DOCX, JPG or PNG, up to 10 MB each.</p>
      {busy > 0 && <p role="status" className="mt-2 text-sm text-slate-600">Uploading...</p>}
      {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
      <ul className="mt-2 space-y-2">
        {items.map((it, idx) => (
          <li key={it.key} className="flex flex-wrap items-center gap-2 text-sm">
            <span className="min-w-0 flex-1 truncate">{it.name}</span>
            <select
              aria-label={`Type of ${it.name}`}
              value={it.type}
              onChange={(e) => setItems((p) => p.map((x, i) => (i === idx ? { ...x, type: e.target.value } : x)))}
              className={`${inputCls} w-auto`}
            >
              {DOC_TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
            <button type="button" className={btn2Cls} onClick={() => setItems((p) => p.filter((_, i) => i !== idx))}>Remove</button>
          </li>
        ))}
      </ul>
    </div>
  );
}
