"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  BarChart3,
  Cloud,
  FolderKanban,
  LayoutDashboard,
  Menu,
  Plus,
  Settings,
  Wallet,
} from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { useSettings } from "@/components/providers/settings-provider";
import { buttonVariants } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { initials } from "@/lib/format";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/projects", label: "My Projects", icon: FolderKanban },
  { href: "/reports", label: "Reports", icon: BarChart3 },
  { href: "/settings", label: "Settings", icon: Settings },
];

function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  if (href === "/projects") return pathname === "/projects" || (pathname.startsWith("/projects/") && pathname !== "/projects/new");
  return pathname.startsWith(href);
}

function Brand() {
  return (
    <Link href="/" className="flex items-center gap-2.5 px-2">
      <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
        <Wallet className="size-4" />
      </span>
      <span className="text-[15px] font-semibold tracking-tight">Earnings Tracker</span>
    </Link>
  );
}

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const { user } = useAuth();
  const { settings } = useSettings();
  const name = settings.profile.name || user?.email?.split("@")[0] || "You";

  return (
    <div className="flex h-full flex-col gap-5 p-3">
      <div className="pt-2">
        <Brand />
      </div>

      <Link
        href="/projects/new"
        onClick={onNavigate}
        className={cn(buttonVariants({ size: "lg" }), "h-10 w-full justify-center gap-2 rounded-lg text-sm shadow-sm")}
      >
        <Plus className="size-4" /> Add Project
      </Link>

      <nav className="flex flex-col gap-0.5" aria-label="Main">
        {NAV.map(({ href, label, icon: Icon }) => {
          const active = isActive(pathname, href);
          return (
            <Link
              key={href}
              href={href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-sm font-medium text-sidebar-foreground transition-colors",
                active ? "bg-card text-foreground shadow-(--shadow-card) ring-1 ring-border" : "hover:bg-sidebar-accent",
              )}
            >
              <Icon className={cn("size-4", active ? "text-foreground" : "text-muted-foreground")} />
              {label}
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto space-y-2">
        <div className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs text-muted-foreground">
          <Cloud className="size-3.5" />
          Synced with Supabase
        </div>
        <Link
          href="/settings"
          onClick={onNavigate}
          className="flex items-center gap-2.5 rounded-lg px-2 py-2 transition-colors hover:bg-sidebar-accent"
        >
          <span className="flex size-8 items-center justify-center rounded-full bg-card text-xs font-semibold ring-1 ring-border">
            {initials(name)}
          </span>
          <span className="min-w-0">
            <span className="block truncate text-sm font-medium">{name}</span>
            <span className="block truncate text-xs text-muted-foreground">
              {settings.profile.business || user?.email || "Personal workspace"}
            </span>
          </span>
        </Link>
      </div>
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="flex min-h-svh bg-surface">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 border-r border-sidebar-border bg-sidebar lg:block">
        <SidebarContent />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col lg:pl-60">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b bg-background/90 px-4 backdrop-blur lg:hidden">
          <button
            type="button"
            onClick={() => setOpen(true)}
            className={cn(buttonVariants({ variant: "ghost", size: "icon" }))}
            aria-label="Open menu"
          >
            <Menu className="size-5" />
          </button>
          <Brand />
          <Link
            href="/projects/new"
            className={cn(buttonVariants({ size: "icon" }))}
            aria-label="Add project"
          >
            <Plus className="size-4" />
          </Link>
        </header>

        <main className="flex-1 lg:py-2 lg:pr-2">
          <div className="min-h-full bg-background lg:rounded-xl lg:border lg:shadow-(--shadow-card)">
            <div className="mx-auto w-full max-w-[1240px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</div>
          </div>
        </main>
      </div>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="left" className="w-72 bg-sidebar p-0" showCloseButton={false}>
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <SidebarContent onNavigate={() => setOpen(false)} />
        </SheetContent>
      </Sheet>
    </div>
  );
}
