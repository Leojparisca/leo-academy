"use client";

import { CheckCircle2, Clock, Headphones, Sparkles, Volume2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useAudioEngine } from "@/lib/use-audio-engine";
import { cn } from "@/lib/utils";

type EarQuestion = {
  prompt: string;
  play: (audio: ReturnType<typeof useAudioEngine>) => void;
  options: [string, string];
  correct: 0 | 1;
};

function todayKey() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function timeLeftUntilMidnight() {
  const now = new Date();
  const end = new Date(now);
  end.setHours(24, 0, 0, 0);
  const diffMin = Math.max(1, Math.floor((end.getTime() - now.getTime()) / 60000));
  const h = Math.floor(diffMin / 60);
  const m = diffMin % 60;
  return `${h}h ${String(m).padStart(2, "0")}m`;
}

/** Deterministic daily 3-question ear drill seeded by calendar day. */
function buildDailyQuestions(dateStr: string): EarQuestion[] {
  const seed = dateStr.split("").reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const root = 60 + (seed % 5); // C4..E4
  const q1Up = seed % 2 === 0;
  const q2Major = (seed >> 1) % 2 === 0;
  const q3Wide = (seed >> 2) % 2 === 0;

  return [
    {
      prompt: "¿La segunda nota sube o baja?",
      play: (audio) => {
        audio.playNote(root, 0.45, 0.78);
        window.setTimeout(
          () => audio.playNote(q1Up ? root + 4 : root - 3, 0.6, 0.78),
          420,
        );
      },
      options: ["Sube", "Baja"],
      correct: q1Up ? 0 : 1,
    },
    {
      prompt: "¿Este acorde suena alegre (Mayor) o melancólico (Menor)?",
      play: (audio) => {
        audio.playChord(
          q2Major ? [root, root + 4, root + 7] : [root, root + 3, root + 7],
          1.4,
          0.76,
        );
      },
      options: ["Mayor (alegre)", "Menor (melancólico)"],
      correct: q2Major ? 0 : 1,
    },
    {
      prompt: "¿Es un paso corto (cerca) o un salto amplio (lejos)?",
      play: (audio) => {
        audio.playNote(root, 0.45, 0.78);
        window.setTimeout(
          () => audio.playNote(q3Wide ? root + 7 : root + 2, 0.65, 0.78),
          420,
        );
      },
      options: ["Paso corto", "Salto amplio"],
      correct: q3Wide ? 1 : 0,
    },
  ];
}

