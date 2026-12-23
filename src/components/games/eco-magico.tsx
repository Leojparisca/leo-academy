"use client";

import { Flame, Play, RotateCcw, Sparkles, Trophy, Volume2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArcadeCrownBar } from "@/components/games/arcade-hud";
import { useAcademy } from "@/components/providers/academy-provider";
import {
  nearMissMessage,
  tryCompleteDailyChallenge,
} from "@/lib/arcade-meta";
import {
  readBestRecord,
  saveBestRecord,
  type GameRecord,
} from "@/lib/game-records";
import { useAudioEngine } from "@/lib/use-audio-engine";
import { cn } from "@/lib/utils";

const GAME_ID = "eco-magico";

type Pad = {
  id: number;
  midi: number;
  idle: string;
  lit: string;
  ring: string;
  key: string;
};

const PADS_4: Pad[] = [
  {
    id: 0,
    midi: 60, // C4
    idle: "bg-[#2563EB]/12 border-[#2563EB]/30 text-[#1D4ED8]",
    lit: "bg-[#2563EB] border-[#60A5FA] text-white shadow-[0_0_32px_rgba(37,99,235,0.55)] scale-[0.96]",
    ring: "bg-[#2563EB]",
    key: "1",
  },
  {
    id: 1,
    midi: 64, // E4
    idle: "bg-[#10B981]/12 border-[#10B981]/30 text-[#047857]",
    lit: "bg-[#10B981] border-[#6EE7B7] text-white shadow-[0_0_32px_rgba(16,185,129,0.55)] scale-[0.96]",
    ring: "bg-[#10B981]",
    key: "2",
  },
  {
    id: 2,
    midi: 67, // G4
    idle: "bg-[#F59E0B]/12 border-[#F59E0B]/30 text-[#B45309]",
    lit: "bg-[#F59E0B] border-[#FDE68A] text-white shadow-[0_0_32px_rgba(245,158,11,0.55)] scale-[0.96]",
    ring: "bg-[#F59E0B]",
    key: "3",
  },
  {
    id: 3,
    midi: 72, // C5
    idle: "bg-[#EC4899]/12 border-[#EC4899]/30 text-[#BE185D]",
    lit: "bg-[#EC4899] border-[#F9A8D4] text-white shadow-[0_0_32px_rgba(236,72,153,0.55)] scale-[0.96]",
    ring: "bg-[#EC4899]",
    key: "4",
  },
];

const PADS_6: Pad[] = [
  ...PADS_4.slice(0, 3),
  {
    id: 3,
    midi: 69, // A4
    idle: "bg-[#8B5CF6]/12 border-[#8B5CF6]/30 text-[#6D28D9]",
    lit: "bg-[#8B5CF6] border-[#C4B5FD] text-white shadow-[0_0_32px_rgba(139,92,246,0.55)] scale-[0.96]",
    ring: "bg-[#8B5CF6]",
    key: "4",
  },
  {
    id: 4,
    midi: 72, // C5
    idle: "bg-[#EC4899]/12 border-[#EC4899]/30 text-[#BE185D]",
    lit: "bg-[#EC4899] border-[#F9A8D4] text-white shadow-[0_0_32px_rgba(236,72,153,0.55)] scale-[0.96]",
    ring: "bg-[#EC4899]",
    key: "5",
  },
  {
    id: 5,
    midi: 74, // D5
    idle: "bg-[#06B6D4]/12 border-[#06B6D4]/30 text-[#0E7490]",
    lit: "bg-[#06B6D4] border-[#67E8F9] text-white shadow-[0_0_32px_rgba(6,182,212,0.55)] scale-[0.96]",
    ring: "bg-[#06B6D4]",
    key: "6",
  },
];

function vibrate(ms: number) {
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
    navigator.vibrate(ms);
  }
}

