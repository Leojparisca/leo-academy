"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ArrowDown, ArrowUp, Check, Sparkles, Volume2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LessonKeyboard } from "@/components/curriculum/lesson-keyboard";
import { StaffNoteSvg } from "@/components/curriculum/staff-note-svg";
import { StandModeBar } from "@/components/curriculum/stand-mode-bar";
import { starsForAccuracy, type MelodyDrill } from "@/data/curriculum";
import { formatMidi } from "@/lib/harmony";
import { useAudioEngine } from "@/lib/use-audio-engine";
import { useLiveKeyboardListener } from "@/lib/use-live-keyboard-listener";
import { cn } from "@/lib/utils";

const INTERVAL_NAMES: Record<number, { short: string; label: string }> = {
  2: { short: "2ª", label: "2ª mayor" },
  3: { short: "3ªm", label: "3ª menor" },
  4: { short: "3ªM", label: "3ª mayor" },
  5: { short: "4ª", label: "4ª justa" },
  7: { short: "5ª", label: "5ª justa" },
  12: { short: "8ª", label: "Octava" },
};

type EarRound = {
  firstMidi: number;
  secondMidi: number;
  interval: number;
  direction: "up" | "down";
};

type DegreeRound = {
  chordMidis: number[];
  targetMidi: number;
  degree: 1 | 3 | 5;
  keyLabel: string;
};

type NashvilleRound = {
  keyName: string;
  keyTonic: number;
  degree: "1" | "4" | "5" | "6m";
  answer: string;
  targetMidis: number[];
  options: string[];
};

const NASHVILLE_ROUNDS: NashvilleRound[] = [
  {
    keyName: "Do (C)",
    keyTonic: 60,
    degree: "4",
    answer: "F",
    targetMidis: [65, 69, 72],
    options: ["C", "F", "G", "Am"],
  },
  {
    keyName: "Sol (G)",
    keyTonic: 55,
    degree: "5",
    answer: "D",
    targetMidis: [62, 66, 69],
    options: ["G", "C", "D", "Em"],
  },
  {
    keyName: "Re (D)",
    keyTonic: 62,
    degree: "6m",
    answer: "Bm",
    targetMidis: [59, 62, 66],
    options: ["D", "G", "A", "Bm"],
  },
  {
    keyName: "Fa (F)",
    keyTonic: 53,
    degree: "4",
    answer: "Bb",
    targetMidis: [58, 62, 65],
    options: ["F", "Bb", "C", "Dm"],
  },
  {
    keyName: "Sol (G)",
    keyTonic: 55,
    degree: "6m",
    answer: "Em",
    targetMidis: [64, 67, 71],
    options: ["G", "C", "D", "Em"],
  },
  {
    keyName: "Re (D)",
    keyTonic: 62,
    degree: "5",
    answer: "A",
    targetMidis: [57, 61, 64],
    options: ["D", "G", "A", "Bm"],
  },
];

const MOTIF_ROUNDS: number[][] = [
  [60, 62, 64],
  [64, 65, 67],
  [67, 64, 60],
  [60, 64, 67, 65],
  [67, 69, 67, 64],
];

type ProgressionEarRound = {
  id: string;
  label: string;
  subtitle: string;
  chords: number[][];
};

const PROGRESSION_EAR_BANK: ProgressionEarRound[] = [
  {
    id: "I-V-vi-IV",
    label: "I – V – vi – IV",
    subtitle: "C → G → Am → F (Luminosa pop)",
    chords: [
      [60, 64, 67],
      [55, 59, 62],
      [57, 60, 64],
      [53, 57, 60],
    ],
  },
  {
    id: "ii-V-I",
    label: "ii – V – I",
    subtitle: "Dm7 → G7 → Cmaj7 (Cadencia jazz/soul)",
    chords: [
      [62, 65, 69, 72],
      [55, 59, 62, 65],
      [60, 64, 67, 71],
    ],
  },
  {
    id: "vi-IV-I-V",
    label: "vi – IV – I – V",
    subtitle: "Am → F → C → G (Relativa menor emotiva)",
    chords: [
      [57, 60, 64],
      [53, 57, 60],
      [60, 64, 67],
      [55, 59, 62],
    ],
  },
  {
    id: "IV-iv-I",
    label: "IV – iv – I",
    subtitle: "F → Fm → C (Intercambio modal)",
    chords: [
      [65, 69, 72],
      [65, 68, 72],
      [60, 64, 67],
    ],
  },
];

type ScaleSpec = {
  title: string;
  subtitle: string;
  startMidi: number;
  endMidi: number;
  notes: number[];
  fingering?: number[];
};

