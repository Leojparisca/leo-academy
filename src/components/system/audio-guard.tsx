"use client";

import { AnimatePresence, motion } from "framer-motion";
import { VolumeX, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useAudioEngine } from "@/lib/use-audio-engine";

/**
 * Global mobile audio guard. iOS/Android only allow starting the AudioContext
 * from a real gesture, so the first touch anywhere on the app resumes it. If a
 * note never reaches the speakers we surface a discreet floating notice.
 */
export function AudioGuard() {
  const { silent, unlock } = useAudioEngine();
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (!silent) setDismissed(false);
  }, [silent]);

  useEffect(() => {
    const gesture = () => unlock();
    window.addEventListener("pointerdown", gesture, {
      once: true,
      capture: true,
    });
    window.addEventListener("keydown", gesture, { once: true, capture: true });
    return () => {
      window.removeEventListener("pointerdown", gesture, true);
      window.removeEventListener("keydown", gesture, true);
    };
  }, [unlock]);

  const visible = silent && !dismissed;

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0, y: -10, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -8, scale: 0.98 }}
          transition={{ type: "spring", stiffness: 420, damping: 32 }}
          className="fixed inset-x-0 top-[calc(env(safe-area-inset-top,0px)+5.5rem)] z-[45] mx-auto flex w-[min(92vw,410px)] items-start gap-2.5 rounded-2xl border border-amber-200 bg-white p-3 pr-2 shadow-[0_10px_30px_rgba(15,23,42,0.10)]"
          role="status"
          aria-live="polite"
        >
          <span className="mt-0.5 grid h-7 w-7 flex-none place-items-center rounded-full bg-amber-50 text-amber-600">
            <VolumeX size={15} />
          </span>
          <p className="min-w-0 flex-1 pt-0.5 text-[11px] leading-[1.5] text-[#0F172A]">
            <span aria-hidden>🔇</span> Audio silenciado. Revisa el volumen
            multimedia o el botón de silencio de tu teléfono.
          </p>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            aria-label="Cerrar aviso de audio"
            className="grid h-7 w-7 flex-none place-items-center rounded-full text-[#5B6B82] transition-colors hover:bg-[#F5F7FC] hover:text-[#0F172A]"
          >
            <X size={13} />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