export function EcoMagico() {
  const audio = useAudioEngine();
  const { activeStudent, recordGameResult } = useAcademy();
  const audioRef = useRef(audio);
  audioRef.current = audio;

  const [proMode, setProMode] = useState(false);
  const pads = proMode ? PADS_6 : PADS_4;

  const [phase, setPhase] = useState<"idle" | "showing" | "playing" | "over">("idle");
  const [round, setRound] = useState(0);
  const [score, setScore] = useState(0);
  const [litPad, setLitPad] = useState<number | null>(null);
  const [stepProgress, setStepProgress] = useState(0);
  const [best, setBest] = useState<GameRecord | null>(null);
  const [prevBestSnap, setPrevBestSnap] = useState<number | null>(null);
  const [isNewRecord, setIsNewRecord] = useState(false);
  const [dailyBonus, setDailyBonus] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);

  const sequenceRef = useRef<number[]>([]);
  const inputIdxRef = useRef(0);
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    setBest(readBestRecord(activeStudent?.id, GAME_ID));
  }, [activeStudent?.id]);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  useEffect(() => clearTimers, [clearTimers]);

  const playSequence = useCallback(
    (seq: number[], currentPads: Pad[]) => {
      clearTimers();
      setPhase("showing");
      setStepProgress(0);
      // Gets faster and flashier as rounds climb!
      const stepMs = Math.max(290, 560 - seq.length * 24);
      const flashMs = seq.length >= 6 ? Math.round(stepMs * 0.42) : Math.round(stepMs * 0.65);

      seq.forEach((padId, idx) => {
        const startId = window.setTimeout(() => {
          const pad = currentPads[padId];
          if (pad) {
            setLitPad(padId);
            audioRef.current.playNote(pad.midi, 0.7, 0.84);
          }
          const offId = window.setTimeout(() => setLitPad(null), flashMs);
          timersRef.current.push(offId);
        }, 420 + idx * stepMs);
        timersRef.current.push(startId);
      });

      const doneId = window.setTimeout(() => {
        setLitPad(null);
        inputIdxRef.current = 0;
        setPhase("playing");
      }, 460 + seq.length * stepMs);
      timersRef.current.push(doneId);
    },
    [clearTimers],
  );

  const startGame = () => {
    audioRef.current.unlock();
    clearTimers();
    setIsNewRecord(false);
    setDailyBonus(false);
    setPrevBestSnap(readBestRecord(activeStudent?.id, GAME_ID)?.score ?? null);
    setBanner(null);
    const first = Math.floor(Math.random() * pads.length);
    sequenceRef.current = [first];
    setRound(1);
    setScore(0);
    playSequence([first], pads);
  };

  const handlePadTap = (padId: number) => {
    if (phase !== "playing") return;
    audioRef.current.unlock();
    const pad = pads[padId];
    if (!pad) return;

    setLitPad(padId);
    vibrate(12);
    const offId = window.setTimeout(() => setLitPad(null), 160);
    timersRef.current.push(offId);

    const expected = sequenceRef.current[inputIdxRef.current];
    if (padId !== expected) {
      // Mistake!
      audioRef.current.playNote(45, 0.45, 0.6);
      vibrate(55);
      setPhase("over");
      const finalScore = score;
      const reachedRound = Math.max(0, round - 1);
      const prev = readBestRecord(activeStudent?.id, GAME_ID);
      setPrevBestSnap(prev?.score ?? null);
      const beat = finalScore > 0 && (!prev || finalScore > prev.score);
      setIsNewRecord(beat);
      if (finalScore > 0) {
        const saved = saveBestRecord(activeStudent?.id, GAME_ID, {
          score: finalScore,
          accuracy: Math.min(100, 65 + reachedRound * 5),
          maxBpm: reachedRound,
          links: reachedRound,
        });
        if (saved) setBest(saved);
        const daily = tryCompleteDailyChallenge(activeStudent?.id, GAME_ID, finalScore);
        setDailyBonus(Boolean(daily));
        const baseXp = Math.max(15, Math.min(120, reachedRound * 14));
        void recordGameResult({
          skill: "melody",
          accuracy: Math.min(100, 65 + reachedRound * 5),
          xp: baseXp + (daily ? daily.xpBonus : 0),
          detail: daily
            ? `Eco Mágico · Ronda ${reachedRound} (+Reto Diario)`
            : `Eco Mágico · Ronda ${reachedRound}`,
        });
      }
      return;
    }

    // Correct!
    audioRef.current.playNote(pad.midi, 0.75, 0.86);
    inputIdxRef.current += 1;
    setStepProgress(inputIdxRef.current);

    if (inputIdxRef.current >= sequenceRef.current.length) {
      const bonus = (proMode ? 35 : 25) * sequenceRef.current.length;
      const nextScore = score + bonus;
      const nextRound = round + 1;
      setScore(nextScore);
      setRound(nextRound);
      setBanner(
        nextRound >= 7
          ? "⚡ ¡MODO RELÁMPAGO!"
          : nextRound >= 4
            ? "🔥 ¡OÍDO EN FUEGO!"
            : "¡BIEN!",
      );

      const nextPad = Math.floor(Math.random() * pads.length);
      const nextSeq = [...sequenceRef.current, nextPad];
      sequenceRef.current = nextSeq;

      const nextTimer = window.setTimeout(() => {
        setBanner(null);
        playSequence(nextSeq, pads);
      }, 650);
      timersRef.current.push(nextTimer);
    }
  };

  const nearMiss = !isNewRecord ? nearMissMessage(GAME_ID, score, prevBestSnap) : null;

  return (
    <div className="space-y-4">
      {/* Mode toggle + HUD */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1 rounded-full border border-[#E2E8F0] bg-white p-1">
          <button
            type="button"
            disabled={phase === "showing" || phase === "playing"}
            onClick={() => setProMode(false)}
            className={cn(
              "rounded-full px-3 py-1 text-[12px] font-semibold transition-colors disabled:opacity-50",
              !proMode ? "bg-[#0B0F19] text-white" : "text-[#5B6B82]",
            )}
          >
            4 colores
          </button>
          <button
            type="button"
            disabled={phase === "showing" || phase === "playing"}
            onClick={() => setProMode(true)}
            className={cn(
              "rounded-full px-3 py-1 text-[12px] font-semibold transition-colors disabled:opacity-50",
              proMode ? "bg-[#0B0F19] text-white" : "text-[#5B6B82]",
            )}
          >
            6 colores · Pro
          </button>
        </div>

        <div className="flex items-center gap-2">
          {best && (
            <span className="flex items-center gap-1 rounded-full border border-[#E2E8F0] bg-white px-3 py-1 text-[12px] font-bold text-[#0F172A]">
              <Trophy size={12} className="text-amber-500" />
              {best.score}
            </span>
          )}
        </div>
      </div>

      {/* Main Arena */}
      <div className="relative overflow-hidden rounded-3xl border border-[#E2E8F0] bg-white p-5 shadow-[0_12px_36px_rgba(15,23,42,0.06)]">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5B6B82]">
              {phase === "idle"
                ? "Escucha y repite el eco"
                : phase === "showing"
                  ? "Escucha atento…"
                  : phase === "playing"
                    ? `Tu turno (${stepProgress}/${sequenceRef.current.length})`
                    : "Fin de la partida"}
            </p>
            <p className="mt-0.5 font-display text-[28px] font-bold leading-none tabular-nums text-[#0F172A]">
              {score} <span className="text-[13px] font-semibold text-[#5B6B82]">pts</span>
            </p>
          </div>

          <div className="text-right">
            {banner ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-3 py-1 text-[12px] font-bold text-amber-800">
                <Flame size={13} />
                {banner}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#F5F7FC] px-3 py-1 text-[12px] font-bold text-[#0F172A]">
                Ronda {round}
              </span>
            )}
          </div>
        </div>

        <div className="mt-3">
          <ArcadeCrownBar
            gameId={GAME_ID}
            score={score}
            prevBest={prevBestSnap}
            active={phase === "showing" || phase === "playing"}
          />
        </div>

        {/* Glowing Simon-style musical pads */}
        <div
          className={cn(
            "mt-5 grid gap-3",
            proMode ? "grid-cols-3" : "grid-cols-2",
          )}
        >
          {pads.map((pad) => {
            const isLit = litPad === pad.id;
            return (
              <button
                key={pad.id}
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  handlePadTap(pad.id);
                }}
                disabled={phase !== "playing"}
                aria-label={`Pad musical ${pad.id + 1}`}
                className={cn(
                  "flex touch-none select-none flex-col items-center justify-center rounded-3xl border-2 transition-all duration-100",
                  proMode ? "h-[116px]" : "h-[138px]",
                  isLit ? pad.lit : pad.idle,
                  phase !== "playing" && !isLit && "opacity-80",
                )}
              >
                <span
                  className={cn(
                    "h-5 w-5 rounded-full transition-transform",
                    isLit ? "scale-125 bg-white" : pad.ring,
                  )}
                />
              </button>
            );
          })}
        </div>

        {/* Start or Replay CTA */}
        {phase === "idle" && (
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              startGame();
            }}
            className="neu-button neu-button--primary mt-5 h-13 w-full text-[15px]"
          >
            <Play size={16} fill="currentColor" />
            Empezar Eco Mágico
          </button>
        )}

        {phase === "playing" && (
          <div className="mt-4 flex justify-center">
            <button
              type="button"
              onClick={() => playSequence(sequenceRef.current, pads)}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#F5F7FC] px-3.5 py-1.5 text-[12px] font-semibold text-[#5B6B82] hover:text-[#0F172A]"
            >
              <Volume2 size={13} />
              Escuchar de nuevo
            </button>
          </div>
        )}

        {phase === "over" && (
          <div className="mt-5 rounded-2xl border border-[#E2E8F0] bg-[#F5F7FC] p-4 text-center">
            <div className="mb-1.5 flex flex-wrap items-center justify-center gap-1.5">
              {isNewRecord && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-3 py-0.5 text-[11px] font-extrabold text-[#0B0F19]">
                  <Sparkles size={11} />
                  ¡NUEVO RÉCORD!
                </span>
              )}
              {dailyBonus && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400 px-3 py-0.5 text-[11px] font-extrabold text-[#0B0F19]">
                  ⚡ RETO DIARIO +80 XP
                </span>
              )}
            </div>
            <p className="text-[14px] font-bold text-[#0F172A]">
              Llegaste a la ronda {round} · {score} puntos
            </p>
            {nearMiss && (
              <p className="mt-1.5 text-[12px] font-semibold text-amber-700">
                {nearMiss}
              </p>
            )}
            <button
              type="button"
              onClick={startGame}
              className="neu-button neu-button--primary mt-3 w-full"
            >
              <RotateCcw size={15} />
              Revancha inmediata
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
