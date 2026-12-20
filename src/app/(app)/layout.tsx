import type { ReactNode } from "react";
import { can } from "@/lib/authz";
import { requireUser } from "@/lib/session";
import { logout } from "@/app/login/actions";
import { AppBreadcrumb } from "@/components/AppBreadcrumb";
import { AppSidebar } from "@/components/AppSidebar";
import { Separator } from "@/components/ui/separator";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const user = await requireUser();
  return (
    <SidebarProvider>
      <AppSidebar
        name={user.name}
        role={user.role.toLowerCase().replace("_", " ")}
        canWrite={can(user, "candidate.write")}
        canJobs={can(user, "job.write")}
        admin={can(user, "users.manage")}
        signOut={logout}
      />
      <SidebarInset>
        <header className="flex h-12 shrink-0 items-center gap-2 border-b px-4">
          <SidebarTrigger className="-ml-1" />
          <Separator orientation="vertical" className="mx-2 data-[orientation=vertical]:h-4" />
          <AppBreadcrumb />
        </header>
        <main className="flex min-w-0 flex-1 flex-col gap-4 p-4 md:gap-6 md:p-6">{children}</main>
      </SidebarInset>
    </SidebarProvider>
  );
}
