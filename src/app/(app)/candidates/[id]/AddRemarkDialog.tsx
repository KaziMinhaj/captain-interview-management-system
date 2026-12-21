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
          <DialogDescription>A note, a call or an interview remark. It is recorded with your name and the time.</DialogDescription>
        </DialogHeader>
        {open && <RemarkForm candidateId={candidateId} onDone={() => setOpen(false)} />}
      </DialogContent>
    </Dialog>
  );
}
