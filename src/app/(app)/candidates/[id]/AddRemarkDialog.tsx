"use client";

import { useState } from "react";
import { MessageSquarePlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { RemarkForm } from "./Forms";

export function AddRemarkDialog({ candidateId }: { candidateId: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button />}>
        <MessageSquarePlus /> Add remark
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Add remark</DialogTitle>
          <DialogDescription>Add a note, call or interview remark to this profile.</DialogDescription>
        </DialogHeader>
        {open && <RemarkForm candidateId={candidateId} onDone={() => setOpen(false)} />}
      </DialogContent>
    </Dialog>
  );
}
