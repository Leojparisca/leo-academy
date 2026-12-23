"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Check, Headphones, Music2, Sparkles, Volume2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CHORD_QUALITIES,
  starsForAccuracy,
  type HarmonyDrill,
} from "@/data/curriculum";
import { formatMidi } from "@/lib/harmony";
import { useAudioEngine } from "@/lib/use-audio-engine";
import { cn } from "@/lib/utils";

type Act = 0 | 1 | 2 | 3;

const ACT_LABELS = [
  "1 · Escucha el color",
  "2 · Arma con guía",
  "3 · Sin rueditas",
  "4 · Mini-Concierto",
] as const;

const ACT_INSTRUCTIONS = [
  "Escucha cómo suena este acorde.",
  "Toca las teclas iluminadas para armarlo.",
  "Ármalo ahora de memoria, sin guía.",
  "Toca el acorde 2 veces sobre el ritmo.",
] as const;

/** Builds a clean 1-octave key strip covering every note in the target chord. */
function buildContextualKeys(targetMidis: number[]): number[] {
  const minMidi = Math.min(...targetMidis);
  const maxMidi = Math.max(...targetMidis);
  const whites = [60, 62, 64, 65, 67, 69, 71, 72, 74, 76];
  const needed = new Set<number>(targetMidis);
  const baseStart = minMidi < 60 ? 57 : 60;
  for (const w of whites) {
    if (w >= baseStart && w <= Math.max(72, maxMidi)) needed.add(w);
  }
  return Array.from(needed).sort((a, b) => a - b);
}

