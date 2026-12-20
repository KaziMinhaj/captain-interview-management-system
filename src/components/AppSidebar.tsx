"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ClipboardList, Clock, History, KeyRound, ListChecks, LogOut, UserPlus, Users, Briefcase, UsersRound } from "lucide-react";
import {
  Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupLabel, SidebarHeader,
  SidebarMenu, SidebarMenuButton, SidebarMenuItem,
} from "@/components/ui/sidebar";

type Props = {
  name: string;
  role: string;
  canWrite: boolean;
  canJobs: boolean;
  admin: boolean;
  signOut: () => void | Promise<void>;
};

function Item({ pathname, href, label, icon: Icon }: { pathname: string; href: string; label: string; icon: typeof Users }) {
  const isActive = href === "/" ? pathname === "/" : pathname.startsWith(href);
  return (
    <SidebarMenuItem>
      <SidebarMenuButton isActive={isActive} tooltip={label} render={<Link href={href} />}>
        <Icon />
        <span>{label}</span>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
}

export function AppSidebar({ name, role, canWrite, canJobs, admin, signOut }: Props) {
  const pathname = usePathname();
  return (
    <Sidebar collapsible="offcanvas" variant="inset">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" render={<Link href="/" />}>
              <ClipboardList className="!size-5" />
              <span className="text-base font-semibold">Interview Management</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Recruiting</SidebarGroupLabel>
          <SidebarMenu>
            <Item pathname={pathname} href="/" label="Candidates" icon={UsersRound} />
            {canWrite && <Item pathname={pathname} href="/candidates/new" label="Add candidate" icon={UserPlus} />}
            {canWrite && <Item pathname={pathname} href="/waiting" label="Waiting list" icon={Clock} />}
            {canJobs && <Item pathname={pathname} href="/jobs" label="Positions" icon={Briefcase} />}
          </SidebarMenu>
        </SidebarGroup>
        {admin && (
          <SidebarGroup>
            <SidebarGroupLabel>Administration</SidebarGroupLabel>
            <SidebarMenu>
              <Item pathname={pathname} href="/admin/users" label="Users" icon={Users} />
              <Item pathname={pathname} href="/admin/lists" label="Lists" icon={ListChecks} />
              <Item pathname={pathname} href="/admin/audit" label="Audit log" icon={History} />
            </SidebarMenu>
          </SidebarGroup>
        )}
      </SidebarContent>
      <SidebarFooter>
        <div className="px-2 py-1 text-sm">
          <div className="font-medium">{name}</div>
          <div className="text-xs text-muted-foreground capitalize">{role}</div>
        </div>
        <SidebarMenu>
          <Item pathname={pathname} href="/account/password" label="Change password" icon={KeyRound} />
          <SidebarMenuItem>
            <form action={signOut}>
              <SidebarMenuButton type="submit" tooltip="Sign out">
                <LogOut />
                <span>Sign out</span>
              </SidebarMenuButton>
            </form>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
