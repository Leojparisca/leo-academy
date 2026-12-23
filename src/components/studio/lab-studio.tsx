"use client";

import { Lightbulb, Play, Sparkles } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useAudioEngine } from "@/lib/use-audio-engine";
import { cn } from "@/lib/utils";

const LAB_KEYS = [
  { english: "C", spanish: "Do", pc: 0 },
  { english: "G", spanish: "Sol", pc: 7 },
  { english: "D", spanish: "Re", pc: 2 },
  { english: "A", spanish: "La", pc: 9 },
  { english: "E", spanish: "Mi", pc: 4 },
  { english: "B", spanish: "Si", pc: 11 },
  { english: "F#", spanish: "Fa♯", pc: 6 },
  { english: "C#", spanish: "Do♯", pc: 1 },
  { english: "G#", spanish: "Sol♯", pc: 8 },
  { english: "D#", spanish: "Re♯", pc: 3 },
  { english: "A#", spanish: "La♯", pc: 10 },
  { english: "F", spanish: "Fa", pc: 5 },
];

const SPANISH_NOTES = [
  "Do",
  "Do♯",
  "Re",
  "Re♯",
  "Mi",
  "Fa",
  "Fa♯",
  "Sol",
  "Sol♯",
  "La",
  "La♯",
  "Si",
];

const MAJOR_SCALE = [0, 2, 4, 5, 7, 9, 11, 12];
const MINOR_SCALE = [0, 2, 3, 5, 7, 8, 10, 12];

/** Keep SSR and client trig output identical to avoid hydration drift. */
const round3 = (value: number) => Math.round(value * 1000) / 1000;

