"use client";

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DocumentForm } from "./Forms";

export function UploadCvDialog({ candidateId, storageMode, open, setOpen }: { candidateId: string; storageMode: "blob" | "local"; open: boolean; setOpen: (v: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Upload CV</DialogTitle>
          <DialogDescription>A profile has one CV. It is saved as soon as it uploads. To replace it later, remove the current one in the Documents tab first.</DialogDescription>
        </DialogHeader>
        {open && <DocumentForm candidateId={candidateId} storageMode={storageMode} fixedType="CV" onDone={() => setOpen(false)} />}
      </DialogContent>
    </Dialog>
  );
}
