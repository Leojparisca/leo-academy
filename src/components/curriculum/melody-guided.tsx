"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Check, Fingerprint, Headphones, Sparkles, Volume2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { starsForAccuracy, type MelodyDrill } from "@/data/curriculum";
import { formatMidi } from "@/lib/harmony";
import { useAudioEngine } from "@/lib/use-audio-engine";
import { cn } from "@/lib/utils";

type GuidedNote = { midi: number; finger: number; name: string };
type Feedback = { id: number; label: string; tone: "ok" | "soft" } | null;
type Stage = "listen" | "guided" | "memory";

function buildNotes(mode: MelodyDrill["mode"]): GuidedNote[] {
  const offsets =
    mode === "direction"
      ? [0, 2, 4, 0]
      : mode === "read"
        ? [0, 4, 7, 12]
        : [0, 4, 7, 0];
  const fingers = mode === "direction" ? [1, 2, 3, 1] : [1, 3, 5, 1];

  return offsets.map((offset, index) => ({
    midi: 60 + offset,
    finger: fingers[index],
    name: formatMidi(60 + offset, "solfege", false),
  }));
}

/**
 * 3-stage musical melody lesson:
 * 1) Escucha la frase (animated demo),
 * 2) Imita con guía (glowing target key + finger),
 * 3) Reto sin rueditas (from ear/memory; auto-hints softly after 2 misses).
 */
