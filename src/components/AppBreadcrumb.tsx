"use client";

import { Fragment } from "react";
import { usePathname } from "next/navigation";
import {
  Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";

const LABELS: Record<string, string> = {
  candidates: "Candidates",
  new: "Add candidate",
  waiting: "Waiting list",
  jobs: "Positions",
  admin: "Administration",
  users: "Users",
  lists: "Lists",
  roles: "Roles",
  statuses: "Statuses",
  audit: "Audit log",
  account: "Account",
  password: "Change password",
};

export function AppBreadcrumb() {
  const segs = usePathname().split("/").filter(Boolean);
  const crumbs: { href: string; label: string }[] = [{ href: "/", label: segs.length === 0 || segs[0] === "candidates" ? "Candidates" : "Home" }];
  let href = "";
  segs.forEach((s, i) => {
    href += `/${s}`;
    if (s === "candidates" && segs.length > 1 && segs[1] !== "new") return; // /candidates itself has no page
    if (s === "candidates" && segs[1] === "new") return;
    if (s === "admin" || s === "account") { crumbs.push({ href: "", label: LABELS[s] }); return; }
    crumbs.push({ href, label: LABELS[s] ?? (segs[i - 1] === "candidates" ? "Profile" : s) });
  });
  return (
    <Breadcrumb>
      <BreadcrumbList>
        {crumbs.map((c, i) => (
          <Fragment key={i}>
            {i > 0 && <BreadcrumbSeparator />}
            <BreadcrumbItem>
              {i === crumbs.length - 1 ? (
                <BreadcrumbPage>{c.label}</BreadcrumbPage>
              ) : c.href ? (
                <BreadcrumbLink href={c.href}>{c.label}</BreadcrumbLink>
              ) : (
                <span>{c.label}</span>
              )}
            </BreadcrumbItem>
          </Fragment>
        ))}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
