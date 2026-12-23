"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Check, Fingerprint, Sparkles } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { starsForAccuracy, type MelodyDrill } from "@/data/curriculum";
import { formatMidi } from "@/lib/harmony";
import { useAudioEngine } from "@/lib/use-audio-engine";
import { cn } from "@/lib/utils";

/** One octave of white keys: enough for every guided phrase. */
const WHITE_KEYS = [60, 62, 64, 65, 67, 69, 71, 72];

type GuidedNote = { midi: number; finger: number; name: string };
type Feedback = { id: number; label: string; tone: "ok" | "soft" } | null;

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
 * Guided melody: the next key glows cyan with its suggested finger. Wrong
 * keys shake softly but never reset the phrase or hide the target.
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

  const notes = useRef(buildNotes(drill.mode)).current;
  const [index, setIndex] = useState(0);
  const [done, setDone] = useState<boolean[]>(() =>
    notes.map(() => false),
  );
  const [wrongMidi, setWrongMidi] = useState<number | null>(null);
  const [pressedMidi, setPressedMidi] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<Feedback>(null);

  const indexRef = useRef(0);
  const mistakesRef = useRef(0);
  const completedRef = useRef(false);
  const timers = useRef<number[]>([]);
  const wrongTimer = useRef<number | null>(null);
  const feedbackTimer = useRef<number | null>(null);
  const pressTimer = useRef<number | null>(null);

  const after = (ms: number, fn: () => void) => {
    const id = window.setTimeout(fn, ms);
    timers.current.push(id);
    return id;
  };

  const showFeedback = (label: string, tone: "ok" | "soft") => {
    setFeedback({ id: Date.now(), label, tone });
    if (feedbackTimer.current) window.clearTimeout(feedbackTimer.current);
    feedbackTimer.current = window.setTimeout(() => setFeedback(null), 820);
  };

  const press = (midi: number) => {
    if (completedRef.current) return;

    audioRef.current.unlock();
    audioRef.current.playNote(midi, 0.55, 0.8);
    setPressedMidi(midi);
    if (pressTimer.current) window.clearTimeout(pressTimer.current);
    pressTimer.current = window.setTimeout(() => setPressedMidi(null), 160);

    const target = notes[indexRef.current];
    if (!target) return;

    if (midi !== target.midi) {
      mistakesRef.current += 1;
      setWrongMidi(midi);
      if (wrongTimer.current) window.clearTimeout(wrongTimer.current);
      wrongTimer.current = window.setTimeout(() => setWrongMidi(null), 420);
      showFeedback("Casi. Toca la tecla iluminada.", "soft");
      return;
    }

    const current = indexRef.current;
    setDone((previous) => {
      const next = [...previous];
      next[current] = true;
      return next;
    });

    if (current === notes.length - 1) {
      completedRef.current = true;
      const accuracy = Math.max(40, 100 - mistakesRef.current * 10);
      showFeedback("¡Melodía completa!", "ok");
      [72, 76, 79, 84].forEach((note, position) => {
        after(position * 120, () =>
          audioRef.current.playNote(note, 0.35, 0.72),
        );
      });
      after(820, () => onComplete(starsForAccuracy(accuracy), accuracy));
      return;
    }

    showFeedback(current === notes.length - 2 ? "¡Casi lista!" : "¡Bien!", "ok");
    indexRef.current = current + 1;
    setIndex(indexRef.current);
  };

  useEffect(() => {
    return () => {
      timers.current.forEach((id) => window.clearTimeout(id));
      if (wrongTimer.current) window.clearTimeout(wrongTimer.current);
      if (feedbackTimer.current) window.clearTimeout(feedbackTimer.current);
      if (pressTimer.current) window.clearTimeout(pressTimer.current);
      audioRef.current.releaseAll();
    };
  }, []);

  const target = notes[Math.min(index, notes.length - 1)];
  const completedCount = done.filter(Boolean).length;
  const nextMidi = target.midi;

  return (
    <div className="space-y-5">
      <p className="text-center font-display text-[20px] font-bold leading-snug text-[#0F172A]">
        Toca la tecla iluminada en orden.
      </p>

      <div className="flex flex-wrap items-center justify-center gap-1.5">
        {notes.map((note, noteIndex) => {
          const complete = done[noteIndex];
          const active = noteIndex === index && !completedRef.current;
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
              {note.name}
            </span>
          );
        })}
      </div>

      <div className="rounded-3xl border border-[#E2E8F0] bg-white p-5 shadow-[0_10px_30px_rgba(15,23,42,0.06)]">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#5B6B82]">
              Ahora toca
            </p>
            <p className="mt-1 font-display text-[32px] font-bold leading-none text-[#2563EB]">
              {target.name}
            </p>
            <p className="mt-1.5 inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#0F172A]">
              <Fingerprint size={13} className="text-[#2563EB]" />
              Dedo {target.finger}
            </p>
          </div>
          <div className="text-right">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#5B6B82]">
              Nota
            </p>
            <p className="mt-1 font-display text-[24px] font-bold leading-none text-[#0F172A]">
              {Math.min(notes.length, index + 1)}
              <span className="text-[13px] text-[#5B6B82]"> / {notes.length}</span>
            </p>
            <p className="mt-1 text-[11px] text-[#5B6B82]">
              {completedCount} completadas
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-8 gap-1.5">
        {WHITE_KEYS.map((midi) => {
          const isTarget = midi === nextMidi && !completedRef.current;
          const isWrong = wrongMidi === midi;
          const isPressed = pressedMidi === midi;
          return (
            <motion.button
              key={midi}
              type="button"
              onClick={() => press(midi)}
              animate={isWrong ? { x: [0, -4, 4, -3, 3, 0] } : { x: 0 }}
              transition={{ duration: 0.32 }}
              aria-label={`Toca ${formatMidi(midi, "solfege", false)}${
                isTarget ? `, dedo ${target.finger}` : ""
              }`}
              className={cn(
                "relative flex h-[144px] touch-manipulation select-none flex-col items-center justify-between rounded-b-2xl rounded-t-xl border px-1 pb-3 pt-2.5 transition-all duration-150",
                isTarget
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
                  isTarget ? "text-[#2563EB]" : "text-[#5B6B82]",
                )}
              >
                {formatMidi(midi, "solfege", false)}
              </span>
            </motion.button>
          );
        })}
      </div>

      <AnimatePresence>
        {feedback && (
          <motion.div
            key={feedback.id}
            initial={{ opacity: 0, y: 8, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.96 }}
            className="pointer-events-none fixed inset-x-0 bottom-10 z-[80] flex justify-center px-4"
          >
            <span
              className={cn(
                "rounded-full border px-4 py-2 text-[13px] font-bold shadow-lg",
                feedback.tone === "ok"
                  ? "border-[#10B981]/30 bg-white text-[#0F172A]"
                  : "border-red-200 bg-red-50 text-red-700",
              )}
            >
              {feedback.label}
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      <p className="flex items-center justify-center gap-1.5 text-center text-[11px] text-[#5B6B82]">
        <Sparkles size={11} className="text-[#2563EB]" />
        La tecla correcta sigue encendida aunque falles.
      </p>
    </div>
  );
}
