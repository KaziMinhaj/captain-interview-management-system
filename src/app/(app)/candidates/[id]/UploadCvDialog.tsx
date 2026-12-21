"use client";

import { useState } from "react";
import { Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { DocumentForm } from "./Forms";

export function UploadCvDialog({ candidateId, storageMode }: { candidateId: string; storageMode: "blob" | "local" }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button className="w-full" />}>
        <Upload /> Upload CV
      </DialogTrigger>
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
