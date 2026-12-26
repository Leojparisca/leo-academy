"use client";

import { motion } from "framer-motion";
import { ArrowRight, Gamepad2, Play, Sparkles, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useAcademy } from "@/components/providers/academy-provider";
import { Stars, type GameResult } from "@/components/games/game-ui";
import { HarmonyGuided } from "@/components/curriculum/harmony-guided";
import { MelodyGuided } from "@/components/curriculum/melody-guided";
import { RhythmCallResponse } from "@/components/curriculum/rhythm-call-response";
import {
  BRANCHES,
  type BranchId,
  type CurriculumNode,
} from "@/data/curriculum";

const GAME_BRIDGE: Record<BranchId, { gameId: string; label: string }> = {
  ritmo: {
    gameId: "pulso",
    label: "Practicar este pulso en Pulso Neón",
  },
  melodia: {
    gameId: "teclas",
    label: "Llevar tu oído a Teclas de Fuego 3D",
  },
  armonia: {
    gameId: "teclas",
    label: "Tocar canciones en Teclas de Fuego 3D",
  },
};

export function LessonRunner({
  node,
  onClose,
}: {
  node: CurriculumNode;
  onClose: () => void;
}) {
  const { recordCurriculumResult, notify } = useAcademy();
  const [introDone, setIntroDone] = useState(false);
  const [drillPct, setDrillPct] = useState(0);
  const [reto, setReto] = useState<{ result: GameResult; xp: number } | null>(
    null,
  );
  const [saving, setSaving] = useState(false);
  const [attemptKey, setAttemptKey] = useState(0);
  const branch = BRANCHES[node.branch];
  const bridge = GAME_BRIDGE[node.branch];
  const closeRef = useRef(onClose);
  const firstButtonRef = useRef<HTMLButtonElement | null>(null);
  const sheetRef = useRef<HTMLDivElement | null>(null);
  closeRef.current = onClose;

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.dataset.lessonOpen = "true";
    firstButtonRef.current?.focus({ preventScroll: true });

    const focusables = () => {
      const root = sheetRef.current;
      if (!root) return [];
      return Array.from(
        root.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((element) => element.getClientRects().length > 0);
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeRef.current();
        return;
      }
      if (event.key !== "Tab") return;
      const items = focusables();
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement as HTMLElement | null;
      if (!active || !sheetRef.current?.contains(active)) {
        event.preventDefault();
        first.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      } else if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      delete document.documentElement.dataset.lessonOpen;
    };
  }, []);

  const handleGuidedComplete = async (stars: 1 | 2 | 3, accuracy: number) => {
    if (saving) return;
    setSaving(true);
    try {
      const saved = await recordCurriculumResult({
        nodeId: node.id,
        stars,
        accuracy,
      });
      setDrillPct(100);
      setReto({
        result: {
          game:
            node.branch === "ritmo"
              ? "rhythm"
              : node.branch === "melodia"
                ? "melody"
                : "harmony",
          score: Math.round(accuracy),
          accuracy: saved.accuracy,
          stars: saved.stars as 1 | 2 | 3,
          xp: saved.xp,
          detail: node.title,
          stats: {},
        },
        xp: saved.xp,
      });
    } catch {
      notify("No pudimos sellar el nivel. Vuelve a intentarlo.", "warning");
    } finally {
      setSaving(false);
    }
  };

  if (typeof document === "undefined") return null;

  const progressPct = reto ? 100 : !introDone ? 12 : Math.max(18, Math.min(96, drillPct));
  const keyStep = node.steps.find((s) => s.kind === "comprender") ?? node.steps[0];

  return createPortal(
    <motion.div
      ref={sheetRef}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="lesson-sheet fixed inset-0 z-[70] overflow-y-auto overflow-x-hidden overscroll-contain"
      role="dialog"
      aria-modal="true"
      aria-label={`Lección ${node.title}`}
    >
      <div className="mx-auto min-h-dvh w-full max-w-[540px] px-5 pb-[calc(env(safe-area-inset-bottom,0px)+2rem)] pt-[calc(env(safe-area-inset-top,0px)+1rem)] sm:px-7">
        <header className="sticky top-0 z-20 mb-6 bg-[#F5F7FC]/90 pb-3 pt-1 backdrop-blur-md">
          <div className="flex items-center gap-3">
            <button
              ref={firstButtonRef}
              type="button"
              onClick={onClose}
              className="grid h-10 w-10 flex-none place-items-center rounded-full border border-[#E2E8F0] bg-white text-[#0F172A] shadow-sm transition-colors hover:bg-[#EAF1FF]"
              aria-label="Cerrar lección"
            >
              <X size={16} />
            </button>
            <div className="min-w-0 flex-1">
              <div className="h-[5px] w-full overflow-hidden rounded-full bg-[#E2E8F0]">
                <div
                  className="h-full rounded-full bg-[#2563EB] transition-[width] duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <p className="mt-1.5 truncate text-[12px] font-semibold text-[#5B6B82]">
                Nivel {node.level} · {branch.label} · {node.title}
              </p>
            </div>
          </div>
        </header>

        <div className="mt-4">
          {/* 5-second Concept Micro-Capsule so the student understands WHY before tapping */}
          {!reto && !introDone && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="rounded-3xl border border-[#E2E8F0] bg-white p-6 shadow-[0_12px_34px_rgba(15,23,42,0.06)]"
            >
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EAF1FF] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#2563EB]">
                <Sparkles size={12} />
                Nivel {node.level} · {branch.label}
              </span>
              <h2 className="mt-3 font-display text-[24px] font-bold leading-tight text-[#0F172A]">
                {node.title}
              </h2>
              <p className="mt-1 text-[13px] font-medium text-[#5B6B82]">
                {node.subtitle}
              </p>

              <div className="mt-4 rounded-2xl border border-[#DBEAFE] bg-[#F5F9FF] p-4">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#2563EB]">
                  Idea clave
                </p>
                <p className="mt-1 text-[14px] leading-relaxed text-[#0F172A]">
                  {node.concept}
                </p>
                {keyStep && (
                  <p className="mt-2 text-[12px] font-semibold text-[#5B6B82]">
                    💡 {keyStep.cue}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  setIntroDone(true);
                  setDrillPct(20);
                }}
                className="neu-button neu-button--primary mt-5 h-12 w-full text-[14px]"
              >
                <Play size={15} fill="currentColor" />
                Entendido, ¡a practicar!
              </button>
            </motion.div>
          )}

          {!reto && introDone && node.branch === "ritmo" && node.drill.kind === "rhythm" && (
            <RhythmCallResponse
              key={`rhythm-${attemptKey}`}
              drill={node.drill}
              onProgress={setDrillPct}
              onComplete={handleGuidedComplete}
            />
          )}
          {!reto &&
            introDone &&
            node.branch === "melodia" &&
            node.drill.kind === "melody" && (
              <MelodyGuided
                key={`melody-${attemptKey}`}
                drill={node.drill}
                onProgress={setDrillPct}
                onComplete={handleGuidedComplete}
              />
            )}
          {!reto &&
            introDone &&
            node.branch === "armonia" &&
            node.drill.kind === "harmony" && (
              <HarmonyGuided
                key={`harmony-${attemptKey}`}
                drill={node.drill}
                onProgress={setDrillPct}
                onComplete={handleGuidedComplete}
              />
            )}

          {reto && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              className="rounded-3xl border border-[#E2E8F0] bg-white p-6 text-center shadow-[0_10px_30px_rgba(15,23,42,0.06)]"
            >
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#10B981]">
                ¡Lección dominada!
              </p>
              <p className="mt-1 font-display text-[24px] font-bold leading-tight text-[#0F172A]">
                {node.title}
              </p>
              <div className="mt-3 flex justify-center">
                <Stars value={reto.result.stars} size={24} />
              </div>
              <p className="mt-3 text-[13px] leading-relaxed text-[#5B6B82]">
                {reto.result.accuracy}% de precisión · +{reto.xp} XP guardados.
              </p>

              <button
                type="button"
                onClick={onClose}
                className="neu-button neu-button--primary mt-5 w-full"
              >
                <ArrowRight size={14} />
                Volver al camino
              </button>

              <Link
                href={`/juegos?open=${bridge.gameId}`}
                onClick={onClose}
                className="mt-2.5 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full border border-[#DBEAFE] bg-[#EAF1FF] px-4 py-2.5 text-[13px] font-semibold text-[#2563EB] transition-colors hover:bg-[#DBEAFE]"
              >
                <Gamepad2 size={15} />
                {bridge.label}
              </Link>

              <button
                type="button"
                onClick={() => {
                  setReto(null);
                  setDrillPct(20);
                  setAttemptKey((k) => k + 1);
                }}
                className="mt-3 text-[12px] font-semibold text-[#5B6B82] hover:text-[#0F172A]"
              >
                Repetir lección
              </button>
            </motion.div>
          )}
        </div>

        {saving && (
          <p className="mt-3 text-center text-[11px] font-medium text-[#5B6B82]">
            Guardando en tu perfil…
          </p>
        )}
      </div>
    </motion.div>,
    document.body,
  );
}
