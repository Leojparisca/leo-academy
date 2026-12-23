"use client";

import Link from "next/link";
import { BrandMark } from "@/components/brand/brand-mark";
import { OfflineToggle } from "./offline-toggle";
import { StudentSelector } from "./student-selector";
import { StudentTourButton } from "./student-tour";

export function Header() {
  return (
    <header className="header-shell fixed inset-x-0 top-0 z-40">
      <div className="mx-auto flex w-full max-w-[560px] items-center justify-between gap-2 px-5 py-2.5 pt-[calc(env(safe-area-inset-top,0px)+0.55rem)] sm:px-7">
        <Link
          href="/mapa"
          className="group flex flex-none items-center gap-2 rounded-full"
          aria-label="Leo Academy, ir al camino"
        >
          <BrandMark size={34} priority className="rounded-full" />
        </Link>

        <div className="flex min-w-0 flex-1 items-center gap-1.5">
          <StudentSelector />
        </div>

        <div className="flex flex-none items-center gap-1.5">
          <StudentTourButton />
          <OfflineToggle />
        </div>
      </div>
    </header>
  );
}
