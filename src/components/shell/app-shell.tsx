"use client";

import { usePathname } from "next/navigation";
import { useAcademy } from "@/components/providers/academy-provider";
import { BottomNav } from "@/components/shell/bottom-nav";
import { NeoToast } from "@/components/shell/neo-toast";
import { StudentTour } from "@/components/shell/student-tour";
import { StudentWelcome } from "@/components/shell/student-welcome";
import { AudioGuard } from "@/components/system/audio-guard";

function Atmosphere() {
  return (
    <>
      <div className="app-atmosphere" aria-hidden>
        <div className="sapphire-orb left-[-80px] top-[-60px] h-72 w-72 bg-[#2563EB]/10" />
        <div className="sapphire-orb right-[-90px] top-[12%] h-64 w-64 bg-[#93C5FD]/25" />
      </div>
      <div className="unplugged-lamp" aria-hidden />
    </>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { offlineMode, teacherMode, studentMode } = useAcademy();
  const pathname = usePathname();

  // The teacher door always stays reachable; every other route asks the
  // student to open their private profile first.
  const gated =
    !teacherMode && !studentMode && !pathname.startsWith("/profesor");

  if (gated) {
    return (
      <div className="relative min-h-dvh overflow-x-clip">
        <AudioGuard />
        <Atmosphere />
        <main
          id="contenido"
          className="relative z-10 mx-auto w-full max-w-[480px] px-5 pb-[calc(env(safe-area-inset-bottom,0px)+2.5rem)] pt-[calc(env(safe-area-inset-top,0px)+2rem)] sm:px-7"
        >
          <StudentWelcome />
        </main>
      </div>
    );
  }

  const hideBottomNav = pathname.startsWith("/profesor");

  return (
    <div className="relative min-h-dvh overflow-x-clip">
      <a
        href="#contenido"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-full focus:bg-[#0B0F19] focus:px-4 focus:py-2 focus:text-sm focus:text-white"
      >
        Saltar al contenido
      </a>

      <Atmosphere />

      <AudioGuard />

      <main
        id="contenido"
        className={
          hideBottomNav
            ? "relative z-10 mx-auto w-full max-w-[560px] px-5 pb-[calc(2.5rem+env(safe-area-inset-bottom,0px))] pt-[calc(env(safe-area-inset-top,0px)+1.5rem)] sm:px-7"
            : "relative z-10 mx-auto w-full max-w-[560px] px-5 pb-[calc(7.5rem+env(safe-area-inset-bottom,0px))] pt-[calc(env(safe-area-inset-top,0px)+1.5rem)] sm:px-7"
        }
      >
        {children}
      </main>

      {!hideBottomNav && <BottomNav />}
      <NeoToast />
      <StudentTour />

      {offlineMode && (
        <div
          className="pointer-events-none fixed inset-x-0 top-0 z-[60] h-[2px] bg-[#D97706]/55"
          aria-hidden
        />
      )}
    </div>
  );
}
