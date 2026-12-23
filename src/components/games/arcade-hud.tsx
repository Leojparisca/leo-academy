"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Sparkles } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  crownInfoForScore,
  type ArcadeGameKey,
  type CrownTierId,
} from "@/lib/arcade-meta";
import { cn } from "@/lib/utils";

/**
 * Live crown progress bar + mid-game celebratory toast when crossing a crown
 * threshold or breaking the personal best.
 */
export function ArcadeCrownBar({
  gameId,
  score,
  prevBest,
  active,
  dark = false,
}: {
  gameId: ArcadeGameKey;
  score: number;
  prevBest: number | null;
  active: boolean;
  dark?: boolean;
}) {
  const { current, next, pct } = crownInfoForScore(gameId, score);
  const [celebration, setCelebration] = useState<string | null>(null);
  const lastTierRef = useRef<CrownTierId>("none");
  const brokeBestRef = useRef(false);
  const timerRef = useRef<number | null>(null);

  const pop = (msg: string) => {
    setCelebration(msg);
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setCelebration(null), 1600);
  };

  useEffect(() => {
    if (!active || score === 0) {
      lastTierRef.current = "none";
      brokeBestRef.current = false;
      return;
    }
    if (current.id !== "none" && current.id !== lastTierRef.current) {
      lastTierRef.current = current.id;
      pop(`${current.emoji} ¡CORONA ${current.label.toUpperCase()}!`);
    }
    if (prevBest && prevBest > 0 && score > prevBest && !brokeBestRef.current) {
      brokeBestRef.current = true;
      pop("🏆 ¡NUEVO RÉCORD!");
    }
  }, [active, current.emoji, current.id, current.label, prevBest, score]);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  return (
    <div className="relative space-y-1.5">
      <div className="flex items-center justify-between text-[11px] font-semibold">
        <span className={dark ? "text-white/85" : "text-[#0F172A]"}>
          {current.emoji} {current.label}
        </span>
        <span className={dark ? "text-white/70" : "text-[#5B6B82]"}>
          {next ? `Siguiente: ${next.emoji} ${next.minScore}` : "💎 Nivel máximo"}
        </span>
      </div>

      <div
        className={cn(
          "h-2 w-full overflow-hidden rounded-full",
          dark ? "bg-white/15" : "bg-[#E2E8F0]",
        )}
      >
        <div
          className={cn(
            "h-full rounded-full transition-all duration-200",
            current.id === "diamante"
              ? "bg-sky-400"
              : current.id === "oro"
                ? "bg-amber-400"
                : current.id === "plata"
                  ? "bg-indigo-400"
                  : "bg-[#2563EB]",
          )}
          style={{ width: `${pct}%` }}
        />
      </div>

      <AnimatePresence>
        {celebration && (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.96 }}
            className="pointer-events-none flex justify-center pt-0.5"
          >
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-3 py-0.5 text-[11px] font-extrabold text-[#0B0F19] shadow-md">
              <Sparkles size={11} />
              {celebration}
            </span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
