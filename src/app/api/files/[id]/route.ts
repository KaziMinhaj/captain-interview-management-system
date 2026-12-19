import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { getSession } from "@/lib/session";
import { canViewCandidate } from "@/lib/access";
import { isInlinePreviewable, safeFileName } from "@/lib/files";
import { openFile } from "@/lib/storage";

/** Permission-checked file download / inline preview (FR-PRO-2). */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session || session.user.mustChangePassword) return new NextResponse("Unauthorized", { status: 401 });

  const doc = await db.document.findUnique({ where: { id: (await params).id } });
  // Same 404 for "missing" and "not allowed" so ids cannot be probed.
  if (!doc || !(await canViewCandidate(session.user, doc.candidateId))) return new NextResponse("Not found", { status: 404 });

  const file = await openFile(doc.blobKey);
  if (!file) return new NextResponse("File missing", { status: 404 });

  const asDownload = new URL(request.url).searchParams.has("download") || !isInlinePreviewable(doc.mimeType);
  if (asDownload) await audit({ actorId: session.user.id, action: "document.downloaded", targetType: "Document", targetId: doc.id });

  return new NextResponse(file.stream, {
    headers: {
      "Content-Type": doc.mimeType,
      "Content-Length": String(file.size),
      "Content-Disposition": `${asDownload ? "attachment" : "inline"}; filename="${safeFileName(doc.fileName)}"`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
