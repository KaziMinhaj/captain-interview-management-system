"use client";

import { useRef, useState } from "react";
import { upload } from "@vercel/blob/client";
import { CameraIcon, FileUpIcon, Loader2Icon, XIcon } from "lucide-react";
import { ACCEPT_ATTR, MAX_FILE_BYTES, mimeForName } from "@/lib/files";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

type Item = { key: string; name: string; type: string; size: number };

const DOC_TYPES = [
  { value: "CV", label: "CV" },
  { value: "CERTIFICATE", label: "Certificate" },
  { value: "ID_COPY", label: "ID copy" },
  { value: "OFFER_LETTER", label: "Offer letter" },
  { value: "OTHER", label: "Other" },
];

/**
 * Uploads files as soon as they are chosen and exposes them to the surrounding form
 * as a JSON hidden field named `files`. On a phone, "Take photo" opens the camera (FR-CVI-6).
 */
export function FileUploader({ mode, initial = [], onComplete, multiple = true }: { mode: "blob" | "local"; initial?: Item[]; onComplete?: (items: Item[]) => void; multiple?: boolean }) {
  const [items, setItems] = useState<Item[]>(initial);
  const [busy, setBusy] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);

  async function addFiles(files: FileList | null) {
    if (!files) return;
    setError(null);
    const done: Item[] = [];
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
        const item = { key, name: file.name, type: "CV", size: file.size };
        if (onComplete) done.push(item);
        else setItems((prev) => [...prev, item]);
      } catch (e) {
        setError(`Could not upload "${file.name}": ${(e as Error).message}`);
      } finally {
        setBusy((n) => n - 1);
      }
    }
    if (done.length > 0) onComplete?.(done);
    if (input.current) input.current.value = "";
    if (camera.current) camera.current.value = "";
  }

  return (
    <div>
      <input type="hidden" name="files" value={JSON.stringify(items.map(({ key, name, type }) => ({ key, name, type })))} />
      <input type="hidden" name="uploading" value={busy > 0 ? "1" : ""} />
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" onClick={() => input.current?.click()}>
          <FileUpIcon /> {multiple ? "Choose files" : "Choose file"}
        </Button>
        <input ref={input} type="file" multiple={multiple} accept={ACCEPT_ATTR} className="sr-only" aria-label="Choose files" tabIndex={-1} onChange={(e) => addFiles(e.target.files)} />
        <Button type="button" variant="outline" className="sm:hidden" onClick={() => camera.current?.click()}>
          <CameraIcon /> Take photo
        </Button>
        <input ref={camera} type="file" accept="image/*" capture="environment" className="sr-only" aria-label="Take photo" tabIndex={-1} onChange={(e) => addFiles(e.target.files)} />
      </div>
      <p className="mt-1 text-xs text-muted-foreground">PDF, DOC, DOCX, JPG or PNG, up to 10 MB each.</p>
      {busy > 0 && (
        <p role="status" className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2Icon className="size-4 animate-spin" /> Uploading...
        </p>
      )}
      {error && (
        <Alert variant="destructive" role="alert" className="mt-2">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      <ul className="mt-2 space-y-2">
        {items.map((it, idx) => (
          <li key={it.key} className="flex flex-wrap items-center gap-2 text-sm">
            <span className="min-w-0 flex-1 truncate">{it.name}</span>
            <Select
              items={DOC_TYPES}
              value={it.type}
              onValueChange={(v) => setItems((p) => p.map((x, i) => (i === idx ? { ...x, type: v as string } : x)))}
            >
              <SelectTrigger aria-label={`Type of ${it.name}`} className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {DOC_TYPES.map((d) => <SelectItem key={d.value} value={d.value}>{d.label}</SelectItem>)}
              </SelectContent>
            </Select>
            <Button type="button" variant="ghost" size="sm" onClick={() => setItems((p) => p.filter((_, i) => i !== idx))}>
              <XIcon /> Remove
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}
