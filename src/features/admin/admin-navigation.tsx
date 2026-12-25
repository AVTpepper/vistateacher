"use client";

import {
  Activity,
  BadgeCheck,
  Flag,
  LayoutDashboard,
  UsersRound,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/utils";

const navigation = [
  ["Overview", "/admin", LayoutDashboard],
  ["Users", "/admin/users", UsersRound],
  ["Content", "/admin/content", Activity],
  ["Reports", "/admin/reports", Flag],
  ["Deletions", "/admin/deletions", UsersRound],
  ["Verification", "/admin/verification", BadgeCheck],
] as const;

export function AdminNavigation() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Administration"
      className="grid grid-cols-2 gap-1 sm:grid-cols-3 xl:flex"
    >
      {navigation.map(([label, href, Icon]) => {
        const active =
          href === "/admin"
            ? pathname === href
            : pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "hover:bg-muted flex h-11 shrink-0 items-center gap-2 rounded-2xl px-3 text-xs font-bold",
              active && "bg-primary text-primary-foreground hover:bg-primary",
            )}
          >
            <Icon aria-hidden="true" className="size-4" />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
