import "server-only";
import fs from "node:fs/promises";
import { createReadStream, createWriteStream } from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import { del, get } from "@vercel/blob";
import { MAX_FILE_BYTES } from "@/lib/files";

/**
 * File storage. Production uses a private Vercel Blob store (BLOB_READ_WRITE_TOKEN set).
 * Without a token (local dev) files go to ./.uploads. Files are only ever served
 * through /api/files/[id], which checks permissions.
 */
export const storageMode = (): "blob" | "local" => (process.env.BLOB_READ_WRITE_TOKEN ? "blob" : "local");

const ROOT = path.resolve(/*turbopackIgnore: true*/ process.env.UPLOAD_DIR ?? ".uploads");

function localPath(key: string) {
  const full = path.resolve(/*turbopackIgnore: true*/ ROOT, key);
  if (!full.startsWith(ROOT + path.sep)) throw new Error("Invalid file key");
  return full;
}

export type StoredFile = { stream: ReadableStream<Uint8Array>; size: number };

export async function saveLocal(key: string, body: ReadableStream<Uint8Array>): Promise<number> {
  const file = localPath(key);
  await fs.mkdir(/*turbopackIgnore: true*/ path.dirname(file), { recursive: true });
  const out = createWriteStream(/*turbopackIgnore: true*/ file);
  let size = 0;
  try {
    const reader = body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_FILE_BYTES) throw new Error("File is larger than 10 MB.");
      if (!out.write(value)) await new Promise<void>((r) => out.once("drain", () => r()));
    }
    await new Promise<void>((resolve, reject) => out.end((e: unknown) => (e ? reject(e) : resolve())));
    return size;
  } catch (e) {
    out.destroy();
    await fs.rm(/*turbopackIgnore: true*/ file, { force: true });
    throw e;
  }
}

export async function openFile(key: string): Promise<StoredFile | null> {
  if (storageMode() === "blob") {
    const res = await get(key, { access: "private" });
    if (!res || res.statusCode !== 200) return null;
    return { stream: res.stream, size: res.blob.size };
  }
  try {
    const file = localPath(key);
    const stat = await fs.stat(/*turbopackIgnore: true*/ file);
    return { stream: Readable.toWeb(createReadStream(/*turbopackIgnore: true*/ file)) as ReadableStream<Uint8Array>, size: stat.size };
  } catch {
    return null;
  }
}

/** Deletes a stored file. A file that is already gone is not an error. */
export async function deleteFile(key: string): Promise<void> {
  if (storageMode() === "blob") {
    await del(key);
    return;
  }
  await fs.rm(/*turbopackIgnore: true*/ localPath(key), { force: true });
}

/** First `n` bytes of a stored file (used for content-type sniffing). */
export async function readHead(key: string, n = 8): Promise<Uint8Array | null> {
  const f = await openFile(key);
  if (!f) return null;
  const reader = f.stream.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (total < n) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    total += value.byteLength;
  }
  await reader.cancel().catch(() => {});
  return Buffer.concat(chunks).subarray(0, n);
}

export async function readAll(key: string): Promise<Buffer | null> {
  const f = await openFile(key);
  if (!f) return null;
  return Buffer.from(await new Response(f.stream).arrayBuffer());
}

export async function fileSize(key: string): Promise<number | null> {
  return (await openFile(key).then(async (f) => {
    if (!f) return null;
    const size = f.size;
    await f.stream.cancel().catch(() => {});
    return size;
  })) ?? null;
}