const SCALES: ScaleSpec[] = [
  {
    title: "Escala de Do Mayor",
    subtitle: "Fórmula T–T–S–T–T–T–S · Todas teclas blancas",
    startMidi: 60,
    endMidi: 72,
    notes: [60, 62, 64, 65, 67, 69, 71, 72],
  },
  {
    title: "Escala de Sol Mayor",
    subtitle: "Misma fórmula → aparece tu primera tecla negra: Fa#",
    startMidi: 55,
    endMidi: 67,
    notes: [55, 57, 59, 60, 62, 64, 66, 67],
  },
];

export function MelodyGuided({
  drill,
  onProgress,
  onComplete,
}: {
  drill: MelodyDrill;
  onProgress?: (pct: number) => void;
  onComplete: (stars: 1 | 2 | 3, accuracy: number) => void;
}) {
  const audio = useAudioEngine();
  const audioRef = useRef(audio);
  audioRef.current = audio;

  const customScales = useMemo<ScaleSpec[] | null>(() => {
    if (drill.scales?.length) {
      return drill.scales.map((s) => ({
        title: s.title,
        subtitle: s.subtitle,
        startMidi: Math.min(...s.notes),
        endMidi: Math.max(...s.notes),
        notes: s.notes,
        fingering: s.fingering,
      }));
    }
    if (!drill.scaleNotes?.length) return null;
    const minM = Math.min(...drill.scaleNotes);
    const maxM = Math.max(...drill.scaleNotes);
    return [
      {
        title: drill.label,
        subtitle: drill.fingering
          ? `Digitación real: ${drill.fingering.join("-")}`
          : "Toca la escala nota por nota",
        startMidi: minM,
        endMidi: maxM,
        notes: drill.scaleNotes,
        fingering: drill.fingering,
      },
    ];
  }, [drill.fingering, drill.label, drill.scaleNotes, drill.scales]);

  const activeScales = customScales ?? SCALES;
  const isHybridScaleRead = Boolean(
    drill.mode === "scale" &&
      drill.clef === "both" &&
      customScales &&
      drill.readNotes?.length,
  );

  const readPool = useMemo(() => {
    if (drill.readNotes?.length) return drill.readNotes;
    if (drill.clef === "bass") {
      return [48, 50, 52, 53, 55, 57, 59, 60];
    }
    return [60, 64, 67, 72, 62, 65, 69, 71];
  }, [drill.clef, drill.readNotes]);

  const totalRounds =
    drill.mode === "scale"
      ? isHybridScaleRead
        ? 1 + readPool.length
        : activeScales.length
      : Math.max(4, drill.rounds);

  // Build deterministic-feel varied rounds for direction / interval / read
  const earRounds = useMemo<EarRound[]>(() => {
    const out: EarRound[] = [];
    const pool = drill.intervals.length ? drill.intervals : [2, 4, 7];
    const allowDown = drill.mode === "direction" || pool.length >= 5;
    for (let i = 0; i < totalRounds; i += 1) {
      const interval = pool[i % pool.length];
      const direction: "up" | "down" =
        allowDown && i % 2 === 1 ? "down" : "up";
      const base =
        direction === "up"
          ? 60 + ((i * 2) % 5)
          : Math.min(72, 60 + interval + ((i * 2) % 3));
      const second = direction === "up" ? base + interval : base - interval;
      out.push({ firstMidi: base, secondMidi: second, interval, direction });
    }
    return out;
  }, [drill.intervals, drill.mode, totalRounds]);

  const degreeRounds = useMemo<DegreeRound[]>(() => {
    const roots = [
      { root: 60, label: "Do" },
      { root: 65, label: "Fa" },
      { root: 67, label: "Sol" },
    ];
    const degrees: Array<1 | 3 | 5> = [1, 5, 3, 1, 3, 5];
    return Array.from({ length: totalRounds }, (_, i) => {
      const r = roots[i % roots.length];
      const deg = degrees[i % degrees.length];
      const offset = deg === 1 ? 0 : deg === 3 ? 4 : 7;
      return {
        chordMidis: [r.root, r.root + 4, r.root + 7],
        targetMidi: r.root + offset,
        degree: deg,
        keyLabel: r.label,
      };
    });
  }, [totalRounds]);

  const motifRounds = useMemo<number[][]>(() => {
    const source = drill.motifs?.length ? drill.motifs : MOTIF_ROUNDS;
    return Array.from(
      { length: totalRounds },
      (_, i) => source[i % source.length],
    );
  }, [drill.motifs, totalRounds]);

  const progressionEarRounds = useMemo<ProgressionEarRound[]>(() => {
    const order = [0, 1, 3, 2, 1, 3];
    return Array.from(
      { length: totalRounds },
      (_, i) => PROGRESSION_EAR_BANK[order[i % order.length]],
    );
  }, [totalRounds]);

  const readRounds = useMemo<number[]>(() => {
    if (isHybridScaleRead) return readPool;
    return Array.from(
      { length: totalRounds },
      (_, i) => readPool[i % readPool.length],
    );
  }, [isHybridScaleRead, readPool, totalRounds]);

  const [roundIdx, setRoundIdx] = useState(0);
  const [scaleStep, setScaleStep] = useState(0);
  const [activeMidi, setActiveMidi] = useState<number | null>(null);
  const [revealMidis, setRevealMidis] = useState<number[]>([]);
  const [wrongMidi, setWrongMidi] = useState<number | null>(null);
  const [autoHint, setAutoHint] = useState(false);
  const [locked, setLocked] = useState(false);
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
    (label: string, tone: "ok" | "soft") => {
      setFeedback({ id: Date.now() + Math.random(), label, tone });
      after(950, () => setFeedback(null));
    },
    [after],
  );

  useEffect(() => {
    onProgress?.(Math.round(20 + (roundIdx / totalRounds) * 75));
  }, [onProgress, roundIdx, totalRounds]);

  useEffect(() => {
    return () => {
      clearTimers();
      audioRef.current.releaseAll();
    };
  }, [clearTimers]);

  const playPair = useCallback(
    (pair: EarRound) => {
      audioRef.current.unlock();
      setActiveMidi(pair.firstMidi);
      audioRef.current.playNote(pair.firstMidi, 0.55, 0.8);
      after(500, () => {
        setActiveMidi(pair.secondMidi);
        audioRef.current.playNote(pair.secondMidi, 0.7, 0.85);
      });
      after(1050, () => setActiveMidi(null));
    },
    [after],
  );

  const playDegreeRound = useCallback(
    (round: DegreeRound) => {
      audioRef.current.unlock();
      audioRef.current.playChord(round.chordMidis, 0.9, 0.72);
      after(720, () => {
        setActiveMidi(round.targetMidi);
        audioRef.current.playNote(round.targetMidi, 0.95, 0.86);
      });
      after(1450, () => setActiveMidi(null));
    },
    [after],
  );

  const playMotifRound = useCallback(
    (notes: number[]) => {
      audioRef.current.unlock();
      notes.forEach((midi, idx) => {
        after(idx * 430, () => {
          setActiveMidi(midi);
          audioRef.current.playNote(midi, 0.45, 0.82);
        });
      });
      after(notes.length * 430 + 250, () => setActiveMidi(null));
    },
    [after],
  );

  const playProgressionRound = useCallback(
    (round: ProgressionEarRound) => {
      audioRef.current.unlock();
      round.chords.forEach((chord, idx) => {
        after(idx * 680, () => {
          audioRef.current.playChord(chord, 0.72, 0.78);
        });
      });
    },
    [after],
  );

  // Auto-play audio prompt on ear / degree / motif / progression_ear rounds
  useEffect(() => {
    if (drill.mode === "direction" || drill.mode === "interval") {
      const pair = earRounds[roundIdx];
      if (!pair) return;
      const id = after(260, () => playPair(pair));
      return () => window.clearTimeout(id);
    }
    if (drill.mode === "degree") {
      const round = degreeRounds[roundIdx];
      if (!round) return;
      const id = after(260, () => playDegreeRound(round));
      return () => window.clearTimeout(id);
    }
    if (drill.mode === "motif") {
      const notes = motifRounds[roundIdx];
      if (!notes) return;
      const id = after(260, () => playMotifRound(notes));
      return () => window.clearTimeout(id);
    }
    if (drill.mode === "progression_ear") {
      const round = progressionEarRounds[roundIdx];
      if (!round) return;
      const id = after(260, () => playProgressionRound(round));
      return () => window.clearTimeout(id);
    }
  }, [
    after,
    degreeRounds,
    drill.mode,
    earRounds,
    motifRounds,
    playDegreeRound,
    playMotifRound,
    playPair,
    playProgressionRound,
    progressionEarRounds,
    roundIdx,
  ]);

  const advanceRound = useCallback(() => {
    if (roundIdx + 1 >= totalRounds) {
      doneRef.current = true;
      const accuracy = Math.max(58, 100 - mistakesRef.current * 8);
      showFeedback("¡Melodía dominada!", "ok");
      audioRef.current.playChord([60, 64, 67, 72], 1.3, 0.78);
      after(950, () => onComplete(starsForAccuracy(accuracy), accuracy));
      return;
    }
    setLocked(false);
    setRevealMidis([]);
    setAutoHint(false);
    setScaleStep(0);
    missStreakRef.current = 0;
    setRoundIdx((r) => r + 1);
  }, [after, onComplete, roundIdx, showFeedback, totalRounds]);

  /* ---------------- Mode 1 & 3: Direction & Interval Ear ---------------- */
  const answerEar = (correct: boolean, pair: EarRound, label: string) => {
    if (locked || doneRef.current) return;
    if (!correct) {
      mistakesRef.current += 1;
      showFeedback("Escucha otra vez y compara.", "soft");
      playPair(pair);
      return;
    }
    setLocked(true);
    setRevealMidis([pair.firstMidi, pair.secondMidi]);
    showFeedback(label, "ok");
    after(820, advanceRound);
  };

  /* ---------------- Mode 2: Scale Builder (C, G, F, D, A, E, Penta) ----- */
  const showingHybridRead = isHybridScaleRead && roundIdx > 0;
  const activeStepMode: MelodyDrill["mode"] =
    showingHybridRead ? "read" : drill.mode;
  const readIdx = showingHybridRead ? roundIdx - 1 : roundIdx;

  const canUseStand =
    activeStepMode === "scale" ||
    activeStepMode === "read" ||
    activeStepMode === "motif";
  const listener = useLiveKeyboardListener({
    mode: "mono",
    enabled: standActive && canUseStand,
  });

  const handleScaleKey = useCallback(
    (midi: number, fromStand = false) => {
      if (locked || doneRef.current) return;
      const currentScale = activeScales[roundIdx] ?? activeScales[0];
      if (!fromStand) {
        audioRef.current.unlock();
        audioRef.current.playNote(midi, 0.55, 0.82);
      }

      const expected = currentScale.notes[scaleStep];
      if (midi !== expected) {
        mistakesRef.current += 1;
        setWrongMidi(midi);
        after(360, () => setWrongMidi(null));
        showFeedback(
          `Sigue la nota iluminada: ${formatMidi(expected, "solfege", false)}`,
          "soft",
        );
        return;
      }

      if (scaleStep + 1 >= currentScale.notes.length) {
        setLocked(true);
        setScaleStep(currentScale.notes.length);
        showFeedback(`¡${currentScale.title} completa!`, "ok");
        audioRef.current.playChord(
          [currentScale.notes[0], currentScale.notes[2], currentScale.notes[4]],
          1.2,
          0.75,
        );
        after(950, advanceRound);
        return;
      }

      setScaleStep((s) => s + 1);
    },
    [activeScales, advanceRound, after, locked, roundIdx, scaleStep, showFeedback],
  );

  /* ---------------- Mode 4: Treble & Bass Clef Sight Reading ------------- */
  const handleReadKey = useCallback(
    (midi: number, fromStand = false) => {
      if (locked || doneRef.current) return;
      const expected = readRounds[readIdx] ?? 60;
      if (!fromStand) {
        audioRef.current.unlock();
        audioRef.current.playNote(midi, 0.6, 0.84);
      }

      if (midi !== expected) {
        mistakesRef.current += 1;
        missStreakRef.current += 1;
        setWrongMidi(midi);
        after(360, () => setWrongMidi(null));
        if (missStreakRef.current >= 2) {
          setAutoHint(true);
          showFeedback(
            `Pista: es ${formatMidi(expected, "solfege", false)}`,
            "soft",
          );
        } else {
          showFeedback("Mira su altura en el pentagrama.", "soft");
        }
        return;
      }

      setLocked(true);
      setRevealMidis([expected]);
      showFeedback(`¡Exacto! ${formatMidi(expected, "solfege", false)}`, "ok");
      after(760, advanceRound);
    },
    [advanceRound, after, locked, readIdx, readRounds, showFeedback],
  );

  /* ---------------- Mode 5: Motif Ear Dictation ------------------------ */
  const handleMotifKey = useCallback(
    (midi: number, fromStand = false) => {
      if (locked || doneRef.current) return;
      const motif = motifRounds[roundIdx] ?? [];
      if (!fromStand) {
        audioRef.current.unlock();
        audioRef.current.playNote(midi, 0.55, 0.82);
      }

      const expected = motif[scaleStep];
      if (midi !== expected) {
        mistakesRef.current += 1;
        missStreakRef.current += 1;
        setWrongMidi(midi);
        after(360, () => setWrongMidi(null));
        if (missStreakRef.current >= 2) {
          setAutoHint(true);
          showFeedback(
            `Pista: toca ${formatMidi(expected, "solfege", false)}`,
            "soft",
          );
        } else {
          showFeedback("Escucha otra vez la curva de la frase.", "soft");
        }
        return;
      }

      missStreakRef.current = 0;
      const nextStep = scaleStep + 1;
      setRevealMidis(motif.slice(0, nextStep));
      if (nextStep >= motif.length) {
        setLocked(true);
        showFeedback("¡Frase sacada de oído!", "ok");
        after(850, advanceRound);
      } else {
        setScaleStep(nextStep);
      }
    },
    [advanceRound, after, locked, motifRounds, roundIdx, scaleStep, showFeedback],
  );

  // Modo Atril (Mono): match incoming YIN pitch or MIDI note against expected key.
  useEffect(() => {
    if (!standActive || !canUseStand || locked || doneRef.current) return;
    const note = listener.liveNote;
    if (!note || performance.now() < cooldownUntilRef.current) return;

    if (activeStepMode === "scale") {
      const currentScale = activeScales[roundIdx] ?? activeScales[0];
      const expected = currentScale.notes[scaleStep];
      if (note.midi === expected) {
        cooldownUntilRef.current = performance.now() + 260;
        listener.resetDetection();
        handleScaleKey(note.midi, true);
      }
    } else if (activeStepMode === "read") {
      const expected = readRounds[readIdx] ?? 60;
      if (note.midi === expected) {
        cooldownUntilRef.current = performance.now() + 340;
        listener.resetDetection();
        handleReadKey(note.midi, true);
      }
    } else if (activeStepMode === "motif") {
      const motif = motifRounds[roundIdx] ?? [];
      const expected = motif[scaleStep];
      if (note.midi === expected) {
        cooldownUntilRef.current = performance.now() + 300;
        listener.resetDetection();
        handleMotifKey(note.midi, true);
      }
    }
  }, [
    activeScales,
    activeStepMode,
    canUseStand,
    handleMotifKey,
    handleReadKey,
    handleScaleKey,
    listener,
    locked,
    motifRounds,
    readIdx,
    readRounds,
    roundIdx,
    scaleStep,
    standActive,
  ]);

  const currentPair = earRounds[roundIdx];
  const currentScale = activeScales[roundIdx] ?? activeScales[0];
  const currentReadMidi = readRounds[readIdx] ?? 60;
  const currentReadClef: "treble" | "bass" =
    drill.clef === "bass" || (drill.clef === "both" && currentReadMidi < 60)
      ? "bass"
      : "treble";
  const readStartMidi = currentReadClef === "bass" ? 48 : 60;
  const readEndMidi = currentReadClef === "bass" ? 60 : 72;

  const scaleFingerLabels = useMemo(() => {
    if (!currentScale.fingering) return undefined;
    const map: Record<number, number> = {};
    currentScale.notes.forEach((midi, idx) => {
      const finger = currentScale.fingering?.[idx];
      if (finger !== undefined && idx >= scaleStep) {
        map[midi] = map[midi] ?? finger;
      }
    });
    return map;
  }, [currentScale.fingering, currentScale.notes, scaleStep]);

  const heardLabel =
    listener.liveNote?.noteName ?? listener.candidateNote?.noteName ?? null;

  return (
    <div className="space-y-4">
      {/* Round counter */}
      <div className="flex items-center justify-between text-[12px] font-semibold text-[#5B6B82]">
        <span>{drill.label}</span>
        <span className="rounded-full bg-white px-3 py-0.5 font-bold text-[#0F172A] shadow-sm">
          {roundIdx + 1} / {totalRounds}
        </span>
      </div>

      {canUseStand && (
        <StandModeBar
          active={standActive}
          inputSource={listener.inputSource}
          micStatus={listener.micStatus}
          rmsLevel={listener.rmsLevel}
          heardLabel={heardLabel}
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

      {/* MODE: DIRECTION */}
      {activeStepMode === "direction" && currentPair && (
        <div className="space-y-4">
          <div className="rounded-3xl border border-[#E2E8F0] bg-white p-5 text-center shadow-[0_10px_28px_rgba(15,23,42,0.06)]">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#2563EB]">
              Escucha las 2 notas
            </p>
            <h3 className="mt-1 font-display text-[20px] font-bold text-[#0F172A]">
              ¿La segunda nota sube o baja?
            </h3>
            <button
              type="button"
              onClick={() => playPair(currentPair)}
              className="mt-4 inline-flex h-11 items-center gap-2 rounded-full border border-[#DBEAFE] bg-[#EAF1FF] px-5 text-[13px] font-bold text-[#2563EB]"
            >
              <Volume2 size={15} />
              Escuchar de nuevo
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              disabled={locked}
              onClick={() =>
                answerEar(
                  currentPair.direction === "up",
                  currentPair,
                  "¡Exacto! Subió hacia la derecha.",
                )
              }
              className="flex h-28 flex-col items-center justify-center gap-1.5 rounded-3xl border-2 border-[#DBEAFE] bg-white font-display text-[17px] font-bold text-[#0F172A] shadow-sm transition-transform active:scale-95 hover:border-[#2563EB]"
            >
              <ArrowUp size={26} className="text-[#2563EB]" />
              Sube
            </button>
            <button
              type="button"
              disabled={locked}
              onClick={() =>
                answerEar(
                  currentPair.direction === "down",
                  currentPair,
                  "¡Exacto! Bajó hacia la izquierda.",
                )
              }
              className="flex h-28 flex-col items-center justify-center gap-1.5 rounded-3xl border-2 border-[#DBEAFE] bg-white font-display text-[17px] font-bold text-[#0F172A] shadow-sm transition-transform active:scale-95 hover:border-[#2563EB]"
            >
              <ArrowDown size={26} className="text-[#2563EB]" />
              Baja
            </button>
          </div>

          <LessonKeyboard
            startMidi={60}
            endMidi={72}
            picked={revealMidis}
            activeMidi={activeMidi}
            onPress={(m) => audioRef.current.playNote(m, 0.45, 0.72)}
          />
        </div>
      )}

      {/* MODE: SCALE (C, G, F, D Major + Fingering) */}
      {activeStepMode === "scale" && (
        <div className="space-y-4">
          <div className="rounded-3xl border border-[#E2E8F0] bg-white p-5 shadow-[0_10px_28px_rgba(15,23,42,0.06)]">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#2563EB]">
              Toca la escala en orden
            </p>
            <h3 className="mt-1 font-display text-[22px] font-bold text-[#0F172A]">
              {currentScale.title}
            </h3>
            <p className="mt-1 text-[12px] text-[#5B6B82]">
              {currentScale.subtitle}
            </p>

            <div className="mt-4 flex flex-wrap gap-1.5">
              {currentScale.notes.map((midi, i) => {
                const isDone = i < scaleStep;
                const isCurrent = i === scaleStep;
                const finger = currentScale.fingering?.[i];
                return (
                  <span
                    key={`${midi}-${i}`}
                    className={cn(
                      "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold",
                      isDone
                        ? "border-[#10B981]/30 bg-emerald-50 text-[#047857]"
                        : isCurrent
                          ? "border-[#2563EB] bg-[#EAF1FF] text-[#2563EB]"
                          : "border-[#E2E8F0] bg-[#F5F7FC] text-[#5B6B82]",
                    )}
                  >
                    {isDone && <Check size={10} strokeWidth={3} />}
                    {formatMidi(midi, "solfege", false)}
                    {finger !== undefined ? ` (${finger})` : ""}
                  </span>
                );
              })}
            </div>
          </div>

          <LessonKeyboard
            startMidi={currentScale.startMidi}
            endMidi={currentScale.endMidi}
            picked={currentScale.notes.slice(0, scaleStep)}
            highlighted={
              scaleStep < currentScale.notes.length
                ? [currentScale.notes[scaleStep]]
                : []
            }
            fingerLabels={scaleFingerLabels}
            wrongMidi={wrongMidi}
            onPress={(m) => handleScaleKey(m)}
          />
        </div>
      )}

      {/* MODE: INTERVAL EAR TRAINING */}
      {activeStepMode === "interval" && currentPair && (
        <div className="space-y-4">
          <div className="rounded-3xl border border-[#E2E8F0] bg-white p-5 text-center shadow-[0_10px_28px_rgba(15,23,42,0.06)]">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#2563EB]">
              Oído de intervalos
            </p>
            <h3 className="mt-1 font-display text-[20px] font-bold text-[#0F172A]">
              ¿Qué distancia separa estas 2 notas?
            </h3>
            <button
              type="button"
              onClick={() => playPair(currentPair)}
              className="mt-4 inline-flex h-11 items-center gap-2 rounded-full border border-[#DBEAFE] bg-[#EAF1FF] px-5 text-[13px] font-bold text-[#2563EB]"
            >
              <Volume2 size={15} />
              Repetir intervalo
            </button>
          </div>

          <div
            className={cn(
              "grid gap-2.5",
              drill.intervals.length <= 4 ? "grid-cols-2" : "grid-cols-3",
            )}
          >
            {drill.intervals.map((semi) => {
              const meta = INTERVAL_NAMES[semi] ?? {
                short: `${semi}st`,
                label: `${semi} semitonos`,
              };
              return (
                <button
                  key={semi}
                  type="button"
                  disabled={locked}
                  onClick={() =>
                    answerEar(
                      currentPair.interval === semi,
                      currentPair,
                      `¡Exacto! ${meta.label}.`,
                    )
                  }
                  className="flex h-20 flex-col items-center justify-center rounded-2xl border-2 border-[#E2E8F0] bg-white transition-transform active:scale-95 hover:border-[#2563EB]"
                >
                  <span className="font-display text-[20px] font-bold text-[#0F172A]">
                    {meta.short}
                  </span>
                  <span className="text-[11px] font-medium text-[#5B6B82]">
                    {meta.label}
                  </span>
                </button>
              );
            })}
          </div>

          <LessonKeyboard
            startMidi={60}
            endMidi={72}
            picked={revealMidis}
            activeMidi={revealMidis.length ? null : activeMidi}
            onPress={(m) => audioRef.current.playNote(m, 0.45, 0.72)}
          />
        </div>
      )}

      {/* MODE: TREBLE & BASS CLEF READING */}
      {activeStepMode === "read" && (
        <div className="space-y-4">
          <div className="rounded-3xl border border-[#E2E8F0] bg-white p-4 text-center shadow-[0_10px_28px_rgba(15,23,42,0.06)]">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#2563EB]">
              {currentReadClef === "bass"
                ? "Lectura en Clave de Fa (Mano Izquierda)"
                : "Lectura en Clave de Sol (Mano Derecha)"}
            </p>
            <p className="mt-0.5 text-[13px] font-medium text-[#5B6B82]">
              Toca en el piano la nota que aparece en el pentagrama.
            </p>
            <div className="mt-3">
              <StaffNoteSvg midi={currentReadMidi} clef={currentReadClef} />
            </div>
          </div>

          <LessonKeyboard
            startMidi={readStartMidi}
            endMidi={readEndMidi}
            picked={revealMidis}
            highlighted={autoHint ? [currentReadMidi] : []}
            wrongMidi={wrongMidi}
            showLabels={autoHint}
            onPress={(m) => handleReadKey(m)}
          />
        </div>
      )}

      {/* MODE: DEGREE EAR (1, 3, 5 over chord) */}
      {activeStepMode === "degree" && degreeRounds[roundIdx] && (
        <div className="space-y-4">
          <div className="rounded-3xl border border-[#E2E8F0] bg-white p-5 text-center shadow-[0_10px_28px_rgba(15,23,42,0.06)]">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#2563EB]">
              Acorde base: {degreeRounds[roundIdx].keyLabel} Mayor
            </p>
            <h3 className="mt-1 font-display text-[20px] font-bold text-[#0F172A]">
              ¿La nota suelta es la 1ª, la 3ª o la 5ª?
            </h3>
            <button
              type="button"
              onClick={() => playDegreeRound(degreeRounds[roundIdx])}
              className="mt-4 inline-flex h-11 items-center gap-2 rounded-full border border-[#DBEAFE] bg-[#EAF1FF] px-5 text-[13px] font-bold text-[#2563EB]"
            >
              <Volume2 size={15} />
              Escuchar acorde y nota
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            {([
              { deg: 1 as const, label: "1 · Tónica" },
              { deg: 3 as const, label: "3 · Tercera" },
              { deg: 5 as const, label: "5 · Quinta" },
            ]).map((item) => (
              <button
                key={item.deg}
                type="button"
                disabled={locked}
                onClick={() => {
                  const current = degreeRounds[roundIdx];
                  if (item.deg === current.degree) {
                    setLocked(true);
                    setRevealMidis([current.targetMidi]);
                    showFeedback(`¡Exacto! Grado ${item.deg}.`, "ok");
                    after(820, advanceRound);
                  } else {
                    mistakesRef.current += 1;
                    showFeedback("Escucha su relación con la tónica.", "soft");
                    playDegreeRound(current);
                  }
                }}
                className="flex h-24 flex-col items-center justify-center rounded-2xl border-2 border-[#E2E8F0] bg-white px-2 text-center transition-transform active:scale-95 hover:border-[#2563EB]"
              >
                <span className="font-display text-[22px] font-bold text-[#0F172A]">
                  {item.deg}
                </span>
                <span className="text-[11px] font-semibold text-[#5B6B82]">
                  {item.label}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* MODE: NASHVILLE SYSTEM (1-4-5-6m) */}
      {activeStepMode === "nashville" &&
        NASHVILLE_ROUNDS[roundIdx % NASHVILLE_ROUNDS.length] && (
          <div className="space-y-4">
            {(() => {
              const nr = NASHVILLE_ROUNDS[roundIdx % NASHVILLE_ROUNDS.length];
              return (
                <>
                  <div className="rounded-3xl border border-[#E2E8F0] bg-white p-5 text-center shadow-[0_10px_28px_rgba(15,23,42,0.06)]">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#2563EB]">
                      Sistema Nashville · Tonalidad de {nr.keyName}
                    </p>
                    <h3 className="mt-1 font-display text-[22px] font-bold text-[#0F172A]">
                      ¿Qué acorde corresponde al grado {nr.degree}?
                    </h3>
                    <button
                      type="button"
                      onClick={() => {
                        audioRef.current.unlock();
                        audioRef.current.playChord(
                          [nr.keyTonic, nr.keyTonic + 4, nr.keyTonic + 7],
                          0.85,
                          0.72,
                        );
                        after(650, () => {
                          audioRef.current.playChord(nr.targetMidis, 1.0, 0.78);
                        });
                      }}
                      className="mt-4 inline-flex h-10 items-center gap-2 rounded-full border border-[#DBEAFE] bg-[#EAF1FF] px-4 text-[12px] font-bold text-[#2563EB]"
                    >
                      <Volume2 size={14} />
                      Oír tonalidad y acorde
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    {nr.options.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        disabled={locked}
                        onClick={() => {
                          if (opt === nr.answer) {
                            setLocked(true);
                            audioRef.current.playChord(nr.targetMidis, 1.0, 0.78);
                            showFeedback(`¡Exacto! ${nr.degree} en ${nr.keyName} es ${nr.answer}.`, "ok");
                            after(850, advanceRound);
                          } else {
                            mistakesRef.current += 1;
                            showFeedback("Cuenta los pasos desde la tónica 1.", "soft");
                          }
                        }}
                        className="flex h-20 items-center justify-center rounded-2xl border-2 border-[#E2E8F0] bg-white font-display text-[22px] font-bold text-[#0F172A] transition-transform active:scale-95 hover:border-[#2563EB]"
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </>
              );
            })()}
          </div>
        )}

      {/* MODE: MELODIC EAR DICTATION (3-4 notes) */}
      {activeStepMode === "motif" && motifRounds[roundIdx] && (
        <div className="space-y-4">
          <div className="rounded-3xl border border-[#E2E8F0] bg-white p-5 text-center shadow-[0_10px_28px_rgba(15,23,42,0.06)]">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#2563EB]">
              Dictado melódico · {motifRounds[roundIdx].length} notas
            </p>
            <h3 className="mt-1 font-display text-[20px] font-bold text-[#0F172A]">
              Escucha la frase y tócala igual
            </h3>
            <div className="mt-3 flex justify-center gap-2">
              {motifRounds[roundIdx].map((m, idx) => {
                const done = idx < scaleStep;
                return (
                  <span
                    key={`${m}-${idx}`}
                    className={cn(
                      "inline-flex h-8 min-w-[44px] items-center justify-center rounded-full border px-2.5 text-[12px] font-bold",
                      done
                        ? "border-[#10B981]/30 bg-emerald-50 text-[#047857]"
                        : "border-[#E2E8F0] bg-[#F5F7FC] text-[#5B6B82]",
                    )}
                  >
                    {done ? formatMidi(m, "solfege", false) : idx + 1}
                  </span>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => playMotifRound(motifRounds[roundIdx])}
              className="mt-4 inline-flex h-10 items-center gap-2 rounded-full border border-[#DBEAFE] bg-[#EAF1FF] px-4 text-[13px] font-bold text-[#2563EB]"
            >
              <Volume2 size={15} />
              Repetir frase
            </button>
          </div>

          <LessonKeyboard
            startMidi={60}
            endMidi={72}
            picked={revealMidis}
            activeMidi={activeMidi}
            highlighted={
              autoHint && scaleStep < motifRounds[roundIdx].length
                ? [motifRounds[roundIdx][scaleStep]]
                : []
            }
            wrongMidi={wrongMidi}
            onPress={(m) => handleMotifKey(m)}
          />
        </div>
      )}

      {/* MODE: PROGRESSION EAR RECOGNITION (Level 19) */}
      {activeStepMode === "progression_ear" &&
        progressionEarRounds[roundIdx] && (
          <div className="space-y-4">
            <div className="rounded-3xl border border-[#E2E8F0] bg-white p-5 text-center shadow-[0_10px_28px_rgba(15,23,42,0.06)]">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#2563EB]">
                Oído de progresiones
              </p>
              <h3 className="mt-1 font-display text-[20px] font-bold text-[#0F172A]">
                ¿Qué secuencia armónica acaba de sonar?
              </h3>
              <button
                type="button"
                onClick={() =>
                  playProgressionRound(progressionEarRounds[roundIdx])
                }
                className="mt-4 inline-flex h-11 items-center gap-2 rounded-full border border-[#DBEAFE] bg-[#EAF1FF] px-5 text-[13px] font-bold text-[#2563EB]"
              >
                <Volume2 size={15} />
                Repetir progresión
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {PROGRESSION_EAR_BANK.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  disabled={locked}
                  onClick={() => {
                    const current = progressionEarRounds[roundIdx];
                    if (opt.id === current.id) {
                      setLocked(true);
                      showFeedback(`¡Exacto! ${opt.label}.`, "ok");
                      after(850, advanceRound);
                    } else {
                      mistakesRef.current += 1;
                      showFeedback("Escucha otra vez el movimiento del bajo.", "soft");
                      playProgressionRound(current);
                    }
                  }}
                  className="flex flex-col items-start rounded-2xl border-2 border-[#E2E8F0] bg-white px-4 py-3 text-left transition-transform active:scale-95 hover:border-[#2563EB]"
                >
                  <span className="font-display text-[17px] font-bold text-[#0F172A]">
                    {opt.label}
                  </span>
                  <span className="text-[11px] font-medium text-[#5B6B82]">
                    {opt.subtitle}
                  </span>
                </button>
              ))}
            </div>
          </div>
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
