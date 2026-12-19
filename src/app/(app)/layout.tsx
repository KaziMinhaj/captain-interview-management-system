import Link from "next/link";
import type { ReactNode } from "react";
import { can } from "@/lib/authz";
import { requireUser } from "@/lib/session";
import { logout } from "@/app/login/actions";
import { Button } from "@/components/ui/button";
import { LinkButton } from "@/components/LinkButton";
import { Separator } from "@/components/ui/separator";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const user = await requireUser();
  const admin = can(user, "users.manage");
  return (
    <div className="min-h-screen bg-muted/40">
      <header className="border-b bg-background">
        <nav aria-label="Main" className="mx-auto flex max-w-6xl flex-wrap items-center gap-1 px-4 py-2">
          <Link href="/" className="mr-3 font-semibold text-primary">IMS</Link>
          <LinkButton href="/" variant="ghost" size="sm">Candidates</LinkButton>
          {can(user, "candidate.write") && <LinkButton href="/candidates/new" variant="ghost" size="sm">Add candidate</LinkButton>}
          {can(user, "candidate.write") && <LinkButton href="/waiting" variant="ghost" size="sm">Waiting list</LinkButton>}
          {can(user, "job.write") && <LinkButton href="/jobs" variant="ghost" size="sm">Positions</LinkButton>}
          {admin && (
            <>
              <Separator orientation="vertical" className="mx-1 h-5" />
              <LinkButton href="/admin/users" variant="ghost" size="sm">Users</LinkButton>
              <LinkButton href="/admin/lists" variant="ghost" size="sm">Lists</LinkButton>
              <LinkButton href="/admin/audit" variant="ghost" size="sm">Audit log</LinkButton>
            </>
          )}
          <span className="ml-auto text-sm text-muted-foreground">{user.name} ({user.role.toLowerCase().replace("_", " ")})</span>
          <LinkButton href="/account/password" variant="ghost" size="sm">Change password</LinkButton>
          <form action={logout}>
            <Button type="submit" variant="outline" size="sm">Sign out</Button>
          </form>
        </nav>
      </header>
      <main className="mx-auto max-w-6xl p-4">{children}</main>
    </div>
  );
}
