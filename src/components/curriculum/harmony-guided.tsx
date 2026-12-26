"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Check, Sparkles, Volume2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LessonKeyboard } from "@/components/curriculum/lesson-keyboard";
import { StandModeBar } from "@/components/curriculum/stand-mode-bar";
import {
  CHORD_QUALITIES,
  starsForAccuracy,
  type ChordQuality,
  type HarmonyDrill,
} from "@/data/curriculum";
import { formatMidi } from "@/lib/harmony";
import { useAudioEngine } from "@/lib/use-audio-engine";
import { useLiveKeyboardListener } from "@/lib/use-live-keyboard-listener";
import { cn } from "@/lib/utils";

const LETTER_BY_PC = [
  "C",
  "C#",
  "D",
  "Eb",
  "E",
  "F",
  "F#",
  "G",
  "Ab",
  "A",
  "Bb",
  "B",
];

type ChordTask = {
  symbol: string;
  spanish: string;
  roman?: string;
  hint: string;
  midis: number[];
  rootPc: number;
  bassPc?: number;
  quality: ChordQuality;
  earOnly?: boolean;
};

function makeChordMidis(rootPc: number, quality: ChordQuality): number[] {
  const base = rootPc >= 8 ? 57 + (rootPc - 9) : 60 + rootPc;
  return CHORD_QUALITIES[quality].intervals.map((semi) => base + semi);
}

function buildTasks(drill: HarmonyDrill): ChordTask[] {
  if (drill.mode === "color") {
    // Level 1: 4 ear contrast rounds + build C and Cm to feel the 1-semitone black-key shift
    const earRoots = [0, 5, 7, 0];
    const earQuals: ChordQuality[] = ["maj", "min", "maj", "min"];
    const earTasks: ChordTask[] = earRoots.map((pc, i) => {
      const q = earQuals[i];
      return {
        symbol: `${LETTER_BY_PC[pc]}${CHORD_QUALITIES[q].short}`,
        spanish: `${formatMidi(60 + pc, "solfege", false)} ${CHORD_QUALITIES[q].label}`,
        hint: "Escucha el color emocional del acorde",
        midis: makeChordMidis(pc, q),
        rootPc: pc,
        quality: q,
        earOnly: true,
      };
    });
    return [
      ...earTasks,
      {
        symbol: "C",
        spanish: "Do Mayor",
        hint: "3 teclas blancas: Do · Mi · Sol",
        midis: [60, 64, 67],
        rootPc: 0,
        quality: "maj",
      },
      {
        symbol: "Cm",
        spanish: "Do menor",
        hint: "Baja solo el Mi a Mi♭ (tecla negra)",
        midis: [60, 63, 67],
        rootPc: 0,
        quality: "min",
      },
    ];
  }

  if (drill.mode === "inversion" && (!drill.progression || drill.progression.length === 0)) {
    // Level 4: Sus4 resolution + close-position inversions (zero hand jumping)
    return [
      {
        symbol: "Csus4",
        spanish: "Do Sus4",
        hint: "Cambia el Mi por Fa: siente cómo flota",
        midis: [60, 65, 67],
        rootPc: 0,
        quality: "sus4",
      },
      {
        symbol: "C",
        spanish: "Do Mayor (resolución)",
        hint: "Baja el Fa a Mi para descansar en Do",
        midis: [60, 64, 67],
        rootPc: 0,
        quality: "maj",
      },
      {
        symbol: "F (2ª inv)",
        spanish: "Fa Mayor sin saltar",
        hint: "Mantén el Do quieto y toca Fa y La",
        midis: [60, 65, 69],
        rootPc: 5,
        quality: "maj",
      },
      {
        symbol: "G (1ª inv)",
        spanish: "Sol Mayor cercano",
        hint: "Solo bajas a Si y Re manteniendo Sol",
        midis: [59, 62, 67],
        rootPc: 7,
        quality: "maj",
      },
    ];
  }

  if (drill.progression && drill.progression.length > 0) {
    // Level 2..15 custom chord builders, slash chords, secondary dominants & inversions
    return drill.progression.map((item) => {
      const qMeta = CHORD_QUALITIES[item.quality];
      const midis = item.midis ?? makeChordMidis(item.rootPc, item.quality);
      const baseSymbol = `${LETTER_BY_PC[item.rootPc]}${qMeta.short}`;
      const symbol =
        item.bassPc !== undefined && item.bassPc !== item.rootPc
          ? `${baseSymbol}/${LETTER_BY_PC[item.bassPc]}`
          : baseSymbol;
      return {
        symbol,
        spanish:
          item.label ??
          `${formatMidi(60 + item.rootPc, "solfege", false)} ${qMeta.label}`,
        roman: item.roman,
        hint:
          item.label ??
          (midis.length === 4
            ? `Acorde de 4 voces (${qMeta.formula})`
            : `Tríada (${qMeta.formula})`),
        midis,
        rootPc: item.rootPc,
        bassPc: item.bassPc,
        quality: item.quality,
      };
    });
  }

  // Fallback for any custom HarmonyDrill
  const count = Math.max(1, drill.rounds);
  return Array.from({ length: count }, (_, i) => {
    const q = drill.qualities[i % drill.qualities.length] ?? "maj";
    const pc = drill.roots[i % drill.roots.length] ?? 0;
    const qMeta = CHORD_QUALITIES[q];
    return {
      symbol: `${LETTER_BY_PC[pc]}${qMeta.short}`,
      spanish: `${formatMidi(60 + pc, "solfege", false)} ${qMeta.label}`,
      hint: `Fórmula ${qMeta.formula}`,
      midis: makeChordMidis(pc, q),
      rootPc: pc,
      quality: q,
    };
  });
}

