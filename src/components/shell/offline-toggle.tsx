"use client";

import { Zap } from "lucide-react";
import { useAcademy } from "@/components/providers/academy-provider";
import { cn } from "@/lib/utils";

export function OfflineToggle() {
  const { offlineMode, toggleOfflineMode, pendingSync } = useAcademy();

  return (
    <button
      type="button"
      onClick={toggleOfflineMode}
      aria-pressed={offlineMode}
      aria-label={
        offlineMode
          ? "Desactivar Modo Sin Luz y sincronizar"
          : "Activar Modo Sin Luz (offline)"
      }
      className={cn(
        "group relative flex h-9 items-center gap-1.5 rounded-full border px-3 text-[11px] font-semibold transition-colors",
        offlineMode
          ? "border-amber-300 bg-amber-50 text-amber-800"
          : "border-[#E2E8F0] bg-white text-[#5B6B82] hover:text-[#0F172A]",
      )}
      title="Modo Sin Luz · guarda todo en el dispositivo"
    >
      <Zap
        size={13}
        strokeWidth={2.2}
        className={offlineMode ? "text-amber-600" : "text-[#2563EB]"}
        fill={offlineMode ? "currentColor" : "none"}
      />
      <span className="hidden min-[380px]:inline">Sin luz</span>
      {pendingSync > 0 && !offlineMode && (
        <span className="grid min-w-[16px] place-items-center rounded-full bg-[#EAF1FF] px-1 text-[9px] font-bold text-[#2563EB]">
          {pendingSync}
        </span>
      )}
    </button>
  );
}
