"use client";

import { useState, useTransition } from "react";
import { Plus } from "lucide-react";
import { SelectField } from "@/components/fields";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createJob } from "./actions";

type Opt = { value: string; label: string };

export function AddJobDialog({ managers, statusOptions, typeOptions }: { managers: Opt[]; statusOptions: Opt[]; typeOptions: Opt[] }) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button />}>
        <Plus /> Add position
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Add a position</DialogTitle>
          <DialogDescription>New positions can be chosen when adding candidates once they are open.</DialogDescription>
        </DialogHeader>
        <form
          action={(fd) => start(async () => { await createJob(fd); setOpen(false); })}
          className="grid gap-3 sm:grid-cols-2"
        >
          <div className="space-y-1.5 sm:col-span-2"><Label htmlFor="j-title">Title</Label><Input id="j-title" name="title" required /></div>
          <div className="space-y-1.5"><Label htmlFor="j-dept">Department</Label><Input id="j-dept" name="department" /></div>
          <div className="space-y-1.5"><Label htmlFor="j-loc">Location</Label><Input id="j-loc" name="location" /></div>
          <div className="space-y-1.5">
            <Label htmlFor="j-type">Employment type</Label>
            <SelectField id="j-type" name="employmentType" defaultValue="FULL_TIME" options={typeOptions} />
          </div>
          <div className="space-y-1.5"><Label htmlFor="j-open">Openings</Label><Input id="j-open" name="openings" type="number" min={1} defaultValue={1} /></div>
          <div className="space-y-1.5">
            <Label htmlFor="j-status">Status</Label>
            <SelectField id="j-status" name="status" defaultValue="OPEN" options={statusOptions} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="j-hm">Hiring manager</Label>
            <SelectField id="j-hm" name="hiringManagerId" placeholder="None" options={[{ value: "", label: "None" }, ...managers]} />
          </div>
          <div className="flex justify-end gap-2 sm:col-span-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={pending}>{pending ? "Adding..." : "Add position"}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
