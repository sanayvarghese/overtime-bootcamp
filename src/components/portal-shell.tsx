"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { ChevronDown, Download, LogOut, Menu, Settings, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { clearAllUserOfflineCaches } from "@/lib/query-persistence";
import { OfflineSyncBanner } from "@/components/offline/offline-sync-banner";
import { usePwaInstall } from "@/components/pwa/pwa-install-context";
import {
  AuroraBackground,
  ChromeOrb,
} from "@/components/ui/iridescent";
import { getSettingsHref } from "@/lib/portal-nav";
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
  const queryClient = useQueryClient();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const { canInstall, isInstalled, triggerInstall } = usePwaInstall();

  const userMenuRef = useRef<HTMLDivElement>(null);
  const userTriggerRef = useRef<HTMLButtonElement>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pointerDownRef = useRef(false);
  const suppressFocusOpenRef = useRef(false);

  const primaryItems = navItems.slice(0, 4);
  const overflowItems = navItems.slice(4);
  const settingsHref = getSettingsHref(role);
  const showInstallOption = canInstall && !isInstalled;

  function clearCloseTimer() {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }

  function openUserMenu() {
    clearCloseTimer();
    setMoreOpen(false);
    setUserMenuOpen(true);
  }

  function focusMenuItem(index: number) {
    const items = userMenuRef.current?.querySelectorAll<HTMLElement>(
      '[role="menuitem"]'
    );
    if (!items || items.length === 0) return;
    const bounded = ((index % items.length) + items.length) % items.length;
    items[bounded]?.focus();
  }

  function scheduleCloseUserMenu() {
    clearCloseTimer();
    closeTimerRef.current = setTimeout(() => {
      setUserMenuOpen(false);
    }, 120);
  }

  useEffect(() => {
    return () => clearCloseTimer();
  }, []);

  useEffect(() => {
    setUserMenuOpen(false);
    setMobileOpen(false);
    setMoreOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!userMenuOpen) return;

    function handlePointerDown(event: PointerEvent) {
      if (
        userMenuRef.current &&
        !userMenuRef.current.contains(event.target as Node)
      ) {
        setUserMenuOpen(false);
      }
    }

    function handleFocusIn(event: FocusEvent) {
      if (
        userMenuRef.current &&
        !userMenuRef.current.contains(event.target as Node)
      ) {
        setUserMenuOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        suppressFocusOpenRef.current = true;
        setUserMenuOpen(false);
        userTriggerRef.current?.focus();
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("focusin", handleFocusIn);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("focusin", handleFocusIn);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [userMenuOpen]);

  async function handleLogout() {
    setSigningOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
      try {
        const supabase = createClient();
        await supabase.auth.signOut({ scope: "local" });
      } catch {
        // Ignore local signOut errors
      }
    } finally {
      await clearAllUserOfflineCaches(queryClient).catch(() => {});
      setSigningOut(false);
      router.push("/login");
      router.refresh();
    }
  }

  return (
    <div className="relative flex min-h-screen flex-col">
      <AuroraBackground />

      <header className="sticky top-0 z-40 px-3 pt-3 sm:px-4 sm:pt-4">
        <div className="relative mx-auto flex h-[3.75rem] max-w-6xl items-center justify-between gap-1.5 rounded-full border border-[rgba(42,30,70,0.14)] bg-[linear-gradient(178deg,rgba(255,255,255,0.97),rgba(251,248,255,0.94))] px-2.5 shadow-[0_8px_30px_-15px_rgba(49,33,78,0.28),inset_0_1px_0_rgba(255,255,255,0.85)] backdrop-blur-xl sm:h-[4.1rem] sm:gap-2.5 sm:px-4 xl:gap-3 xl:px-5">
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-[rgba(42,30,70,0.14)] text-[#16141f] transition-colors hover:bg-[#f7f5fc] sm:h-9 sm:w-9 lg:hidden"
              aria-label="Toggle navigation"
              aria-expanded={mobileOpen}
            >
              {mobileOpen ? (
                <X className="h-4 w-4" />
              ) : (
                <Menu className="h-4 w-4" />
              )}
            </button>

            <Link
              href={navItems[0]?.href || "/"}
              className="group flex shrink-0 items-center gap-2 sm:gap-2.5"
            >
              <ChromeOrb
                size={30}
                className="shrink-0 transition-transform duration-500 group-hover:scale-105"
              />
              <span className="leading-none">
                <span className="font-editorial block whitespace-nowrap text-[14px] font-bold tracking-[-0.03em] text-[#16141f] sm:text-[15px]">
                  OVERTIME <em className="font-semibold text-[#7431c5]">26</em>
                </span>
                <span className="mt-0.5 block whitespace-nowrap font-mono text-[8.5px] font-medium uppercase tracking-[0.18em] text-[#5a566b]">
                  Articon · RSET
                </span>
              </span>
            </Link>

            <span className="telemetry-tag ml-1 hidden shrink-0 whitespace-nowrap sm:inline-flex">
              {roleLabel[role]}
            </span>
          </div>

          <nav
            className="hidden min-w-0 flex-1 items-center justify-center gap-0.5 lg:flex"
            aria-label="Portal navigation"
          >
            {primaryItems.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "relative inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-1.5 text-[12px] font-medium transition-all xl:px-2.5 xl:text-[12.5px] [&_svg]:h-3.5 [&_svg]:w-3.5 [&_svg]:shrink-0",
                    active
                      ? "nav-active-pill font-semibold text-[#16141f]"
                      : "border-transparent text-[#5a566b] hover:bg-[#f7f5fc] hover:text-[#16141f]"
                  )}
                >
                  {item.icon}
                  <span>{item.label}</span>
                  {active && (
                    <span
                      aria-hidden
                      className="absolute bottom-[1px] left-1/2 h-[3px] w-[3px] -translate-x-1/2 bg-[#da57f6] shadow-[0_0_5px_#df69ed]"
                    />
                  )}
                </Link>
              );
            })}

            {overflowItems.length > 0 && (
              <div className="relative shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    setMoreOpen((v) => {
                      const next = !v;
                      if (next) setUserMenuOpen(false);
                      return next;
                    })
                  }
                  className={cn(
                    "relative inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-1.5 text-[12px] font-medium transition-all xl:px-2.5 xl:text-[12.5px]",
                    overflowItems.some((i) => i.href === pathname)
                      ? "nav-active-pill font-semibold text-[#16141f]"
                      : "border-transparent text-[#5a566b] hover:bg-[#f7f5fc] hover:text-[#16141f]"
                  )}
                  aria-expanded={moreOpen}
                >
                  <span>More</span>
                  <ChevronDown className="h-3.5 w-3.5 shrink-0" />
                </button>

                {moreOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-10"
                      onClick={() => setMoreOpen(false)}
                    />
                    <div className="reveal absolute right-0 top-11 z-20 w-56 rounded-2xl border border-[rgba(42,30,70,0.14)] bg-white/95 p-1.5 shadow-[var(--shadow-lift)] backdrop-blur-xl">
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
                                ? "bg-[#f7f5fc] font-semibold text-[#23134e]"
                                : "text-[#5a566b] hover:bg-[#f7f5fc] hover:text-[#16141f]"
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

          <div
            ref={userMenuRef}
            className="relative shrink-0"
            onPointerEnter={(e) => {
              if (e.pointerType !== "touch") openUserMenu();
            }}
            onPointerLeave={(e) => {
              if (e.pointerType !== "touch") scheduleCloseUserMenu();
            }}
          >
            <button
              ref={userTriggerRef}
              type="button"
              onPointerDown={() => {
                pointerDownRef.current = true;
              }}
              onFocus={() => {
                if (suppressFocusOpenRef.current) {
                  suppressFocusOpenRef.current = false;
                  return;
                }
                if (!pointerDownRef.current) {
                  openUserMenu();
                }
              }}
              onClick={() => {
                pointerDownRef.current = false;
                clearCloseTimer();
                setUserMenuOpen((v) => {
                  const next = !v;
                  if (next) setMoreOpen(false);
                  return next;
                });
              }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") {
                  e.preventDefault();
                  openUserMenu();
                  requestAnimationFrame(() => focusMenuItem(0));
                }
              }}
              aria-haspopup="menu"
              aria-expanded={userMenuOpen}
              aria-label="User menu"
              className={cn(
                "flex items-center gap-1.5 rounded-full border border-[rgba(42,30,70,0.12)] bg-white/85 py-1 pl-1 pr-2 text-left transition-all hover:border-[rgba(116,49,197,0.3)] hover:bg-white sm:gap-2 sm:pr-2.5",
                userMenuOpen &&
                  "border-[rgba(116,49,197,0.35)] bg-white shadow-[0_6px_18px_-10px_rgba(49,33,78,0.35)]"
              )}
            >
              <span className="bg-grad-primary grid h-7 w-7 shrink-0 place-items-center rounded-full font-mono text-[10px] font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,.35)]">
                {initials(userName)}
              </span>
              <span className="hidden leading-tight sm:block">
                <span className="block max-w-[96px] truncate text-[11.5px] font-semibold text-[#16141f] xl:max-w-[116px]">
                  {displayName(userName)}
                </span>
                {subtitle && (
                  <span className="hidden max-w-[96px] truncate font-mono text-[9.5px] text-[#5a566b] xl:block xl:max-w-[116px]">
                    {subtitle}
                  </span>
                )}
              </span>
              <ChevronDown
                className={cn(
                  "h-3.5 w-3.5 shrink-0 text-[#5a566b] transition-transform duration-200",
                  userMenuOpen && "rotate-180 text-[#7431c5]"
                )}
              />
            </button>

            {userMenuOpen && (
              <div className="absolute right-0 top-full z-30 pt-2">
                <div
                  role="menu"
                  aria-label="Account menu"
                  onKeyDown={(e) => {
                    const items = Array.from(
                      userMenuRef.current?.querySelectorAll<HTMLElement>(
                        '[role="menuitem"]'
                      ) ?? []
                    );
                    if (items.length === 0) return;
                    const currentIndex = items.indexOf(
                      document.activeElement as HTMLElement
                    );
                    if (e.key === "ArrowDown") {
                      e.preventDefault();
                      focusMenuItem(currentIndex + 1);
                    } else if (e.key === "ArrowUp") {
                      e.preventDefault();
                      focusMenuItem(
                        currentIndex <= 0 ? items.length - 1 : currentIndex - 1
                      );
                    } else if (e.key === "Home") {
                      e.preventDefault();
                      focusMenuItem(0);
                    } else if (e.key === "End") {
                      e.preventDefault();
                      focusMenuItem(items.length - 1);
                    }
                  }}
                  className="reveal w-60 rounded-2xl border border-[rgba(42,30,70,0.14)] bg-white/95 p-1.5 shadow-[var(--shadow-lift)] backdrop-blur-xl"
                >
                  <div className="mb-1 flex items-center gap-2.5 border-b border-[rgba(42,30,70,0.08)] px-2.5 py-2">
                    <span className="bg-grad-primary grid h-8 w-8 shrink-0 place-items-center rounded-full font-mono text-[10px] font-semibold text-white">
                      {initials(userName)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[12.5px] font-semibold text-[#16141f]">
                        {displayName(userName)}
                      </p>
                      <p className="truncate font-mono text-[10px] text-[#5a566b]">
                        {subtitle || roleLabel[role]}
                      </p>
                    </div>
                  </div>

                  {showInstallOption && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setUserMenuOpen(false);
                        triggerInstall();
                      }}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13px] font-medium text-[#5a566b] transition-colors hover:bg-[#f7f5fc] hover:text-[#16141f]"
                    >
                      <Download className="h-4 w-4 shrink-0 text-[#7431c5]" />
                      <span>Download App</span>
                    </button>
                  )}

                  {settingsHref && (
                    <Link
                      href={settingsHref}
                      role="menuitem"
                      onClick={() => setUserMenuOpen(false)}
                      className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium text-[#5a566b] transition-colors hover:bg-[#f7f5fc] hover:text-[#16141f]"
                    >
                      <Settings className="h-4 w-4 shrink-0" />
                      <span>Settings</span>
                    </Link>
                  )}

                  {(showInstallOption || settingsHref) && (
                    <div className="my-1 border-t border-[rgba(42,30,70,0.08)]" />
                  )}

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setUserMenuOpen(false);
                      void handleLogout();
                    }}
                    disabled={signingOut}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13px] font-medium text-rose-600 transition-colors hover:bg-rose-50/80 disabled:opacity-50"
                  >
                    <LogOut className="h-4 w-4 shrink-0" />
                    <span>{signingOut ? "Signing out..." : "Sign out"}</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          <span
            aria-hidden
            className="pointer-events-none absolute bottom-[2px] left-8 right-8 h-[1.5px] rounded-full bg-[linear-gradient(90deg,#9056f3,#64d9f1_60%,#ffc166)] opacity-80"
          />
        </div>

        {mobileOpen && (
          <div className="reveal mx-auto mt-2 max-w-6xl rounded-2xl border border-[rgba(42,30,70,0.14)] bg-white/95 p-4 shadow-[var(--shadow-lift)] backdrop-blur-xl lg:hidden">
            <div className="mb-3 flex items-center gap-2.5 border-b border-[rgba(42,30,70,0.1)] pb-3">
              <span className="bg-grad-primary grid h-9 w-9 shrink-0 place-items-center rounded-full font-mono text-[11px] font-semibold text-white">
                {initials(userName)}
              </span>
              <div className="min-w-0">
                <p className="truncate text-[13px] font-semibold text-[#16141f]">
                  {displayName(userName)}
                </p>
                {subtitle && (
                  <p className="truncate font-mono text-[10.5px] text-[#5a566b]">
                    {subtitle}
                  </p>
                )}
              </div>
              <span className="telemetry-tag ml-auto shrink-0 whitespace-nowrap">{roleLabel[role]}</span>
            </div>
            <div className="grid grid-cols-1 gap-1.5 min-[380px]:grid-cols-2">
              {navItems.map((item) => {
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={cn(
                      "flex min-w-0 items-center gap-2 rounded-xl px-3 py-2.5 text-[13px] font-medium transition-colors [&_svg]:shrink-0",
                      active
                        ? "nav-active-pill font-semibold text-[#16141f]"
                        : "text-[#5a566b] hover:bg-[#f7f5fc] hover:text-[#16141f]"
                    )}
                  >
                    {item.icon}
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[rgba(42,30,70,0.1)] pt-3">
              {showInstallOption && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    triggerInstall();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[rgba(42,30,70,0.14)] bg-white px-3 py-2 text-[12.5px] font-medium text-[#16141f] transition-colors hover:bg-[#f7f5fc]"
                >
                  <Download className="h-3.5 w-3.5 text-[#7431c5]" />
                  <span>Download App</span>
                </button>
              )}
              {settingsHref && (
                <Link
                  href={settingsHref}
                  onClick={() => setMobileOpen(false)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[rgba(42,30,70,0.14)] bg-white px-3 py-2 text-[12.5px] font-medium text-[#16141f] transition-colors hover:bg-[#f7f5fc]"
                >
                  <Settings className="h-3.5 w-3.5 text-[#5a566b]" />
                  <span>Settings</span>
                </Link>
              )}
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  void handleLogout();
                }}
                disabled={signingOut}
                className="ml-auto inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-[12.5px] font-medium text-rose-600 transition-colors hover:bg-rose-50/80 disabled:opacity-50"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>{signingOut ? "Signing out..." : "Sign out"}</span>
              </button>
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