export function LabStudio({ active = true }: { active?: boolean }) {
  const [selected, setSelected] = useState(0);
  const [minor, setMinor] = useState(false);
  const audio = useAudioEngine();
  const timersRef = useRef<number[]>([]);

  const key = LAB_KEYS[selected];
  const intervals = minor ? [0, 3, 7] : [0, 4, 7];

  const chordNotes = useMemo(
    () => intervals.map((interval) => 60 + key.pc + interval),
    [intervals, key.pc],
  );

  const chordLabels = useMemo(
    () => chordNotes.map((midi) => SPANISH_NOTES[midi % 12]),
    [chordNotes],
  );

  const scaleNotes = useMemo(() => {
    const pattern = minor ? MINOR_SCALE : MAJOR_SCALE;
    return pattern.map((interval) => 60 + key.pc + interval);
  }, [key.pc, minor]);

  useEffect(() => {
    if (!active) {
      for (const timer of timersRef.current) window.clearTimeout(timer);
      timersRef.current = [];
    }
    return () => {
      for (const timer of timersRef.current) window.clearTimeout(timer);
      timersRef.current = [];
    };
  }, [active]);

  const playScale = () => {
    audio.unlock();
    for (const timer of timersRef.current) window.clearTimeout(timer);
    timersRef.current = [];
    scaleNotes.forEach((midi, index) => {
      timersRef.current.push(
        window.setTimeout(() => audio.playNote(midi, 0.45, 0.78), index * 260),
      );
    });
  };

  const playKey = (index: number, nextMinor = minor) => {
    audio.unlock();
    setSelected(index);
    const next = LAB_KEYS[index];
    const nextIntervals = nextMinor ? [0, 3, 7] : [0, 4, 7];
    const notes = nextIntervals.map((interval) => 60 + next.pc + interval);
    audio.playChord(notes, 1.9, 0.78);
  };

  const neighborLeft = LAB_KEYS[(selected + 11) % 12];
  const neighborRight = LAB_KEYS[(selected + 1) % 12];

  return (
    <div className="space-y-4">
      <section className="rounded-3xl border border-[#E2E8F0] bg-white p-5 shadow-[0_8px_28px_rgba(15,23,42,0.05)]">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-[20px] font-bold leading-tight text-[#0F172A]">
              Explorador de acordes
            </h2>
            <p className="mt-1 text-[12px] text-[#5B6B82]">
              Toca cualquier nota del círculo para escuchar cómo suena su acorde.
            </p>
          </div>
          <div className="flex flex-none items-center gap-0.5 rounded-full bg-[#F5F7FC] p-1">
            <button
              type="button"
              onClick={() => {
                setMinor(false);
                playKey(selected, false);
              }}
              aria-pressed={!minor}
              className={cn(
                "rounded-full px-3 py-1 text-[12px] font-semibold transition-colors",
                !minor
                  ? "bg-white text-[#2563EB] shadow-sm"
                  : "text-[#5B6B82] hover:text-[#0F172A]",
              )}
            >
              Mayor
            </button>
            <button
              type="button"
              onClick={() => {
                setMinor(true);
                playKey(selected, true);
              }}
              aria-pressed={minor}
              className={cn(
                "rounded-full px-3 py-1 text-[12px] font-semibold transition-colors",
                minor
                  ? "bg-white text-[#2563EB] shadow-sm"
                  : "text-[#5B6B82] hover:text-[#0F172A]",
              )}
            >
              Menor
            </button>
          </div>
        </div>

        <div className="relative mx-auto mt-5 aspect-square w-full max-w-[292px]">
          <svg
            viewBox="0 0 100 100"
            className="absolute inset-0 h-full w-full"
            aria-hidden
          >
            <circle
              cx="50"
              cy="50"
              r="42"
              fill="none"
              stroke="#E2E8F0"
              strokeWidth="0.8"
            />
            <circle
              cx="50"
              cy="50"
              r="28"
              fill="none"
              stroke="#DBEAFE"
              strokeWidth="0.6"
              strokeDasharray="1.8 2.2"
            />
            {LAB_KEYS.map((item, index) => {
              const angle = (index / 12) * Math.PI * 2 - Math.PI / 2;
              const x1 = round3(50 + Math.cos(angle) * 35);
              const y1 = round3(50 + Math.sin(angle) * 35);
              const x2 = round3(50 + Math.cos(angle) * 41);
              const y2 = round3(50 + Math.sin(angle) * 41);
              return (
                <line
                  key={item.english}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke={index === selected ? "#2563EB" : "#E2E8F0"}
                  strokeWidth={index === selected ? "0.9" : "0.5"}
                />
              );
            })}
          </svg>

          {LAB_KEYS.map((item, index) => {
            const angle = (index / 12) * Math.PI * 2 - Math.PI / 2;
            const left = round3(50 + Math.cos(angle) * 42);
            const top = round3(50 + Math.sin(angle) * 42);
            const activeKey = index === selected;
            return (
              <button
                key={item.english}
                type="button"
                onPointerDown={(event) => {
                  event.preventDefault();
                  playKey(index);
                }}
                aria-label={`${item.spanish} ${minor ? "menor" : "mayor"}`}
                aria-pressed={activeKey}
                className={cn(
                  "absolute grid h-[40px] w-[40px] -translate-x-1/2 -translate-y-1/2 touch-none select-none place-items-center rounded-full border text-[11px] font-bold transition-all duration-150",
                  activeKey
                    ? "scale-110 border-[#2563EB] bg-[#2563EB] text-white shadow-[0_8px_18px_rgba(37,99,235,0.3)]"
                    : "border-[#E2E8F0] bg-[#F5F7FC] text-[#0F172A] hover:border-[#94A3B8]",
                )}
                style={{ left: `${left}%`, top: `${top}%` }}
              >
                {item.spanish}
              </button>
            );
          })}

          <div className="absolute inset-[27%] flex flex-col items-center justify-center text-center">
            <span className="text-[11px] font-semibold text-[#5B6B82]">
              Acorde {minor ? "menor" : "mayor"}
            </span>
            <span className="mt-0.5 font-display text-[28px] font-bold leading-none text-[#0F172A]">
              {key.spanish}
              {minor ? "m" : ""}
            </span>
            <span className="mt-1.5 rounded-full bg-[#EAF1FF] px-2.5 py-0.5 text-[11px] font-bold text-[#2563EB]">
              {chordLabels.join(" · ")}
            </span>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => {
              audio.unlock();
              audio.playChord(chordNotes, 2.2, 0.8);
            }}
            className="flex h-11 items-center justify-center gap-2 rounded-full bg-[#0B0F19] px-4 text-[13px] font-bold text-white hover:bg-[#1E293B]"
          >
            <Play size={14} fill="currentColor" />
            Escuchar acorde
          </button>
          <button
            type="button"
            onClick={playScale}
            className="flex h-11 items-center justify-center gap-2 rounded-full border border-[#E2E8F0] bg-[#F5F7FC] px-4 text-[13px] font-bold text-[#0F172A] hover:bg-[#EAF1FF] hover:text-[#2563EB]"
          >
            <Sparkles size={14} />
            Escuchar escala
          </button>
        </div>
      </section>

      <div className="flex items-start gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-4">
        <span className="grid h-8 w-8 flex-none place-items-center rounded-full bg-[#FEF3C7] text-[#D97706]">
          <Lightbulb size={15} />
        </span>
        <p className="text-[12px] leading-relaxed text-[#5B6B82]">
          <strong className="font-semibold text-[#0F172A]">
            ¿Cómo usar esto en canciones?
          </strong>{" "}
          Los acordes vecinos en el círculo combinan perfecto entre sí. Si tocas{" "}
          <strong className="text-[#0F172A]">{key.spanish}</strong>, prueba pasar a{" "}
          <strong className="text-[#0F172A]">{neighborLeft.spanish}</strong> o{" "}
          <strong className="text-[#0F172A]">{neighborRight.spanish}</strong>.
        </p>
      </div>
    </div>
  );
}
