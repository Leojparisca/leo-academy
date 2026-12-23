"use client";

import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, Info, TriangleAlert, X, Zap } from "lucide-react";
import { useEffect } from "react";
import { useAcademy } from "@/components/providers/academy-provider";
import { cn } from "@/lib/utils";

const TONE = {
  info: {
    icon: Info,
    color: "text-[#2563EB]",
    ring: "border-[#DBEAFE]",
    bg: "bg-[#EAF1FF]",
  },
  success: {
    icon: CheckCircle2,
    color: "text-[#10B981]",
    ring: "border-emerald-200",
    bg: "bg-emerald-50",
  },
  warning: {
    icon: Zap,
    color: "text-amber-600",
    ring: "border-amber-200",
    bg: "bg-amber-50",
  },
} as const;

export function NeoToast() {
  const { notice, dismissNotice } = useAcademy();

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(dismissNotice, 4800);
    return () => window.clearTimeout(timer);
  }, [notice, dismissNotice]);

  return (
    <div
      aria-live="polite"
      aria-atomic="true"
      className="pointer-events-none fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom,0px)+94px)] z-50 flex justify-center px-4"
    >
      <AnimatePresence mode="wait">
        {notice && (
          <motion.div
            key={notice.id}
            initial={{ opacity: 0, y: 14, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 460, damping: 34 }}
            className={cn(
              "neu-card pointer-events-auto flex w-full max-w-[420px] items-start gap-3 rounded-3xl border p-3.5 pr-2.5",
              TONE[notice.tone].ring,
            )}
            role="status"
          >
            <span
              className={cn(
                "mt-0.5 grid h-7 w-7 flex-none place-items-center rounded-full",
                TONE[notice.tone].bg,
                TONE[notice.tone].color,
              )}
            >
              {(() => {
                const Icon = TONE[notice.tone].icon;
                return <Icon size={15} strokeWidth={2} />;
              })()}
            </span>
            <p className="min-w-0 flex-1 pt-1 text-[12px] leading-[1.45] text-[#0F172A]">
              {notice.message}
            </p>
            <button
              type="button"
              onClick={dismissNotice}
              aria-label="Cerrar aviso"
              className="grid h-7 w-7 flex-none place-items-center rounded-full text-[#5B6B82] transition-colors hover:bg-[#F5F7FC] hover:text-[#0F172A]"
            >
              <X size={13} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function InlineNotice({
  children,
  tone = "info",
}: {
  children: React.ReactNode;
  tone?: "info" | "warning" | "error";
}) {
  return (
    <div
      className={cn(
        "flex items-start gap-2.5 rounded-2xl border px-3.5 py-2.5 text-[12px] leading-relaxed",
        tone === "info" && "border-[#DBEAFE] bg-[#EAF1FF] text-[#1E40AF]",
        tone === "warning" && "border-amber-200 bg-amber-50 text-amber-800",
        tone === "error" && "border-red-200 bg-red-50 text-red-700",
      )}
    >
      <TriangleAlert size={13} className="mt-0.5 flex-none opacity-80" />
      <div>{children}</div>
    </div>
  );
}
