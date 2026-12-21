"use client";

import { useState } from "react";
import { FilePlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { DocumentForm } from "./Forms";

export function AddDocumentDialog({ candidateId, storageMode }: { candidateId: string; storageMode: "blob" | "local" }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button />}>
        <FilePlus /> Add document
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Add document</DialogTitle>
          <DialogDescription>Choose the type, then the files. They are saved to the profile as soon as they upload. A newer CV never replaces an older one.</DialogDescription>
        </DialogHeader>
        {open && <DocumentForm candidateId={candidateId} storageMode={storageMode} onDone={() => setOpen(false)} />}
      </DialogContent>
    </Dialog>
  );
}
