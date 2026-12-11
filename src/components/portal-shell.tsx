"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ChevronDown, Download, LogOut, Menu, X } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { OfflineSyncBanner } from "@/components/offline/offline-sync-banner";
import { usePwaInstall } from "@/components/pwa/pwa-install-context";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  AuroraBackground,
  ChromeOrb,
  GradientRibbon,
} from "@/components/ui/iridescent";
import type { AppRole } from "@/lib/types";

export interface NavItem {
  href: string;
  label: string;
  icon: React.ReactNode;
}

interface PortalShellProps {
  role: AppRole;
  userName: string;
  subtitle?: string;
  navItems: NavItem[];
  children: React.ReactNode;
  modal?: React.ReactNode;
}

const roleLabel: Record<AppRole, string> = {
  participant: "Participant",
  volunteer: "Volunteer",
  organiser: "Organiser",
  judge: "Judge",
};

function initials(name: string) {
  return name
    .replace(/\(.*?\)/g, "")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function displayName(name: string) {
  return name.replace(/\s*\(.*?\)\s*$/, "").trim() || name;
}

export function PortalShell({
  role,
  userName,
  subtitle,
  navItems,
  children,
  modal,
}: PortalShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const { canInstall, isInstalled, triggerInstall } = usePwaInstall();

  const primaryItems = navItems.slice(0, 5);
  const overflowItems = navItems.slice(5);

  async function handleLogout() {
    setSigningOut(true);
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="relative flex min-h-screen flex-col">
      <AuroraBackground />

      <header className="sticky top-0 z-40">
        <GradientRibbon />
        <div className="border-b border-white/60 bg-white/65 backdrop-blur-xl">
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4">
            <div className="flex shrink-0 items-center gap-2.5">
              <button
                type="button"
                onClick={() => setMobileOpen((v) => !v)}
                className="rounded-xl p-1.5 text-slate-600 transition-colors hover:bg-violet-50 hover:text-violet-900 lg:hidden"
                aria-label="Toggle navigation"
                aria-expanded={mobileOpen}
              >
                {mobileOpen ? (
                  <X className="h-5 w-5" />
                ) : (
                  <Menu className="h-5 w-5" />
                )}
              </button>

              <Link
                href={navItems[0]?.href || "/"}
                className="group flex items-center gap-2.5"
              >
                <ChromeOrb
                  size={34}
                  className="transition-transform duration-500 group-hover:scale-105"
                />
                <span className="leading-none">
                  <span className="block font-display text-[14px] font-semibold tracking-tight text-slate-900">
                    OVERTIME <span className="text-iridescent">2026</span>
                  </span>
                  <span className="mt-1 block text-[9px] font-medium uppercase tracking-[0.2em] text-slate-500">
                    Articon · RSET Kochi
                  </span>
                </span>
              </Link>

              <Badge variant="secondary" className="ml-1 hidden sm:inline-flex">
                {roleLabel[role]}
              </Badge>
            </div>

            <nav className="hidden items-center gap-0.5 rounded-full border border-white/70 bg-white/55 p-1 shadow-[0_1px_2px_rgba(76,29,149,.04),0_10px_30px_-18px_rgba(76,29,149,.35)] backdrop-blur-xl lg:flex">
              {primaryItems.map((item) => {
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1.5 text-[12.5px] font-medium transition-all",
                      active
                        ? "btn-iridescent text-white"
                        : "text-slate-600 hover:bg-white/80 hover:text-slate-900"
                    )}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </Link>
                );
              })}

              {overflowItems.length > 0 && (
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setMoreOpen((v) => !v)}
                    className={cn(
                      "inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1.5 text-[12.5px] font-medium transition-all",
                      overflowItems.some((i) => i.href === pathname)
                        ? "btn-iridescent text-white"
                        : "text-slate-600 hover:bg-white/80 hover:text-slate-900"
                    )}
                    aria-expanded={moreOpen}
                  >
                    <span>More</span>
                    <ChevronDown className="h-3.5 w-3.5" />
                  </button>

                  {moreOpen && (
                    <>
                      <div
                        className="fixed inset-0 z-10"
                        onClick={() => setMoreOpen(false)}
                      />
                      <div className="reveal absolute right-0 top-11 z-20 w-56 rounded-2xl border border-white/70 bg-white/90 p-1.5 shadow-[var(--shadow-lift)] backdrop-blur-xl">
                        {overflowItems.map((item) => {
                          const active = pathname === item.href;
                          return (
                            <Link
                              key={item.href}
                              href={item.href}
                              onClick={() => setMoreOpen(false)}
                              className={cn(
                                "flex items-center gap-2 rounded-xl px-3 py-2 text-[13px] font-medium transition-colors",
                                active
                                  ? "bg-violet-50 text-violet-900"
                                  : "text-slate-700 hover:bg-violet-50/70"
                              )}
                            >
                              {item.icon}
                              <span>{item.label}</span>
                            </Link>
                          );
                        })}
                      </div>
                    </>
                  )}
                </div>
              )}
            </nav>

            <div className="flex shrink-0 items-center gap-2">
              <div className="hidden items-center gap-2.5 rounded-full border border-white/70 bg-white/55 py-1 pl-1 pr-3 backdrop-blur-xl xl:flex">
                <span className="bg-grad-primary grid h-8 w-8 place-items-center rounded-full text-[11px] font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,.35)]">
                  {initials(userName)}
                </span>
                <span className="leading-tight">
                  <span className="block max-w-[190px] truncate text-[11.5px] font-semibold text-slate-900">
                    {displayName(userName)}
                  </span>
                  {subtitle && (
                    <span className="block max-w-[190px] truncate text-[10px] text-slate-500">
                      {subtitle}
                    </span>
                  )}
                </span>
              </div>

              {canInstall && !isInstalled && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={triggerInstall}
                  aria-label="Install app"
                  className="gap-1.5"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">App</span>
                </Button>
              )}

              <Button
                variant="ghost"
                size="sm"
                onClick={handleLogout}
                disabled={signingOut}
                aria-label="Sign out"
                className="gap-1.5"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden xl:inline">Sign out</span>
              </Button>
            </div>
          </div>
        </div>

        {mobileOpen && (
          <div className="reveal border-b border-white/60 bg-white/85 px-4 py-3 backdrop-blur-xl lg:hidden">
            <div className="mb-3 flex items-center gap-2.5 border-b border-violet-900/5 pb-3">
              <span className="bg-grad-primary grid h-9 w-9 place-items-center rounded-full text-[11px] font-semibold text-white">
                {initials(userName)}
              </span>
              <div className="min-w-0">
                <p className="truncate text-[13px] font-semibold text-slate-900">
                  {displayName(userName)}
                </p>
                {subtitle && (
                  <p className="truncate text-[11px] text-slate-500">
                    {subtitle}
                  </p>
                )}
              </div>
              <Badge variant="secondary" className="ml-auto">
                {roleLabel[role]}
              </Badge>
            </div>
            <div className="grid grid-cols-2 gap-1">
              {navItems.map((item) => {
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={cn(
                      "flex items-center gap-2 rounded-xl px-3 py-2.5 text-[13px] font-medium transition-colors",
                      active
                        ? "btn-iridescent text-white"
                        : "text-slate-700 hover:bg-violet-50"
                    )}
                  >
                    {item.icon}
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        )}
      </header>

      <main className="relative mx-auto w-full max-w-6xl flex-1 px-4 py-7">
        {(role === "volunteer" || role === "organiser") && (
          <OfflineSyncBanner />
        )}
        <div className="page-enter">{children}</div>
      </main>

      {modal}
    </div>
  );
}
