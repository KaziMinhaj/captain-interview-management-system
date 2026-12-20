"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ClipboardList, Clock, History, ListChecks, ShieldCheck, Tags, UserPlus, Users, Briefcase, UsersRound } from "lucide-react";
import { NavUser } from "@/components/NavUser";
import {
  Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupLabel, SidebarHeader,
  SidebarMenu, SidebarMenuButton, SidebarMenuItem,
} from "@/components/ui/sidebar";

type Props = {
  name: string;
  email: string;
  show: Record<"candidates" | "add" | "waiting" | "jobs" | "users" | "roles" | "lists" | "audit", boolean>;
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

export function AppSidebar({ name, email, show, signOut }: Props) {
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
        {(show.candidates || show.add || show.waiting || show.jobs) && (
          <SidebarGroup>
            <SidebarGroupLabel>Recruiting</SidebarGroupLabel>
            <SidebarMenu>
              {show.candidates && <Item pathname={pathname} href="/" label="Candidates" icon={UsersRound} />}
              {show.add && <Item pathname={pathname} href="/candidates/new" label="Add candidate" icon={UserPlus} />}
              {show.waiting && <Item pathname={pathname} href="/waiting" label="Waiting list" icon={Clock} />}
              {show.jobs && <Item pathname={pathname} href="/jobs" label="Positions" icon={Briefcase} />}
            </SidebarMenu>
          </SidebarGroup>
        )}
        {(show.users || show.roles || show.lists || show.audit) && (
          <SidebarGroup>
            <SidebarGroupLabel>Administration</SidebarGroupLabel>
            <SidebarMenu>
              {show.users && <Item pathname={pathname} href="/admin/users" label="Users" icon={Users} />}
              {show.roles && <Item pathname={pathname} href="/admin/roles" label="Roles" icon={ShieldCheck} />}
              {show.lists && <Item pathname={pathname} href="/admin/statuses" label="Statuses" icon={Tags} />}
              {show.lists && <Item pathname={pathname} href="/admin/lists" label="Lists" icon={ListChecks} />}
              {show.audit && <Item pathname={pathname} href="/admin/audit" label="Audit log" icon={History} />}
            </SidebarMenu>
          </SidebarGroup>
        )}
      </SidebarContent>
      <SidebarFooter>
        <NavUser name={name} email={email} signOut={signOut} />
      </SidebarFooter>
    </Sidebar>
  );
}
