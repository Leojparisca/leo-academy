"use client";

import { motion } from "framer-motion";
import { formatMidi } from "@/lib/harmony";
import { cn } from "@/lib/utils";

const BLACK_PCS = new Set([1, 3, 6, 8, 10]);

/**
 * Chromatic interactive piano strip (white + positioned black keys) used across
 * Melody and Harmony lessons so students learn real keyboard geography.
 */
export function LessonKeyboard({
  startMidi = 60,
  endMidi = 72,
  highlighted = [],
  picked = [],
  wrongMidi = null,
  activeMidi = null,
  fingerLabels,
  showLabels = true,
  onPress,
}: {
  startMidi?: number;
  endMidi?: number;
  highlighted?: number[];
  picked?: number[];
  wrongMidi?: number | null;
  activeMidi?: number | null;
  fingerLabels?: Record<number, number>;
  showLabels?: boolean;
  onPress: (midi: number) => void;
}) {
  const whites: number[] = [];
  const blacks: Array<{ midi: number; leftIndex: number }> = [];

  for (let m = startMidi; m <= endMidi; m += 1) {
    const pc = ((m % 12) + 12) % 12;
    if (BLACK_PCS.has(pc)) {
      if (whites.length > 0) {
        blacks.push({ midi: m, leftIndex: whites.length - 1 });
      }
    } else {
      whites.push(m);
    }
  }

  const whiteWidthPct = 100 / Math.max(1, whites.length);

  return (
    <div className="relative h-[156px] w-full select-none touch-manipulation">
      {/* White keys */}
      <div className="flex h-full w-full gap-[3px]">
        {whites.map((midi) => {
          const isPicked = picked.includes(midi);
          const isGuide = highlighted.includes(midi) && !isPicked;
          const isActive = activeMidi === midi;
          const isWrong = wrongMidi === midi;
          const finger = fingerLabels?.[midi];

          return (
            <motion.button
              key={midi}
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                onPress(midi);
              }}
              animate={isWrong ? { x: [0, -3, 3, -2, 0] } : { x: 0 }}
              transition={{ duration: 0.25 }}
              aria-label={`Tecla ${formatMidi(midi, "solfege", false)}`}
              className={cn(
                "relative flex h-full flex-1 flex-col items-center justify-end rounded-b-2xl rounded-t-lg border pb-2.5 transition-colors",
                isPicked
                  ? "border-[#10B981] bg-emerald-50 text-[#047857]"
                  : isGuide || isActive
                    ? "border-[#2563EB] bg-[#DBEAFE] text-[#1D4ED8] shadow-[inset_0_-4px_0_#2563EB]"
                    : isWrong
                      ? "border-rose-400 bg-rose-50 text-rose-600"
                      : "border-[#CBD5E1] bg-white text-[#5B6B82] active:bg-[#F1F5F9]",
              )}
            >
              {finger !== undefined ? (
                <span
                  className={cn(
                    "mb-1.5 grid h-5 w-5 place-items-center rounded-full text-[11px] font-bold",
                    isPicked
                      ? "bg-[#10B981] text-white"
                      : isGuide
                        ? "bg-[#2563EB] text-white"
                        : "bg-[#F1F5F9] text-[#0F172A]",
                  )}
                >
                  {finger}
                </span>
              ) : (
                (isGuide || isPicked) && (
                  <span
                    className={cn(
                      "mb-1.5 h-2.5 w-2.5 rounded-full",
                      isPicked ? "bg-[#10B981]" : "bg-[#2563EB]",
                    )}
                  />
                )
              )}
              {showLabels && (
                <span className="text-[11px] font-bold leading-none">
                  {formatMidi(midi, "solfege", false)}
                </span>
              )}
            </motion.button>
          );
        })}
      </div>

      {/* Black keys overlaid at real piano spacing */}
      {blacks.map(({ midi, leftIndex }) => {
        const isPicked = picked.includes(midi);
        const isGuide = highlighted.includes(midi) && !isPicked;
        const isActive = activeMidi === midi;
        const isWrong = wrongMidi === midi;
        const finger = fingerLabels?.[midi];
        const leftPct = (leftIndex + 1) * whiteWidthPct - whiteWidthPct * 0.34;
        const widthPct = whiteWidthPct * 0.68;

        return (
          <motion.button
            key={midi}
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              onPress(midi);
            }}
            animate={isWrong ? { x: [0, -3, 3, 0] } : { x: 0 }}
            transition={{ duration: 0.25 }}
            aria-label={`Tecla ${formatMidi(midi, "solfege", false)}`}
            style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
            className={cn(
              "absolute top-0 z-10 flex h-[60%] flex-col items-center justify-end rounded-b-xl rounded-t-md border pb-2 shadow-md transition-colors",
              isPicked
                ? "border-[#10B981] bg-[#059669] text-white"
                : isGuide || isActive
                  ? "border-[#60A5FA] bg-[#2563EB] text-white shadow-[0_6px_16px_rgba(37,99,235,0.45)]"
                  : isWrong
                    ? "border-rose-400 bg-rose-600 text-white"
                    : "border-[#0F172A] bg-[#0F172A] text-white/75 active:bg-[#1E293B]",
            )}
          >
            {finger !== undefined && (
              <span className="mb-1 grid h-4 w-4 place-items-center rounded-full bg-white text-[10px] font-bold text-[#0F172A]">
                {finger}
              </span>
            )}
            {showLabels && (
              <span className="text-[9px] font-bold leading-none">
                {formatMidi(midi, "solfege", false)}
              </span>
            )}
          </motion.button>
        );
      })}
    </div>
  );
}
