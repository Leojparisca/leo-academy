"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ArrowDown, ArrowUp, Check, Sparkles, Volume2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LessonKeyboard } from "@/components/curriculum/lesson-keyboard";
import { starsForAccuracy, type MelodyDrill } from "@/data/curriculum";
import { formatMidi } from "@/lib/harmony";
import { useAudioEngine } from "@/lib/use-audio-engine";
import { cn } from "@/lib/utils";

const INTERVAL_NAMES: Record<number, { short: string; label: string }> = {
  2: { short: "2ª", label: "2ª mayor" },
  3: { short: "3ªm", label: "3ª menor" },
  4: { short: "3ªM", label: "3ª mayor" },
  5: { short: "4ª", label: "4ª justa" },
  7: { short: "5ª", label: "5ª justa" },
  12: { short: "8ª", label: "Octava" },
};

// Treble clef staff Y positions (step 0 = C4 ledger line below staff, step 7 = C5 3rd space)
const STAFF_NOTES: Array<{ midi: number; step: number; name: string }> = [
  { midi: 60, step: 0, name: "Do" },
  { midi: 62, step: 1, name: "Re" },
  { midi: 64, step: 2, name: "Mi" },
  { midi: 65, step: 3, name: "Fa" },
  { midi: 67, step: 4, name: "Sol" },
  { midi: 69, step: 5, name: "La" },
  { midi: 71, step: 6, name: "Si" },
  { midi: 72, step: 7, name: "Do agudo" },
];

