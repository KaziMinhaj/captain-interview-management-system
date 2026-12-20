"use client";

import { useState, type ComponentProps } from "react";
import { UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { IntakeForm } from "./IntakeForm";

export function AddCandidateDialog(props: ComponentProps<typeof IntakeForm>) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button />}>
        <UserPlus /> Add candidate
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Add candidate</DialogTitle>
          <DialogDescription>Name and either phone or email are required.</DialogDescription>
        </DialogHeader>
        {open && <IntakeForm {...props} />}
      </DialogContent>
    </Dialog>
  );
}