export function HarmonyGuided({
  drill,
  onProgress,
  onComplete,
}: {
  drill: HarmonyDrill;
  onProgress?: (pct: number) => void;
  onComplete: (stars: 1 | 2 | 3, accuracy: number) => void;
}) {
  const audio = useAudioEngine();
  const audioRef = useRef(audio);
  audioRef.current = audio;

  const tasks = useMemo(() => buildTasks(drill), [drill]);
  const [taskIdx, setTaskIdx] = useState(0);
  const [selected, setSelected] = useState<number[]>([]);
  const [wrongMidi, setWrongMidi] = useState<number | null>(null);
  const [autoHint, setAutoHint] = useState(false);
  const [playingFinale, setPlayingFinale] = useState(false);
  const [finaleStep, setFinaleStep] = useState(-1);
  const [standActive, setStandActive] = useState(false);
  const [feedback, setFeedback] = useState<{
    id: number;
    label: string;
    tone: "ok" | "soft";
  } | null>(null);

  const mistakesRef = useRef(0);
  const missStreakRef = useRef(0);
  const doneRef = useRef(false);
  const cooldownUntilRef = useRef(0);
  const timersRef = useRef<number[]>([]);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  const after = useCallback((ms: number, fn: () => void) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  const showFeedback = useCallback(
    (label: string, tone: "ok" | "soft" = "ok") => {
      setFeedback({ id: Date.now() + Math.random(), label, tone });
      after(950, () => setFeedback(null));
    },
    [after],
  );

  useEffect(() => {
    onProgress?.(Math.round(20 + (taskIdx / Math.max(1, tasks.length)) * 75));
  }, [onProgress, taskIdx, tasks.length]);

  useEffect(() => {
    return () => {
      clearTimers();
      audioRef.current.stopPad(0.2);
      audioRef.current.releaseAll();
    };
  }, [clearTimers]);

  const current = tasks[Math.min(taskIdx, tasks.length - 1)];

  const listener = useLiveKeyboardListener({
    mode: "poly",
    enabled: standActive && !current?.earOnly && !playingFinale,
  });

  const playCurrentChord = useCallback(
    (task: ChordTask) => {
      audioRef.current.unlock();
      audioRef.current.playChord(task.midis, 1.5, 0.8);
    },
    [],
  );

  // Auto-play chord on ear-only rounds
  useEffect(() => {
    if (!current?.earOnly) return;
    const id = after(280, () => playCurrentChord(current));
    return () => window.clearTimeout(id);
  }, [after, current, playCurrentChord, taskIdx]);

  const finishLesson = useCallback(() => {
    doneRef.current = true;
    const accuracy = Math.max(60, 100 - mistakesRef.current * 7);

    // If this was a progression lesson, play back the full 4-chord progression with groove!
    if (drill.mode === "progression" && tasks.length >= 4) {
      setPlayingFinale(true);
      showFeedback("¡Escucha la progresión que armaste!", "ok");
      tasks.forEach((t, idx) => {
        after(idx * 1050, () => {
          setFinaleStep(idx);
          audioRef.current.playPercussion("kick", { accent: true });
          audioRef.current.playChord(t.midis, 1.2, 0.82);
        });
        after(idx * 1050 + 525, () => {
          audioRef.current.playPercussion("snare");
        });
      });
      after(tasks.length * 1050 + 350, () => {
        onComplete(starsForAccuracy(accuracy), accuracy);
      });
      return;
    }

    showFeedback("¡Armonía dominada!", "ok");
    after(900, () => onComplete(starsForAccuracy(accuracy), accuracy));
  }, [after, drill.mode, onComplete, showFeedback, tasks]);

  const advance = useCallback(() => {
    if (taskIdx + 1 >= tasks.length) {
      finishLesson();
      return;
    }
    setSelected([]);
    setAutoHint(false);
    missStreakRef.current = 0;
    setTaskIdx((i) => i + 1);
  }, [finishLesson, taskIdx, tasks.length]);

  const answerEarColor = (pickedQuality: "maj" | "min") => {
    if (doneRef.current || !current) return;
    if (current.quality !== pickedQuality) {
      mistakesRef.current += 1;
      showFeedback("Escucha otra vez el carácter del acorde.", "soft");
      playCurrentChord(current);
      return;
    }
    showFeedback(
      pickedQuality === "maj" ? "¡Exacto! Alegre (Mayor)." : "¡Exacto! Triste (Menor).",
      "ok",
    );
    after(780, advance);
  };

  const handleKeyPress = (midi: number) => {
    if (doneRef.current || playingFinale || !current || current.earOnly) return;
    audioRef.current.unlock();
    audioRef.current.playNote(midi, 0.85, 0.8);

    if (!current.midis.includes(midi)) {
      mistakesRef.current += 1;
      missStreakRef.current += 1;
      setWrongMidi(midi);
      after(360, () => setWrongMidi(null));
      if (missStreakRef.current >= 2) {
        setAutoHint(true);
        showFeedback("Te ilumino las teclas que faltan.", "soft");
      } else {
        showFeedback("Prueba otra tecla.", "soft");
      }
      return;
    }

    missStreakRef.current = 0;
    if (selected.includes(midi)) return;

    const next = [...selected, midi];
    setSelected(next);

    if (next.length === current.midis.length) {
      audioRef.current.playChord(current.midis, 1.5, 0.84);
      showFeedback(`¡${current.symbol} perfecto!`, "ok");
      after(880, advance);
    }
  };

  // Modo Atril: auto-confirm chord when played on physical USB-MIDI / mic keyboard.
  useEffect(() => {
    if (!standActive || doneRef.current || playingFinale || !current || current.earOnly) {
      return;
    }
    const heard = listener.liveChord;
    if (!heard || performance.now() < cooldownUntilRef.current) return;
    const symmetricDimMatch =
      current.quality === "dim7" &&
      heard.quality === "dim7" &&
      listener.inputSource === "mic" &&
      (heard.rootPc - current.rootPc + 12) % 3 === 0;
    const chordMatches =
      (heard.rootPc === current.rootPc && heard.quality === current.quality) ||
      symmetricDimMatch;
    if (chordMatches) {
      // On USB-MIDI, require the exact slash bass note when specified; mic accepts base chord.
      if (
        listener.inputSource === "midi" &&
        current.bassPc !== undefined &&
        heard.bassPc !== undefined &&
        heard.bassPc !== current.bassPc
      ) {
        return;
      }
      cooldownUntilRef.current = performance.now() + 550;
      listener.resetDetection();
      setSelected(current.midis);
      showFeedback(`¡${current.symbol} en tu teclado!`, "ok");
      after(780, advance);
    }
  }, [
    advance,
    after,
    current,
    listener,
    playingFinale,
    showFeedback,
    standActive,
  ]);

  // Compute keyboard bounds dynamically so every chord (including slash chords & 7ths) fits cleanly
  const { startMidi, endMidi } = useMemo(() => {
    if (!current) return { startMidi: 60, endMidi: 72 };
    const minM = Math.min(...current.midis);
    const maxM = Math.max(...current.midis);
    const start = minM < 55 ? 53 : minM < 60 ? 55 : 60;
    const end = maxM > 72 ? 76 : 72;
    return { startMidi: start, endMidi: end };
  }, [current]);

  const missingMidis = current
    ? current.midis.filter((m) => !selected.includes(m))
    : [];
      // Show guide dots on first task of build/inversion or when autoHint activates
  const showGuide =
    !current?.earOnly &&
    (autoHint ||
      (drill.mode === "color" && taskIdx >= 4) ||
      (drill.mode === "inversion" && selected.length === 0));

  const heardChordLabel =
    listener.liveChord?.chordSymbol ?? listener.candidateChord?.chordSymbol ?? null;

  return (
    <div className="space-y-4">
      {/* Progression / Round Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {tasks.map((t, i) => {
            const isDone = i < taskIdx || playingFinale;
            const isCurrent = playingFinale ? finaleStep === i : i === taskIdx;
            return (
              <span
                key={`${t.symbol}-${i}`}
                className={cn(
                  "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold transition-all",
                  isCurrent
                    ? "border-[#2563EB] bg-[#2563EB] text-white shadow-sm"
                    : isDone
                      ? "border-[#10B981]/30 bg-emerald-50 text-[#047857]"
                      : "border-[#E2E8F0] bg-white text-[#5B6B82]",
                )}
              >
                {isDone && !isCurrent && <Check size={10} strokeWidth={3} />}
                {t.earOnly ? `Oído ${i + 1}` : t.symbol}
              </span>
            );
          })}
        </div>
        <span className="text-[11px] font-bold text-[#5B6B82]">
          {Math.min(taskIdx + 1, tasks.length)}/{tasks.length}
        </span>
      </div>

      {/* Ear-only contrast mode (Level 1 Part A) */}
      {current?.earOnly ? (
        <div className="space-y-4">
          <div className="rounded-3xl border border-[#E2E8F0] bg-white p-5 text-center shadow-[0_10px_28px_rgba(15,23,42,0.06)]">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#2563EB]">
              Oído armónico · Alegre vs. Triste
            </p>
            <h3 className="mt-1 font-display text-[20px] font-bold text-[#0F172A]">
              ¿Cómo suena este acorde?
            </h3>
            <button
              type="button"
              onClick={() => playCurrentChord(current)}
              className="mt-4 inline-flex h-11 items-center gap-2 rounded-full border border-[#DBEAFE] bg-[#EAF1FF] px-5 text-[13px] font-bold text-[#2563EB]"
            >
              <Volume2 size={15} />
              Escuchar acorde
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => answerEarColor("maj")}
              className="flex h-28 flex-col items-center justify-center gap-1 rounded-3xl border-2 border-amber-200 bg-amber-50/70 text-amber-950 transition-transform active:scale-95"
            >
              <span className="font-display text-[19px] font-bold">Alegre</span>
              <span className="text-[11px] font-semibold text-amber-700">
                Acorde Mayor
              </span>
            </button>
            <button
              type="button"
              onClick={() => answerEarColor("min")}
              className="flex h-28 flex-col items-center justify-center gap-1 rounded-3xl border-2 border-indigo-200 bg-indigo-50/70 text-indigo-950 transition-transform active:scale-95"
            >
              <span className="font-display text-[19px] font-bold">Triste</span>
              <span className="text-[11px] font-semibold text-indigo-700">
                Acorde Menor
              </span>
            </button>
          </div>
        </div>
      ) : (
        /* Chord Builder (supports 3-voice triads, inversions, Sus4, and full 4-voice 7ths!) */
        current && (
          <div className="space-y-4">
            {!playingFinale && (
              <StandModeBar
                active={standActive}
                inputSource={listener.inputSource}
                micStatus={listener.micStatus}
                rmsLevel={listener.rmsLevel}
                heardLabel={heardChordLabel}
                error={listener.error}
                onToggle={() => {
                  if (standActive) {
                    setStandActive(false);
                    listener.stopMic();
                  } else {
                    setStandActive(true);
                    void listener.startMic();
                  }
                }}
              />
            )}
            <div className="rounded-3xl border border-[#E2E8F0] bg-white p-5 shadow-[0_10px_28px_rgba(15,23,42,0.06)]">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#2563EB]">
                    {current.roman ? `Grado ${current.roman} · ` : ""}
                    Arma este acorde ({current.midis.length} notas)
                  </p>
                  <div className="mt-1 flex items-baseline gap-2">
                    <span className="font-display text-[30px] font-bold leading-none text-[#0F172A]">
                      {current.symbol}
                    </span>
                    <span className="text-[13px] font-semibold text-[#5B6B82]">
                      {current.spanish}
                    </span>
                  </div>
                  <p className="mt-1 text-[12px] text-[#5B6B82]">{current.hint}</p>
                </div>

                <button
                  type="button"
                  onClick={() => playCurrentChord(current)}
                  className="inline-flex h-10 flex-none items-center gap-1.5 rounded-full border border-[#DBEAFE] bg-[#EAF1FF] px-3.5 text-[12px] font-semibold text-[#2563EB]"
                >
                  <Volume2 size={14} />
                  Oír
                </button>
              </div>

              {/* Voice slots (3 or 4 voices!) */}
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                {current.midis.map((midi, i) => {
                  const lit = selected.includes(midi) || playingFinale;
                  return (
                    <span
                      key={midi}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[12px] font-bold",
                        lit
                          ? "border-[#10B981]/30 bg-emerald-50 text-[#047857]"
                          : "border-[#E2E8F0] bg-[#F5F7FC] text-[#5B6B82]",
                      )}
                    >
                      {lit ? <Check size={11} strokeWidth={3} /> : <span>{i + 1}</span>}
                      {formatMidi(midi, "solfege", false)}
                    </span>
                  );
                })}
              </div>
            </div>

            <LessonKeyboard
              startMidi={startMidi}
              endMidi={endMidi}
              picked={playingFinale ? tasks[Math.max(0, finaleStep)]?.midis ?? [] : selected}
              highlighted={showGuide ? missingMidis : []}
              wrongMidi={wrongMidi}
              onPress={handleKeyPress}
            />
          </div>
        )
      )}

      {/* Feedback Pill */}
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
                "inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-[12px] font-semibold",
                feedback.tone === "ok"
                  ? "bg-emerald-50 text-[#047857]"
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