export function HarmonyGuided({
  drill,
  onComplete,
}: {
  drill: HarmonyDrill;
  onComplete: (stars: 1 | 2 | 3, accuracy: number) => void;
}) {
  const audio = useAudioEngine();
  const audioRef = useRef(audio);
  audioRef.current = audio;

  const quality = drill.qualities[0] ?? "major";
  const qualityMeta = CHORD_QUALITIES[quality];
  const rootPc = drill.roots[0] ?? 0;

  const targetMidis = useMemo(() => {
    const base = 60 + rootPc;
    return qualityMeta.intervals.slice(0, 3).map((semi) => base + semi);
  }, [qualityMeta.intervals, rootPc]);

  const keys = useMemo(() => buildContextualKeys(targetMidis), [targetMidis]);
  const rootName = formatMidi(60 + rootPc, "solfege", false);
  const chordTitle = `${rootName} ${qualityMeta.label}`;

  const [act, setAct] = useState<Act>(0);
  const [selected, setSelected] = useState<number[]>([]);
  const [wrongMidi, setWrongMidi] = useState<number | null>(null);
  const [autoHint, setAutoHint] = useState(false);
  const [concertHits, setConcertHits] = useState(0);
  const [beat, setBeat] = useState(0);
  const [feedback, setFeedback] = useState<{
    id: number;
    label: string;
    tone: "ok" | "soft";
  } | null>(null);

  const mistakesRef = useRef(0);
  const consecutiveMissRef = useRef(0);
  const completedRef = useRef(false);
  const timersRef = useRef<number[]>([]);
  const grooveIntervalRef = useRef<number | null>(null);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
    if (grooveIntervalRef.current !== null) {
      window.clearInterval(grooveIntervalRef.current);
      grooveIntervalRef.current = null;
    }
  }, []);

  const after = useCallback((ms: number, fn: () => void) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  const showFeedback = useCallback(
    (label: string, tone: "ok" | "soft" = "ok") => {
      setFeedback({ id: Date.now(), label, tone });
      after(900, () => setFeedback(null));
    },
    [after],
  );

  const playDemoChord = useCallback(() => {
    audioRef.current.unlock();
    audioRef.current.playArpeggio(targetMidis, {
      step: 0.14,
      duration: 1.4,
      velocity: 0.72,
    });
    after(520, () => {
      audioRef.current.playChord(targetMidis, 1.8, 0.76);
    });
  }, [after, targetMidis]);

  // Act 4 groove loop (soft 84 BPM pulse)
  useEffect(() => {
    if (act !== 3) return;
    let step = 0;
    const tick = () => {
      const currentBeat = step % 4;
      setBeat(currentBeat);
      audioRef.current.playPercussion(
        currentBeat === 0 ? "kick" : currentBeat === 2 ? "snare" : "click",
        { accent: currentBeat === 0 },
      );
      step += 1;
    };
    tick();
    grooveIntervalRef.current = window.setInterval(tick, 714);
    return () => {
      if (grooveIntervalRef.current !== null) {
        window.clearInterval(grooveIntervalRef.current);
        grooveIntervalRef.current = null;
      }
    };
  }, [act]);

  useEffect(() => {
    return () => {
      clearTimers();
      audioRef.current.stopPad(0.2);
      audioRef.current.releaseAll();
    };
  }, [clearTimers]);

  const handleKeyPress = (midi: number) => {
    if (completedRef.current) return;
    audioRef.current.unlock();

    if (act === 0) {
      audioRef.current.playNote(midi, 0.65, 0.75);
      return;
    }

    if (act === 3) {
      // Mini-concert: any chord hit triggers full lush chord + pad over the groove
      audioRef.current.playChord(targetMidis, 1.5, 0.8);
      audioRef.current.startPad(targetMidis, { volume: 0.18, fade: 0.3 });
      const nextHits = concertHits + 1;
      setConcertHits(nextHits);
      showFeedback(
        nextHits >= 2 ? "¡Acorde dominado!" : "¡Suena increíble! Una vez más",
        "ok",
      );
      if (nextHits >= 2) {
        completedRef.current = true;
        const accuracy = Math.max(65, 100 - mistakesRef.current * 8);
        after(1100, () => {
          clearTimers();
          audioRef.current.stopPad(0.4);
          onComplete(starsForAccuracy(accuracy), accuracy);
        });
      }
      return;
    }

    // Acts 1 (guided) and 2 (from memory)
    audioRef.current.playNote(midi, 0.8, 0.78);
    if (!targetMidis.includes(midi)) {
      mistakesRef.current += 1;
      consecutiveMissRef.current += 1;
      setWrongMidi(midi);
      after(380, () => setWrongMidi(null));
      if (act === 2 && consecutiveMissRef.current >= 2) {
        setAutoHint(true);
        showFeedback("Te ilumino la siguiente nota.", "soft");
      } else {
        showFeedback("Prueba otra tecla.", "soft");
      }
      return;
    }

    consecutiveMissRef.current = 0;
    if (selected.includes(midi)) return;

    const next = [...selected, midi];
    setSelected(next);

    if (next.length === targetMidis.length) {
      audioRef.current.playChord(targetMidis, 1.6, 0.8);
      if (act === 1) {
        showFeedback("¡Bien! Ahora sin guía.", "ok");
        after(950, () => {
          setSelected([]);
          setAutoHint(false);
          setAct(2);
        });
      } else if (act === 2) {
        showFeedback("¡Exacto! Toca sobre el ritmo.", "ok");
        after(950, () => {
          setSelected([]);
          setAutoHint(false);
          setConcertHits(0);
          setAct(3);
        });
      }
    }
  };

  const nextMissingMidi = targetMidis.find((m) => !selected.includes(m));

  return (
    <div className="space-y-5">
      {/* 4-act progress pills */}
      <div className="flex items-center justify-center gap-1.5">
        {[0, 1, 2, 3].map((step) => (
          <span
            key={step}
            className={cn(
              "h-2 rounded-full transition-all duration-300",
              step < act
                ? "w-6 bg-[#10B981]"
                : step === act
                  ? "w-10 bg-[#2563EB]"
                  : "w-6 bg-[#E2E8F0]",
            )}
          />
        ))}
      </div>

      <div className="text-center">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#2563EB]">
          {ACT_LABELS[act]}
        </p>
        <p className="mt-1 font-display text-[20px] font-bold leading-snug text-[#0F172A]">
          {ACT_INSTRUCTIONS[act]}
        </p>
      </div>

      {/* Main focal card */}
      <div className="rounded-3xl border border-[#E2E8F0] bg-white p-5 shadow-[0_10px_30px_rgba(15,23,42,0.06)]">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#5B6B82]">
              Acorde objetivo
            </p>
            <p className="mt-1 font-display text-[26px] font-bold leading-none text-[#0F172A]">
              {chordTitle}
            </p>
          </div>
          <button
            type="button"
            onClick={playDemoChord}
            className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[#DBEAFE] bg-[#EAF1FF] px-3.5 text-[12px] font-semibold text-[#2563EB] transition-colors hover:bg-[#DBEAFE]"
          >
            <Volume2 size={14} />
            Escuchar
          </button>
        </div>

        {/* 3 voice slots */}
        <div className="mt-4 flex items-center justify-center gap-2">
          {targetMidis.map((midi, i) => {
            const lit =
              act === 0 || act === 3 || selected.includes(midi);
            return (
              <span
                key={midi}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[12px] font-bold transition-all",
                  lit
                    ? "border-[#10B981]/30 bg-emerald-50 text-[#10B981]"
                    : "border-[#E2E8F0] bg-[#F5F7FC] text-[#5B6B82]",
                )}
              >
                {lit ? <Check size={12} strokeWidth={3} /> : <span>{i + 1}</span>}
                {act === 2 && !lit && !autoHint
                  ? "?"
                  : formatMidi(midi, "solfege", false)}
              </span>
            );
          })}
        </div>

        {act === 3 && (
          <div className="mt-4 flex items-center justify-center gap-3">
            {[0, 1, 2, 3].map((b) => (
              <span
                key={b}
                className={cn(
                  "grid h-9 w-9 place-items-center rounded-full border text-[13px] font-bold transition-all",
                  beat === b
                    ? "scale-110 border-[#2563EB] bg-[#2563EB] text-white"
                    : "border-[#E2E8F0] bg-[#F5F7FC] text-[#5B6B82]",
                )}
              >
                {b + 1}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Contextual Piano or Mini-Concert Pad */}
      {act === 3 ? (
        <button
          type="button"
          onPointerDown={(event) => {
            event.preventDefault();
            handleKeyPress(targetMidis[0]);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              handleKeyPress(targetMidis[0]);
            }
          }}
          className="neu-button neu-button--primary flex h-24 w-full items-center justify-center gap-2.5 rounded-3xl text-[18px] font-bold shadow-[0_14px_30px_rgba(11,15,25,0.18)] active:scale-[0.98]"
        >
          <Music2 size={22} />
          Tocar {chordTitle} ({concertHits}/2)
        </button>
      ) : (
        <div
          className="grid gap-1.5"
          style={{
            gridTemplateColumns: `repeat(${keys.length}, minmax(0, 1fr))`,
          }}
        >
          {keys.map((midi) => {
            const isTarget = targetMidis.includes(midi);
            const isPicked = selected.includes(midi);
            const showGuide =
              act === 0
                ? isTarget
                : act === 1
                  ? isTarget && !isPicked
                  : autoHint && midi === nextMissingMidi;
            const isWrong = wrongMidi === midi;

            return (
              <motion.button
                key={midi}
                type="button"
                onPointerDown={(event) => {
                  event.preventDefault();
                  handleKeyPress(midi);
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    handleKeyPress(midi);
                  }
                }}
                animate={isWrong ? { x: [0, -4, 4, -2, 0] } : { x: 0 }}
                transition={{ duration: 0.28 }}
                className={cn(
                  "flex h-[132px] touch-manipulation select-none flex-col items-center justify-between rounded-b-2xl rounded-t-xl border px-1 pb-3 pt-2.5 transition-all",
                  isPicked
                    ? "border-[#10B981] bg-emerald-50 text-[#10B981]"
                    : showGuide
                      ? "border-[#2563EB] bg-[#EAF1FF] text-[#2563EB] shadow-[0_8px_20px_rgba(37,99,235,0.16)]"
                      : isWrong
                        ? "border-red-300 bg-red-50 text-red-600"
                        : "border-[#E2E8F0] bg-white text-[#5B6B82]",
                )}
              >
                <span className="h-5 text-[10px] font-bold">
                  {isPicked ? "✓" : showGuide ? "●" : ""}
                </span>
                <span className="text-[11px] font-semibold">
                  {formatMidi(midi, "solfege", false)}
                </span>
              </motion.button>
            );
          })}
        </div>
      )}

      {/* Act 0 primary button */}
      {act === 0 && (
        <button
          type="button"
          onClick={() => {
            playDemoChord();
            after(450, () => setAct(1));
          }}
          className="neu-button neu-button--primary w-full"
        >
          <Headphones size={15} />
          Escuchar y empezar
        </button>
      )}

      {/* Feedback pill */}
      <AnimatePresence>
        {feedback && (
          <motion.div
            key={feedback.id}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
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
