import Link from "next/link";
import type { ReactNode } from "react";
import { can } from "@/lib/authz";
import { requireUser } from "@/lib/session";
import { logout } from "@/app/login/actions";
import { btn2Cls } from "@/components/ui";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const user = await requireUser();
  const admin = can(user, "users.manage");
  const link = "rounded px-2 py-1 text-sm text-slate-700 hover:bg-slate-100";
  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <nav aria-label="Main" className="mx-auto flex max-w-6xl flex-wrap items-center gap-2 px-4 py-3">
          <Link href="/" className="mr-4 font-semibold text-indigo-700">IMS</Link>
          <Link href="/" className={link}>Candidates</Link>
          {admin && (
            <>
              <Link href="/admin/users" className={link}>Users</Link>
              <Link href="/admin/lists" className={link}>Lists</Link>
              <Link href="/admin/audit" className={link}>Audit log</Link>
            </>
          )}
          <span className="ml-auto text-sm text-slate-500">{user.name} ({user.role.toLowerCase().replace("_", " ")})</span>
          <form action={logout}>
            <button className={btn2Cls}>Sign out</button>
          </form>
        </nav>
      </header>
      <main className="mx-auto max-w-6xl p-4">{children}</main>
    </div>
  );
}
