"use client";

import { Mic, MicOff, Usb } from "lucide-react";
import type { LiveInputSource, MicStatus } from "@/lib/use-live-keyboard-listener";
import { cn } from "@/lib/utils";

/**
 * Compact shared toggle bar for "Modo Atril (Escuchar mi teclado)" across
 * Melody and Harmony guided drills.
 */
export function StandModeBar({
  active,
  inputSource,
  micStatus,
  rmsLevel,
  heardLabel,
  error,
  onToggle,
}: {
  active: boolean;
  inputSource: LiveInputSource;
  micStatus: MicStatus;
  rmsLevel: number;
  heardLabel: string | null;
  error: string | null;
  onToggle: () => void;
}) {
  const midiReady = inputSource === "midi";
  const listening = active && (midiReady || micStatus === "listening");

  return (
    <div className="rounded-2xl border border-[#DBEAFE] bg-[#EAF1FF]/70 px-3.5 py-2.5">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onToggle}
          className={cn(
            "inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-[12px] font-bold transition-colors",
            active
              ? "bg-[#2563EB] text-white shadow-sm"
              : "border border-[#BFDBFE] bg-white text-[#2563EB]",
          )}
        >
          {midiReady ? (
            <Usb size={13} />
          ) : active ? (
            <Mic size={13} />
          ) : (
            <MicOff size={13} />
          )}
          {active ? "Modo Atril activo" : "Modo Atril (Escuchar mi teclado)"}
        </button>

        {listening && (
          <span className="truncate text-[11px] font-semibold text-[#2563EB]">
            {heardLabel ? `Oyendo: ${heardLabel}` : midiReady ? "MIDI USB" : "Escuchando…"}
          </span>
        )}
      </div>

      {listening && !midiReady && (
        <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-white">
          <div
            className="h-full rounded-full bg-[#10B981] transition-[width] duration-75"
            style={{ width: `${Math.round(rmsLevel * 100)}%` }}
          />
        </div>
      )}

      {error && (
        <p className="mt-1.5 text-[11px] font-medium text-rose-600">{error}</p>
      )}
    </div>
  );
}