function TrebleStaffSvg({ targetMidi }: { targetMidi: number }) {
  const entry = STAFF_NOTES.find((n) => n.midi === targetMidi) ?? STAFF_NOTES[0];
  // Bottom staff line (E4, step 2) at y=96; each diatonic step = 8px upward
  const noteY = 96 - (entry.step - 2) * 8;
  const stemDown = entry.step >= 6;

  return (
    <div className="flex justify-center rounded-2xl border border-[#E2E8F0] bg-[#FAFBFD] py-3">
      <svg
        viewBox="0 0 260 132"
        className="h-[120px] w-[240px]"
        role="img"
        aria-label="Pentagrama en clave de sol"
      >
        {/* 5 staff lines: E4(96), G4(80), B4(64), D5(48), F5(32) */}
        {[32, 48, 64, 80, 96].map((y) => (
          <line
            key={y}
            x1="18"
            y1={y}
            x2="242"
            y2={y}
            stroke="#94A3B8"
            strokeWidth="1.5"
          />
        ))}
        {/* Treble Clef */}
        <text
          x="26"
          y="96"
          fontSize="74"
          fill="#0F172A"
          fontFamily="serif"
          aria-hidden
        >
          𝄞
        </text>
        {/* Ledger line for C4 */}
        {entry.step === 0 && (
          <line
            x1="126"
            y1={noteY}
            x2="168"
            y2={noteY}
            stroke="#0F172A"
            strokeWidth="2"
          />
        )}
        {/* Notehead */}
        <ellipse
          cx="147"
          cy={noteY}
          rx="10"
          ry="7.5"
          transform={`rotate(-16 147 ${noteY})`}
          fill="#2563EB"
        />
        {/* Stem */}
        <line
          x1={stemDown ? 138 : 156}
          y1={noteY}
          x2={stemDown ? 138 : 156}
          y2={stemDown ? noteY + 38 : noteY - 38}
          stroke="#2563EB"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}

type EarRound = {
  firstMidi: number;
  secondMidi: number;
  interval: number;
  direction: "up" | "down";
};

const SCALES: Array<{
  title: string;
  subtitle: string;
  startMidi: number;
  endMidi: number;
  notes: number[];
}> = [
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

  const totalRounds =
    drill.mode === "scale" ? SCALES.length : Math.max(4, drill.rounds);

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

  const readRounds = useMemo<number[]>(() => {
    const order = [60, 64, 67, 72, 62, 65, 69, 71];
    return Array.from({ length: totalRounds }, (_, i) => order[i % order.length]);
  }, [totalRounds]);

  const [roundIdx, setRoundIdx] = useState(0);
  const [scaleStep, setScaleStep] = useState(0);
  const [activeMidi, setActiveMidi] = useState<number | null>(null);
  const [revealMidis, setRevealMidis] = useState<number[]>([]);
  const [wrongMidi, setWrongMidi] = useState<number | null>(null);
  const [autoHint, setAutoHint] = useState(false);
  const [locked, setLocked] = useState(false);
  const [feedback, setFeedback] = useState<{
    id: number;
    label: string;
    tone: "ok" | "soft";
  } | null>(null);

  const mistakesRef = useRef(0);
  const missStreakRef = useRef(0);
  const doneRef = useRef(false);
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

  // Auto-play audio prompt on new direction/interval round
  useEffect(() => {
    if (drill.mode !== "direction" && drill.mode !== "interval") return;
    const pair = earRounds[roundIdx];
    if (!pair) return;
    const id = after(260, () => playPair(pair));
    return () => window.clearTimeout(id);
  }, [after, drill.mode, earRounds, playPair, roundIdx]);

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

  /* ---------------- Mode 2: Scale Builder (C Major & G Major) ----------- */
  const handleScaleKey = (midi: number) => {
    if (locked || doneRef.current) return;
    const currentScale = SCALES[roundIdx] ?? SCALES[0];
    audioRef.current.unlock();
    audioRef.current.playNote(midi, 0.55, 0.82);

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
  };

  /* ---------------- Mode 4: Treble Clef Sight Reading ------------------- */
  const handleReadKey = (midi: number) => {
    if (locked || doneRef.current) return;
    const expected = readRounds[roundIdx];
    audioRef.current.unlock();
    audioRef.current.playNote(midi, 0.6, 0.84);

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
  };

  const currentPair = earRounds[roundIdx];
  const currentScale = SCALES[roundIdx] ?? SCALES[0];
  const currentReadMidi = readRounds[roundIdx] ?? 60;

  return (
    <div className="space-y-4">
      {/* Round counter */}
      <div className="flex items-center justify-between text-[12px] font-semibold text-[#5B6B82]">
        <span>{drill.label}</span>
        <span className="rounded-full bg-white px-3 py-0.5 font-bold text-[#0F172A] shadow-sm">
          {roundIdx + 1} / {totalRounds}
        </span>
      </div>

      {/* MODE: DIRECTION */}
      {drill.mode === "direction" && currentPair && (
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

      {/* MODE: SCALE (C Major + G Major with F# black key) */}
      {drill.mode === "scale" && (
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
                return (
                  <span
                    key={midi}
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
            wrongMidi={wrongMidi}
            onPress={handleScaleKey}
          />
        </div>
      )}

      {/* MODE: INTERVAL EAR TRAINING */}
      {drill.mode === "interval" && currentPair && (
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

      {/* MODE: TREBLE CLEF READING */}
      {drill.mode === "read" && (
        <div className="space-y-4">
          <div className="rounded-3xl border border-[#E2E8F0] bg-white p-4 text-center shadow-[0_10px_28px_rgba(15,23,42,0.06)]">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#2563EB]">
              Lectura en Clave de Sol
            </p>
            <p className="mt-0.5 text-[13px] font-medium text-[#5B6B82]">
              Toca en el piano la nota que aparece en el pentagrama.
            </p>
            <div className="mt-3">
              <TrebleStaffSvg targetMidi={currentReadMidi} />
            </div>
          </div>

          <LessonKeyboard
            startMidi={60}
            endMidi={72}
            picked={revealMidis}
            highlighted={autoHint ? [currentReadMidi] : []}
            wrongMidi={wrongMidi}
            showLabels={autoHint}
            onPress={handleReadKey}
          />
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
