"use client";

import { Drum, FlaskConical, Piano } from "lucide-react";
import { useState } from "react";
import { KeyboardStudio } from "@/components/studio/keyboard-studio";
import { LabStudio } from "@/components/studio/lab-studio";
import { RhythmStudio } from "@/components/studio/rhythm-studio";
import { cn } from "@/lib/utils";

const TABS = [
  { id: "keyboard" as const, label: "Piano", icon: Piano },
  { id: "rhythm" as const, label: "Ritmo", icon: Drum },
  { id: "lab" as const, label: "Armonía", icon: FlaskConical },
];

export function EstudioView() {
  const [tab, setTab] = useState<"keyboard" | "rhythm" | "lab">("keyboard");

  return (
    <div className="space-y-5">
      <header className="flex items-center justify-between gap-3">
        <h1 className="font-display text-[26px] font-bold leading-tight tracking-[-0.02em] text-[#0F172A]">
          Estudio
        </h1>
      </header>

      <div
        className="grid grid-cols-3 gap-1 rounded-full border border-[#E2E8F0] bg-white p-1 shadow-[0_4px_16px_rgba(15,23,42,0.04)]"
        role="tablist"
        aria-label="Herramientas del estudio"
      >
        {TABS.map((item) => {
          const active = tab === item.id;
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              id={`tab-${item.id}`}
              aria-selected={active}
              aria-controls={`panel-${item.id}`}
              onClick={() => setTab(item.id)}
              className={cn(
                "flex min-h-[42px] items-center justify-center gap-1.5 rounded-full text-[13px] font-semibold transition-colors duration-200",
                active
                  ? "bg-[#0B0F19] text-white"
                  : "text-[#5B6B82] hover:text-[#0F172A]",
              )}
            >
              <Icon size={15} strokeWidth={active ? 2.1 : 1.75} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {tab === "keyboard" && (
        <div role="tabpanel" id="panel-keyboard" aria-labelledby="tab-keyboard">
          <KeyboardStudio active />
        </div>
      )}
      {tab === "rhythm" && (
        <div role="tabpanel" id="panel-rhythm" aria-labelledby="tab-rhythm">
          <RhythmStudio active />
        </div>
      )}
      {tab === "lab" && (
        <div role="tabpanel" id="panel-lab" aria-labelledby="tab-lab">
          <LabStudio active />
        </div>
      )}
    </div>
  );
}