export function MelodyGuided({
  drill,
  onComplete,
}: {
  drill: MelodyDrill;
  onComplete: (stars: 1 | 2 | 3, accuracy: number) => void;
}) {
  const audio = useAudioEngine();
  const audioRef = useRef(audio);
  audioRef.current = audio;

  const notes = useMemo(() => buildNotes(drill.mode), [drill.mode]);
  // Contextual keyboard: 5 big thumb-friendly keys for Level 1 direction drills
  const visibleKeys = useMemo(
    () =>
      drill.mode === "direction"
        ? [60, 62, 64, 65, 67]
        : [60, 62, 64, 65, 67, 69, 71, 72],
    [drill.mode],
  );

  const [stage, setStage] = useState<Stage>("listen");
  const [demoMidi, setDemoMidi] = useState<number | null>(null);
  const [index, setIndex] = useState(0);
  const [done, setDone] = useState<boolean[]>(() => notes.map(() => false));
  const [wrongMidi, setWrongMidi] = useState<number | null>(null);
  const [pressedMidi, setPressedMidi] = useState<number | null>(null);
  const [autoHint, setAutoHint] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>(null);

  const indexRef = useRef(0);
  const mistakesRef = useRef(0);
  const consecutiveMissRef = useRef(0);
  const completedRef = useRef(false);
  const timers = useRef<number[]>([]);
  const wrongTimer = useRef<number | null>(null);
  const feedbackTimer = useRef<number | null>(null);
  const pressTimer = useRef<number | null>(null);

  const clearTimers = useCallback(() => {
    timers.current.forEach((id) => window.clearTimeout(id));
    timers.current = [];
  }, []);

  const after = useCallback((ms: number, fn: () => void) => {
    const id = window.setTimeout(fn, ms);
    timers.current.push(id);
    return id;
  }, []);

  const showFeedback = useCallback((label: string, tone: "ok" | "soft") => {
    setFeedback({ id: Date.now(), label, tone });
    if (feedbackTimer.current) window.clearTimeout(feedbackTimer.current);
    feedbackTimer.current = window.setTimeout(() => setFeedback(null), 860);
  }, []);

  const playDemo = useCallback(
    (advanceToGuided = false) => {
      clearTimers();
      audioRef.current.unlock();
      notes.forEach((note, pos) => {
        after(pos * 420, () => {
          setDemoMidi(note.midi);
          audioRef.current.playNote(note.midi, 0.45, 0.78);
        });
      });
      after(notes.length * 420 + 180, () => {
        setDemoMidi(null);
        if (advanceToGuided) {
          setStage("guided");
        }
      });
    },
    [after, clearTimers, notes],
  );

  const press = (midi: number) => {
    if (completedRef.current) return;

    audioRef.current.unlock();
    audioRef.current.playNote(midi, 0.55, 0.8);
    setPressedMidi(midi);
    if (pressTimer.current) window.clearTimeout(pressTimer.current);
    pressTimer.current = window.setTimeout(() => setPressedMidi(null), 160);

    if (stage === "listen") return;

    const target = notes[indexRef.current];
    if (!target) return;

    if (midi !== target.midi) {
      mistakesRef.current += 1;
      consecutiveMissRef.current += 1;
      setWrongMidi(midi);
      if (wrongTimer.current) window.clearTimeout(wrongTimer.current);
      wrongTimer.current = window.setTimeout(() => setWrongMidi(null), 420);
      if (stage === "memory" && consecutiveMissRef.current >= 2) {
        setAutoHint(true);
        showFeedback("Te ilumino la siguiente tecla.", "soft");
      } else {
        showFeedback("Casi. Escucha y vuelve a probar.", "soft");
      }
      return;
    }

    consecutiveMissRef.current = 0;
    setAutoHint(false);
    const current = indexRef.current;
    setDone((previous) => {
      const next = [...previous];
      next[current] = true;
      return next;
    });

    if (current === notes.length - 1) {
      if (stage === "guided") {
        // Advance to Act 3: play from ear / memory without visual highlight
        showFeedback("¡Excelente! Ahora sin guía.", "ok");
        audioRef.current.playChord([60, 64, 67], 0.9, 0.68);
        after(950, () => {
          indexRef.current = 0;
          setIndex(0);
          setDone(notes.map(() => false));
          setStage("memory");
        });
        return;
      }

      completedRef.current = true;
      const accuracy = Math.max(55, 100 - mistakesRef.current * 8);
      showFeedback("¡Melodía dominada!", "ok");
      audioRef.current.playChord([60, 64, 67, 72], 1.4, 0.78);
      after(950, () => onComplete(starsForAccuracy(accuracy), accuracy));
      return;
    }

    showFeedback(current === notes.length - 2 ? "¡Casi lista!" : "¡Bien!", "ok");
    indexRef.current = current + 1;
    setIndex(indexRef.current);
  };

  useEffect(() => {
    return () => {
      clearTimers();
      if (wrongTimer.current) window.clearTimeout(wrongTimer.current);
      if (feedbackTimer.current) window.clearTimeout(feedbackTimer.current);
      if (pressTimer.current) window.clearTimeout(pressTimer.current);
      audioRef.current.releaseAll();
    };
  }, [clearTimers]);

  const target = notes[Math.min(index, notes.length - 1)];
  const nextMidi = target.midi;
  const stageIdx = stage === "listen" ? 0 : stage === "guided" ? 1 : 2;

  return (
    <div className="space-y-5">
      {/* Stage progress pills */}
      <div className="flex items-center justify-center gap-1.5">
        {[0, 1, 2].map((s) => (
          <span
            key={s}
            className={cn(
              "h-2 rounded-full transition-all duration-300",
              s < stageIdx
                ? "w-6 bg-[#10B981]"
                : s === stageIdx
                  ? "w-10 bg-[#2563EB]"
                  : "w-6 bg-[#E2E8F0]",
            )}
          />
        ))}
      </div>

      <div className="text-center">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#2563EB]">
          {stage === "listen"
            ? "1 · Escucha la melodía"
            : stage === "guided"
              ? "2 · Imita con guía"
              : "3 · Sin rueditas"}
        </p>
        <p className="mt-1 font-display text-[20px] font-bold leading-snug text-[#0F172A]">
          {stage === "listen"
            ? "Escucha cómo sube y baja la frase."
            : stage === "guided"
              ? "Toca la tecla iluminada en orden."
              : "Repite la frase de oído."}
        </p>
      </div>

      {/* Note sequence pills */}
      <div className="flex flex-wrap items-center justify-center gap-1.5">
        {notes.map((note, noteIndex) => {
          const complete = done[noteIndex];
          const active =
            stage !== "listen" && noteIndex === index && !completedRef.current;
          return (
            <span
              key={`${note.midi}-${noteIndex}`}
              className={cn(
                "inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-[12px] font-bold transition-all duration-200",
                complete
                  ? "border-[#10B981]/30 bg-emerald-50 text-[#10B981]"
                  : active
                    ? "border-[#2563EB] bg-[#EAF1FF] text-[#2563EB]"
                    : "border-[#E2E8F0] bg-white text-[#5B6B82]",
              )}
            >
              {complete ? (
                <Check size={11} strokeWidth={3} />
              ) : (
                <span className="text-[10px] opacity-70">{noteIndex + 1}</span>
              )}
              {stage === "memory" && !complete && !autoHint ? "?" : note.name}
            </span>
          );
        })}
      </div>

      {/* Focal info card */}
      <div className="rounded-3xl border border-[#E2E8F0] bg-white p-5 shadow-[0_10px_30px_rgba(15,23,42,0.06)]">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#5B6B82]">
              {stage === "memory" ? "Toca de memoria" : "Ahora toca"}
            </p>
            <p className="mt-1 font-display text-[30px] font-bold leading-none text-[#2563EB]">
              {stage === "memory" && !autoHint ? "Nota " + (index + 1) : target.name}
            </p>
            <p className="mt-1.5 inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#0F172A]">
              <Fingerprint size={13} className="text-[#2563EB]" />
              Dedo {target.finger}
            </p>
          </div>
          <button
            type="button"
            onClick={() => playDemo(false)}
            className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[#DBEAFE] bg-[#EAF1FF] px-3.5 text-[12px] font-semibold text-[#2563EB] transition-colors hover:bg-[#DBEAFE]"
          >
            <Volume2 size={14} />
            Escuchar
          </button>
        </div>
      </div>

      {/* Contextual keyboard */}
      <div
        className="grid gap-1.5"
        style={{
          gridTemplateColumns: `repeat(${visibleKeys.length}, minmax(0, 1fr))`,
        }}
      >
        {visibleKeys.map((midi) => {
          const isDemo = demoMidi === midi;
          const isTarget =
            !completedRef.current &&
            midi === nextMidi &&
            (stage === "guided" || (stage === "memory" && autoHint));
          const isWrong = wrongMidi === midi;
          const isPressed = pressedMidi === midi;
          return (
            <motion.button
              key={midi}
              type="button"
              onPointerDown={(event) => {
                event.preventDefault();
                press(midi);
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  press(midi);
                }
              }}
              animate={isWrong ? { x: [0, -4, 4, -3, 3, 0] } : { x: 0 }}
              transition={{ duration: 0.32 }}
              aria-label={`Toca ${formatMidi(midi, "solfege", false)}${
                isTarget ? `, dedo ${target.finger}` : ""
              }`}
              className={cn(
                "relative flex h-[144px] touch-manipulation select-none flex-col items-center justify-between rounded-b-2xl rounded-t-xl border px-1 pb-3 pt-2.5 transition-all duration-150",
                isDemo || isTarget
                  ? "border-[#2563EB] bg-[#EAF1FF] shadow-[0_8px_20px_rgba(37,99,235,0.16)]"
                  : isWrong
                    ? "border-red-300 bg-red-50"
                    : isPressed
                      ? "border-[#93C5FD] bg-[#F5F7FC]"
                      : "border-[#E2E8F0] bg-white",
              )}
            >
              {isTarget ? (
                <span className="grid h-7 w-7 place-items-center rounded-full bg-[#2563EB] text-[12px] font-bold text-white">
                  {target.finger}
                </span>
              ) : (
                <span className="h-7" aria-hidden />
              )}
              <span
                className={cn(
                  "text-[12px] font-semibold",
                  isDemo || isTarget ? "text-[#2563EB]" : "text-[#5B6B82]",
                )}
              >
                {formatMidi(midi, "solfege", false)}
              </span>
            </motion.button>
          );
        })}
      </div>

      {stage === "listen" && (
        <button
          type="button"
          onClick={() => playDemo(true)}
          className="neu-button neu-button--primary w-full"
        >
          <Headphones size={15} />
          Escuchar y empezar
        </button>
      )}

      <AnimatePresence>
        {feedback && (
          <motion.div
            key={feedback.id}
            initial={{ opacity: 0, y: 8, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.96 }}
            className="flex justify-center"
          >
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12px] font-semibold",
                feedback.tone === "ok"
                  ? "bg-emerald-50 text-[#10B981]"
                  : "bg-[#EAF1FF] text-[#2563EB]",
              )}
            >
              <Sparkles size={12} />
              {feedback.label}
            </span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
