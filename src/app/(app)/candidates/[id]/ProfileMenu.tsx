"use client";

import { useState, type ComponentProps } from "react";
import Link from "next/link";
import { Download, EllipsisVertical, Pencil, RefreshCw, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { EditDetailsDialog } from "./EditDetailsDialog";
import { UpdateStatusDialog } from "./UpdateStatusDialog";
import { UploadCvDialog } from "./UploadCvDialog";

type Edit = ComponentProps<typeof EditDetailsDialog>;
type Status = ComponentProps<typeof UpdateStatusDialog>;

/** The three-dot menu holding every action on a profile. Each dialog opens from its menu item. */
export function ProfileMenu({ candidateId, cvId, canUploadCv, storageMode, status, edit }: {
  candidateId: string;
  cvId: string | null;
  canUploadCv: boolean;
  storageMode: "blob" | "local";
  status: Pick<Status, "apps" | "reasons"> | null;
  edit: Pick<Edit, "candidate" | "sources"> | null;
}) {
  const [dialog, setDialog] = useState<"status" | "edit" | "cv" | null>(null);
  const close = (v: boolean) => { if (!v) setDialog(null); };
  const hasActions = !!(cvId || canUploadCv || status || edit);
  if (!hasActions) return null;
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="ghost" size="icon" aria-label="Profile actions" />}>
          <EllipsisVertical />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-48">
          {cvId && (
            <DropdownMenuItem render={<Link href={`/api/files/${cvId}?download=1`} prefetch={false} />}>
              <Download /> Download CV
            </DropdownMenuItem>
          )}
          {!cvId && canUploadCv && (
            <DropdownMenuItem onClick={() => setDialog("cv")}><Upload /> Upload CV</DropdownMenuItem>
          )}
          {status && <DropdownMenuItem onClick={() => setDialog("status")}><RefreshCw /> Update status</DropdownMenuItem>}
          {edit && <DropdownMenuItem onClick={() => setDialog("edit")}><Pencil /> Edit details</DropdownMenuItem>}
        </DropdownMenuContent>
      </DropdownMenu>
      {status && <UpdateStatusDialog candidateId={candidateId} apps={status.apps} reasons={status.reasons} open={dialog === "status"} setOpen={close} />}
      {edit && <EditDetailsDialog candidate={edit.candidate} sources={edit.sources} open={dialog === "edit"} setOpen={close} />}
      {canUploadCv && <UploadCvDialog candidateId={candidateId} storageMode={storageMode} open={dialog === "cv"} setOpen={close} />}
    </>
  );
}
