"use client";

import {
  Gamepad2,
  Map,
  Piano,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const TABS: Array<{
  href: string;
  label: string;
  icon: LucideIcon;
}> = [
  { href: "/mapa", label: "Camino", icon: Map },
  { href: "/estudio", label: "Estudio", icon: Piano },
  { href: "/juegos", label: "Juegos", icon: Gamepad2 },
];

export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Navegación principal"
      className="bottom-nav pointer-events-auto fixed inset-x-4 bottom-[calc(1rem+env(safe-area-inset-bottom,0px))] z-40 mx-auto flex h-16 max-w-[360px] items-center justify-around rounded-full border border-[#E2E8F0] bg-white/85 px-2 shadow-[0_10px_30px_rgba(15,23,42,0.10)] backdrop-blur-md"
    >
      {TABS.map((tab) => {
        const active =
          pathname === tab.href || pathname.startsWith(`${tab.href}/`);
        const Icon = tab.icon;

        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            aria-label={tab.label}
            onClick={() => {
              if (typeof navigator !== "undefined" && "vibrate" in navigator) {
                navigator.vibrate?.(6);
              }
            }}
            className={cn(
              "flex min-h-[46px] items-center gap-2 rounded-full px-3.5 py-1.5 text-[12px] font-semibold transition-all duration-200",
              active
                ? "text-[#0F172A]"
                : "text-[#5B6B82] hover:text-[#0F172A]",
            )}
          >
            <span
              className={cn(
                "grid h-9 w-9 place-items-center rounded-full transition-colors duration-200",
                active
                  ? "bg-[#0B0F19] text-white"
                  : "bg-transparent text-[#5B6B82]",
              )}
            >
              <Icon size={18} strokeWidth={active ? 2.1 : 1.75} />
            </span>
            <span>{tab.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