export function DailyEarChallenge({
  studentId,
  onCompleted,
}: {
  studentId: string;
  onCompleted?: () => void;
}) {
  const audio = useAudioEngine();
  const audioRef = useRef(audio);
  audioRef.current = audio;

  const dateStr = useMemo(() => todayKey(), []);
  const storageKey = `leo.dailyEar.${studentId}.${dateStr}`;
  const questions = useMemo(() => buildDailyQuestions(dateStr), [dateStr]);

  const [completedToday, setCompletedToday] = useState(false);
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const [hits, setHits] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [countdown, setCountdown] = useState(() => timeLeftUntilMidnight());

  useEffect(() => {
    try {
      setCompletedToday(localStorage.getItem(storageKey) === "done");
    } catch {
      /* ignore */
    }
  }, [storageKey]);

  useEffect(() => {
    const id = window.setInterval(
      () => setCountdown(timeLeftUntilMidnight()),
      60_000,
    );
    return () => window.clearInterval(id);
  }, []);

  const current = questions[index];

  const playCurrent = () => {
    audioRef.current.unlock();
    current?.play(audioRef.current);
  };

  const start = () => {
    setOpen(true);
    setIndex(0);
    setHits(0);
    setPicked(null);
    audioRef.current.unlock();
    questions[0]?.play(audioRef.current);
  };

  const answer = (optionIndex: number) => {
    if (picked !== null || !current) return;
    setPicked(optionIndex);
    const ok = optionIndex === current.correct;
    const nextHits = ok ? hits + 1 : hits;
    if (ok) {
      setHits(nextHits);
      audioRef.current.playNote(76, 0.25, 0.65);
    }

    window.setTimeout(() => {
      if (index === questions.length - 1) {
        try {
          localStorage.setItem(storageKey, "done");
        } catch {
          /* ignore */
        }
        setCompletedToday(true);
        setOpen(false);
        audioRef.current.playChord([60, 64, 67, 72], 1.1, 0.72);
        onCompleted?.();
        return;
      }
      const nextIdx = index + 1;
      setIndex(nextIdx);
      setPicked(null);
      questions[nextIdx]?.play(audioRef.current);
    }, 650);
  };

  if (completedToday && !open) {
    return (
      <section className="flex items-center justify-between gap-3 rounded-3xl border border-emerald-200/80 bg-emerald-50/70 px-4 py-3.5">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid h-9 w-9 flex-none place-items-center rounded-2xl bg-white text-[#10B981] shadow-sm">
            <CheckCircle2 size={18} />
          </span>
          <div className="min-w-0">
            <p className="truncate font-display text-[14px] font-bold text-[#0F172A]">
              Oído del Día afinado
            </p>
            <p className="text-[11px] font-medium text-[#5B6B82]">
              Nuevo reto en {countdown}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={start}
          className="flex-none rounded-full border border-[#E2E8F0] bg-white px-3 py-1.5 text-[11px] font-semibold text-[#5B6B82] hover:text-[#0F172A]"
        >
          Repetir
        </button>
      </section>
    );
  }

  return (
    <section className="rounded-3xl border border-[#DBEAFE] bg-gradient-to-br from-[#EAF1FF]/90 to-white p-4 shadow-[0_10px_30px_rgba(15,23,42,0.05)]">
      {!open ? (
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid h-10 w-10 flex-none place-items-center rounded-2xl bg-white text-[#2563EB] shadow-sm">
              <Headphones size={18} />
            </span>
            <div className="min-w-0">
              <p className="truncate font-display text-[15px] font-bold text-[#0F172A]">
                Oído del Día · 60 seg
              </p>
              <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-medium text-[#5B6B82]">
                <Clock size={11} className="text-[#2563EB]" />
                Caduca en {countdown}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={start}
            className="flex-none rounded-full bg-[#0B0F19] px-4 py-2 text-[12px] font-semibold text-white transition-transform active:scale-95"
          >
            Jugar
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-[#2563EB]">
              <Sparkles size={12} />
              Reto {index + 1} de {questions.length}
            </span>
            <button
              type="button"
              onClick={playCurrent}
              className="inline-flex items-center gap-1 rounded-full border border-[#DBEAFE] bg-white px-3 py-1 text-[11px] font-semibold text-[#2563EB]"
            >
              <Volume2 size={12} />
              Escuchar
            </button>
          </div>

          <p className="font-display text-[16px] font-bold text-[#0F172A]">
            {current.prompt}
          </p>

          <div className="grid grid-cols-2 gap-2">
            {current.options.map((label, optionIdx) => {
              const isPicked = picked === optionIdx;
              const isRight = optionIdx === current.correct;
              return (
                <button
                  key={label}
                  type="button"
                  disabled={picked !== null}
                  onClick={() => answer(optionIdx)}
                  className={cn(
                    "min-h-[44px] rounded-2xl border px-3 py-2 text-[13px] font-semibold transition-all",
                    picked === null
                      ? "border-[#E2E8F0] bg-white text-[#0F172A] hover:border-[#2563EB]"
                      : isRight
                        ? "border-[#10B981] bg-emerald-50 text-[#10B981]"
                        : isPicked
                          ? "border-red-300 bg-red-50 text-red-600"
                          : "border-[#E2E8F0] bg-white/60 text-[#94A3B8]",
                  )}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
