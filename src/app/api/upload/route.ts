import { NextResponse } from "next/server";
import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { randomUUID } from "node:crypto";
import { getSession } from "@/lib/session";
import { can } from "@/lib/authz";
import { ALLOWED_TYPES, MAX_FILE_BYTES, mimeForName, safeFileName } from "@/lib/files";
import { saveLocal, storageMode } from "@/lib/storage";

async function authorized() {
  const session = await getSession();
  return session && (can(session.user, "candidate.create") || can(session.user, "candidate.edit")) ? session.user : null;
}

export async function POST(request: Request) {
  const user = await authorized();
  if (!user) return NextResponse.json({ error: "Not allowed" }, { status: 401 });

  // Production: browser uploads straight to Blob using a short-lived token from here.
  if (storageMode() === "blob") {
    const body = (await request.json()) as HandleUploadBody;
    try {
      const json = await handleUpload({
        body,
        request,
        onBeforeGenerateToken: async (pathname) => {
          if (!pathname.startsWith("cv/") || !mimeForName(pathname)) throw new Error("File type not allowed.");
          return {
            allowedContentTypes: Object.values(ALLOWED_TYPES),
            maximumSizeInBytes: MAX_FILE_BYTES,
            addRandomSuffix: true,
          };
        },
      });
      return NextResponse.json(json);
    } catch (e) {
      return NextResponse.json({ error: (e as Error).message }, { status: 400 });
    }
  }

  // Local development: write to ./.uploads
  const name = new URL(request.url).searchParams.get("filename") ?? "";
  if (!mimeForName(name)) return NextResponse.json({ error: "File type not allowed." }, { status: 400 });
  if (!request.body) return NextResponse.json({ error: "Empty upload." }, { status: 400 });
  const key = `cv/${randomUUID()}-${safeFileName(name)}`;
  try {
    await saveLocal(key, request.body);
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
  return NextResponse.json({ pathname: key });
}
