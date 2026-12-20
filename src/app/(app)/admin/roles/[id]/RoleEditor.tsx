"use client";

import { useActionState } from "react";
import { FormError, FormNotice } from "@/components/AuthCard";
import { CheckboxField, SelectField } from "@/components/fields";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PERMISSIONS, type PermissionDef, type PermissionMap } from "@/lib/permissions";
import { updateRole } from "../actions";

const scopeOptions = [
  { value: "", label: "No access" },
  { value: "OWN", label: "Own only" },
  { value: "ALL", label: "All" },
];

export function RoleEditor({ id, name, description, permissions, locked }: { id: string; name: string; description: string; permissions: PermissionMap; locked: boolean }) {
  const [state, action, pending] = useActionState(updateRole, undefined);
  const groups = [...new Set(PERMISSIONS.map((p) => p.group))];
  return (
    <form action={action} className="space-y-6">
      <input type="hidden" name="id" value={id} />
      <FormError message={state?.error} />
      {state?.saved && <FormNotice>Role saved.</FormNotice>}
      <Card>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="r-name">Name</Label>
            <Input id="r-name" name="name" defaultValue={name} required maxLength={60} disabled={locked} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="r-desc">Description</Label>
            <Input id="r-desc" name="description" defaultValue={description} maxLength={200} disabled={locked} />
          </div>
        </CardContent>
      </Card>

      {groups.map((g) => (
        <Card key={g}>
          <CardHeader>
            <CardTitle>{g}</CardTitle>
            {g === "Candidates" && <CardDescription>&quot;Own only&quot; limits a role to candidates of positions they manage.</CardDescription>}
          </CardHeader>
          <CardContent className="divide-y">
            {PERMISSIONS.filter((p) => p.group === g).map((p) => {
              const d: PermissionDef = p;
              const current = permissions[p.key];
              return (
                <div key={p.key} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <div>
                    <div className="text-sm font-medium">{d.label}</div>
                    <div className="text-sm text-muted-foreground">{d.hint}</div>
                  </div>
                  {d.scoped ? (
                    <SelectField name={`perm:${p.key}`} options={scopeOptions} defaultValue={current ?? ""} disabled={locked} aria-label={d.label} className="w-40" />
                  ) : (
                    <CheckboxField id={`perm-${p.key}`} name={`perm:${p.key}`} defaultChecked={!!current} label="Allowed" disabled={locked} />
                  )}
                </div>
              );
            })}
          </CardContent>
        </Card>
      ))}

      {locked ? (
        <p className="text-sm text-muted-foreground">The Admin role always has every permission, so it cannot be edited.</p>
      ) : (
        <div className="flex gap-2">
          <Button type="submit" disabled={pending}>{pending ? "Saving..." : "Save role"}</Button>
        </div>
      )}
    </form>
  );
}
