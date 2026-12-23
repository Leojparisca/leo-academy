"use client";

import { Minus, Pause, Play, Plus, RotateCcw } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { PercussionKind } from "@/lib/audio-engine";
import { useAudioEngine } from "@/lib/use-audio-engine";
import { cn } from "@/lib/utils";

const PADS: Array<{
  id: PercussionKind;
  label: string;
  sub: string;
  key: string;
}> = [
  { id: "kick", label: "Bombo", sub: "Grave · tiempo 1", key: "K" },
  { id: "snare", label: "Caja", sub: "Acento · tiempo 2 y 4", key: "S" },
  { id: "woodblock", label: "Clave", sub: "Pulso madera", key: "W" },
  { id: "click", label: "Clic", sub: "Metrónomo", key: "C" },
];

const METERS = [
  { beats: 3, label: "3/4 Vals" },
  { beats: 4, label: "4/4 Común" },
  { beats: 6, label: "6/8 Compuesto" },
] as const;

const TEMPO_PRESETS = [
  { label: "Lento", bpm: 65 },
  { label: "Medio", bpm: 84 },
  { label: "Rápido", bpm: 110 },
] as const;

export function RhythmStudio({ active = true }: { active?: boolean }) {
  const audio = useAudioEngine();
  const [running, setRunning] = useState(false);
  const [bpm, setBpm] = useState(84);
  const [beats, setBeats] = useState<number>(4);
  const [beat, setBeat] = useState(-1);
  const [flash, setFlash] = useState<PercussionKind | null>(null);

  const runningRef = useRef(false);
  const bpmRef = useRef(bpm);
  const beatsRef = useRef<number>(beats);
  const nextRef = useRef(0);
  const stepRef = useRef(0);
  const queueRef = useRef<Array<{ time: number; beat: number }>>([]);
  const timerRef = useRef<number | null>(null);
  const frameRef = useRef<number | null>(null);
  const flashRef = useRef<number | null>(null);

  bpmRef.current = bpm;
  beatsRef.current = beats;

  useEffect(() => {
    if (!active) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (
        target instanceof Element &&
        target.closest("input, textarea, select, [contenteditable='true']")
      ) {
        return;
      }
      const pad = PADS.find((item) => item.key === event.key.toUpperCase());
      if (!pad) return;
      event.preventDefault();
      audio.playPercussion(pad.id);
      setFlash(pad.id);
      if (flashRef.current) window.clearTimeout(flashRef.current);
      flashRef.current = window.setTimeout(() => setFlash(null), 130);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, audio]);

  const stop = useCallback(() => {
    runningRef.current = false;
    setRunning(false);
    setBeat(-1);
    queueRef.current = [];
    if (timerRef.current) window.clearInterval(timerRef.current);
    if (frameRef.current) cancelAnimationFrame(frameRef.current);
    timerRef.current = null;
    frameRef.current = null;
  }, []);

  useEffect(() => {
    return () => {
      stop();
      if (flashRef.current) window.clearTimeout(flashRef.current);
    };
  }, [stop]);

  useEffect(() => {
    if (!active) stop();
  }, [active, stop]);

  const start = useCallback(() => {
    if (runningRef.current) return;
    audio.unlock();
    queueRef.current = [];
    stepRef.current = 0;
    nextRef.current = audio.now() + 0.09;
    runningRef.current = true;
    setRunning(true);
    setBeat(-1);

    const schedule = () => {
      const now = audio.now();
      const horizon = now + 0.16;
      while (nextRef.current < horizon) {
        const step = stepRef.current;
        const when = nextRef.current;
        audio.playPercussion("click", { when, accent: step === 0 });
        queueRef.current.push({ time: when, beat: step });
        stepRef.current = (step + 1) % beatsRef.current;
        nextRef.current += 60 / bpmRef.current;
      }
    };

    schedule();
    timerRef.current = window.setInterval(schedule, 25);

    const paint = () => {
      const now = audio.now();
      while (queueRef.current.length && queueRef.current[0].time <= now) {
        const next = queueRef.current.shift();
        if (next) setBeat(next.beat);
      }
      frameRef.current = requestAnimationFrame(paint);
    };
    frameRef.current = requestAnimationFrame(paint);
  }, [audio]);

  const tapPad = (kind: PercussionKind) => {
    audio.unlock();
    audio.playPercussion(kind);
    setFlash(kind);
    if (flashRef.current) window.clearTimeout(flashRef.current);
    flashRef.current = window.setTimeout(() => setFlash(null), 130);
  };

  const toggle = () => {
    if (runningRef.current) stop();
    else start();
  };

  const adjustBpm = (delta: number) =>
    setBpm((value) => Math.min(180, Math.max(40, value + delta)));

  return (
    <div className="space-y-4">
      <section
        className="rounded-3xl border border-[#E2E8F0] bg-white p-5 shadow-[0_8px_28px_rgba(15,23,42,0.05)]"
        aria-label="Metrónomo"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span
              className={cn(
                "h-2.5 w-2.5 rounded-full transition-colors",
                running ? "bg-[#10B981]" : "bg-[#CBD5E1]",
              )}
            />
            <span className="text-[12px] font-semibold text-[#5B6B82]">
              {running ? "Metrónomo sonando" : "Metrónomo apagado"}
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              stop();
              setBpm(84);
              setBeats(4);
            }}
            aria-label="Reiniciar metrónomo"
            className="flex items-center gap-1 rounded-full bg-[#F5F7FC] px-2.5 py-1 text-[11px] font-semibold text-[#5B6B82] hover:text-[#0F172A]"
          >
            <RotateCcw size={11} />
            Reiniciar
          </button>
        </div>

        {/* Big BPM display + Play/Pause */}
        <div className="mt-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => adjustBpm(-5)}
              aria-label="Bajar 5 BPM"
              className="grid h-10 w-10 place-items-center rounded-full bg-[#F5F7FC] text-[#0F172A] hover:bg-[#EAF1FF]"
            >
              <Minus size={16} />
            </button>
            <div className="min-w-[78px] text-center">
              <p className="font-display text-[42px] font-bold leading-none tabular-nums text-[#0F172A]">
                {bpm}
              </p>
              <p className="mt-1 text-[11px] font-semibold text-[#5B6B82]">
                BPM
              </p>
            </div>
            <button
              type="button"
              onClick={() => adjustBpm(5)}
              aria-label="Subir 5 BPM"
              className="grid h-10 w-10 place-items-center rounded-full bg-[#F5F7FC] text-[#0F172A] hover:bg-[#EAF1FF]"
            >
              <Plus size={16} />
            </button>
          </div>

          <button
            type="button"
            onClick={toggle}
            className={cn(
              "flex h-12 items-center gap-2 rounded-full px-5 text-[14px] font-bold transition-colors",
              running
                ? "bg-[#2563EB] text-white"
                : "bg-[#0B0F19] text-white hover:bg-[#1E293B]",
            )}
          >
            {running ? <Pause size={16} /> : <Play size={16} fill="currentColor" />}
            {running ? "Detener" : "Iniciar"}
          </button>
        </div>

        {/* Visual beat lights */}
        <div className="mt-5 flex items-center justify-center gap-2.5">
          {Array.from({ length: beats }, (_, index) => {
            const isActive = running && beat === index;
            return (
              <div
                key={index}
                className={cn(
                  "grid h-10 flex-1 place-items-center rounded-2xl border text-[13px] font-bold tabular-nums transition-all duration-100",
                  isActive
                    ? index === 0
                      ? "scale-[1.03] border-[#2563EB] bg-[#2563EB] text-white"
                      : "scale-[1.03] border-[#0B0F19] bg-[#0B0F19] text-white"
                    : "border-[#E2E8F0] bg-[#F5F7FC] text-[#5B6B82]",
                )}
              >
                {index + 1}
              </div>
            );
          })}
        </div>

        {/* Slider + quick presets */}
        <div className="mt-4 space-y-3">
          <input
            className="w-full accent-[#2563EB]"
            type="range"
            min={40}
            max={180}
            value={bpm}
            onChange={(event) => setBpm(Number(event.target.value))}
            aria-label="Velocidad del metrónomo en BPM"
          />

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {TEMPO_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => setBpm(preset.bpm)}
                  className={cn(
                    "rounded-full px-3 py-1 text-[11px] font-semibold transition-colors",
                    bpm === preset.bpm
                      ? "bg-[#EAF1FF] text-[#2563EB]"
                      : "bg-[#F5F7FC] text-[#5B6B82] hover:text-[#0F172A]",
                  )}
                >
                  {preset.label} ({preset.bpm})
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 rounded-full bg-[#F5F7FC] p-0.5">
              {METERS.map((meter) => (
                <button
                  key={meter.beats}
                  type="button"
                  onClick={() => setBeats(meter.beats)}
                  aria-pressed={beats === meter.beats}
                  className={cn(
                    "rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors",
                    beats === meter.beats
                      ? "bg-white text-[#2563EB] shadow-sm"
                      : "text-[#5B6B82] hover:text-[#0F172A]",
                  )}
                >
                  {meter.label.split(" ")[0]}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Tactile percussion pads */}
      <section className="rounded-3xl border border-[#E2E8F0] bg-white p-4 shadow-[0_8px_28px_rgba(15,23,42,0.05)]">
        <p className="mb-3 text-[12px] font-semibold text-[#5B6B82]">
          Pads de percusión · toca para acompañar el pulso
        </p>
        <div className="grid grid-cols-2 gap-2.5">
          {PADS.map((pad) => {
            const activePad = flash === pad.id;
            return (
              <button
                key={pad.id}
                type="button"
                onPointerDown={(event) => {
                  event.preventDefault();
                  tapPad(pad.id);
                }}
                aria-label={`Tocar ${pad.label}`}
                className={cn(
                  "flex min-h-[76px] touch-none select-none flex-col items-start justify-between rounded-2xl border px-3.5 py-3 text-left transition-all duration-100 active:scale-[0.98]",
                  activePad
                    ? "border-[#2563EB] bg-[#EAF1FF] text-[#2563EB]"
                    : "border-[#E2E8F0] bg-[#F5F7FC] text-[#0F172A] hover:border-[#CBD5E1]",
                )}
              >
                <span className="text-[15px] font-bold leading-none">
                  {pad.label}
                </span>
                <span className="text-[11px] font-medium text-[#5B6B82]">
                  {pad.sub}
                </span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
