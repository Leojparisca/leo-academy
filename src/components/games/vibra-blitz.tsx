"use client";

import { Clock, Flame, Play, RotateCcw, Sparkles, Trophy, Volume2 } from "lucide-react";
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

const GAME_ID = "vibra-blitz";
const START_SECONDS = 30;

type Mood = "alegre" | "triste" | "suspenso";

type Prompt = {
  root: number;
  mood: Mood;
  notes: number[];
};

const ROOTS = [57, 58, 60, 62, 64, 65, 67, 69];

function buildPrompt(includeSuspense: boolean): Prompt {
  const moods: Mood[] = includeSuspense
    ? ["alegre", "triste", "suspenso"]
    : ["alegre", "triste"];
  const mood = moods[Math.floor(Math.random() * moods.length)];
  const root = ROOTS[Math.floor(Math.random() * ROOTS.length)];
  const intervals =
    mood === "alegre"
      ? [0, 4, 7, 12]
      : mood === "triste"
        ? [0, 3, 7, 12]
        : [0, 3, 6, 9];
  return { root, mood, notes: intervals.map((i) => root + i) };
}

function vibrate(ms: number) {
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
    navigator.vibrate(ms);
  }
}

export function VibraBlitz() {
  const audio = useAudioEngine();
  const { activeStudent, recordGameResult } = useAcademy();
  const audioRef = useRef(audio);
  audioRef.current = audio;

  const [phase, setPhase] = useState<"idle" | "playing" | "over">("idle");
  const [timeLeft, setTimeLeft] = useState(START_SECONDS);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [totalCount, setTotalCount] = useState(0);
  const [prompt, setPrompt] = useState<Prompt | null>(null);
  const [flash, setFlash] = useState<"ok" | "bad" | "bonus" | null>(null);
  const [best, setBest] = useState<GameRecord | null>(null);
  const [prevBestSnap, setPrevBestSnap] = useState<number | null>(null);
  const [isNewRecord, setIsNewRecord] = useState(false);
  const [dailyBonus, setDailyBonus] = useState(false);

  const scoreRef = useRef(0);
  const correctRef = useRef(0);
  const totalRef = useRef(0);
  const bestComboRef = useRef(0);
  const finishedRef = useRef(false);

  useEffect(() => {
    setBest(readBestRecord(activeStudent?.id, GAME_ID));
  }, [activeStudent?.id]);

  const playChord = useCallback((p: Prompt) => {
    // Rich rolled grand-piano chord so the emotional color lands instantly
    p.notes.forEach((midi, idx) => {
      window.setTimeout(() => {
        audioRef.current.playNote(midi, 1.45, idx === 0 ? 0.84 : 0.76);
      }, idx * 32);
    });
  }, []);

  const finish = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    setPhase("over");
    vibrate(50);

    const finalScore = scoreRef.current;
    const accuracy =
      totalRef.current > 0
        ? Math.round((correctRef.current / totalRef.current) * 100)
        : 0;
    const prev = readBestRecord(activeStudent?.id, GAME_ID);
    setPrevBestSnap(prev?.score ?? null);
    const beat = finalScore > 0 && (!prev || finalScore > prev.score);
    setIsNewRecord(beat);

    if (finalScore > 0) {
      const saved = saveBestRecord(activeStudent?.id, GAME_ID, {
        score: finalScore,
        accuracy,
        maxBpm: correctRef.current,
        links: bestComboRef.current,
      });
      if (saved) setBest(saved);
      const daily = tryCompleteDailyChallenge(activeStudent?.id, GAME_ID, finalScore);
      setDailyBonus(Boolean(daily));
      const baseXp = Math.max(15, Math.min(120, Math.round(correctRef.current * 4)));
      void recordGameResult({
        skill: "harmony",
        accuracy,
        xp: baseXp + (daily ? daily.xpBonus : 0),
        detail: daily
          ? `Vibra Blitz · ${correctRef.current} aciertos (+Reto Diario)`
          : `Vibra Blitz · ${correctRef.current} aciertos`,
      });
    }
  }, [activeStudent?.id, recordGameResult]);

  useEffect(() => {
    if (phase !== "playing") return;
    const id = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          finish();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase, finish]);

  const startGame = () => {
    audioRef.current.unlock();
    finishedRef.current = false;
    scoreRef.current = 0;
    correctRef.current = 0;
    totalRef.current = 0;
    bestComboRef.current = 0;
    setDailyBonus(false);
    setPrevBestSnap(readBestRecord(activeStudent?.id, GAME_ID)?.score ?? null);

    setScore(0);
    setCombo(0);
    setBestCombo(0);
    setCorrectCount(0);
    setTotalCount(0);
    setTimeLeft(START_SECONDS);
    setIsNewRecord(false);
    setFlash(null);

    const first = buildPrompt(false);
    setPrompt(first);
    setPhase("playing");
    playChord(first);
  };

  const answer = (picked: Mood) => {
    if (phase !== "playing" || !prompt) return;
    audioRef.current.unlock();
    totalRef.current += 1;
    setTotalCount(totalRef.current);

    let nextCombo = combo;
    if (picked === prompt.mood) {
      correctRef.current += 1;
      setCorrectCount(correctRef.current);
      nextCombo = combo + 1;
      setCombo(nextCombo);
      if (nextCombo > bestComboRef.current) {
        bestComboRef.current = nextCombo;
        setBestCombo(nextCombo);
      }
      const fire = nextCombo >= 3;
      const gain = fire ? 40 : 20;
      scoreRef.current += gain;
      setScore(scoreRef.current);

      if (nextCombo % 3 === 0) {
        setTimeLeft((t) => Math.min(45, t + 3));
        setFlash("bonus");
        vibrate(18);
      } else {
        setFlash("ok");
        vibrate(10);
      }
    } else {
      nextCombo = 0;
      setCombo(0);
      setFlash("bad");
      vibrate(35);
    }

    // Immediate next chord — zero waiting!
    const next = buildPrompt(nextCombo >= 5 || correctRef.current >= 6);
    setPrompt(next);
    window.setTimeout(() => setFlash(null), 260);
    window.setTimeout(() => playChord(next), 150);
  };

  const showSuspense = combo >= 5 || correctCount >= 6;
  const pct = Math.min(100, Math.round((timeLeft / START_SECONDS) * 100));
  const nearMiss = !isNewRecord ? nearMissMessage(GAME_ID, score, prevBestSnap) : null;

  return (
    <div className="space-y-4">
      <div
        className={cn(
          "rounded-3xl border bg-white p-5 shadow-[0_12px_36px_rgba(15,23,42,0.06)] transition-colors duration-150",
          flash === "ok" || flash === "bonus"
            ? "border-[#10B981] bg-[#ECFDF5]"
            : flash === "bad"
              ? "border-rose-400 bg-rose-50"
              : "border-[#E2E8F0]",
        )}
      >
        {/* Top bar */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex items-center gap-1 rounded-full bg-[#0B0F19] px-3 py-1 text-[13px] font-bold tabular-nums text-white">
              <Clock size={13} />
              {timeLeft}s
            </span>
            {flash === "bonus" && (
              <span className="rounded-full bg-[#10B981] px-2.5 py-0.5 text-[11px] font-extrabold text-white">
                +3s 🔥
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {combo >= 3 && (
              <span className="flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-bold text-amber-800">
                <Flame size={12} />
                x2 · {combo}
              </span>
            )}
            <span className="font-display text-[22px] font-bold tabular-nums text-[#0F172A]">
              {score}
            </span>
            {best && (
              <span className="flex items-center gap-1 rounded-full bg-[#F5F7FC] px-2.5 py-1 text-[11px] font-bold text-[#5B6B82]">
                <Trophy size={11} className="text-amber-500" />
                {best.score}
              </span>
            )}
          </div>
        </div>

        {/* Countdown progress bar */}
        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#E2E8F0]">
          <div
            className={cn(
              "h-full rounded-full transition-all duration-300",
              timeLeft <= 7 ? "bg-rose-500" : combo >= 3 ? "bg-amber-500" : "bg-[#2563EB]",
            )}
            style={{ width: `${pct}%` }}
          />
        </div>

        <div className="mt-3">
          <ArcadeCrownBar
            gameId={GAME_ID}
            score={score}
            prevBest={prevBestSnap}
            active={phase === "playing"}
          />
        </div>

        {phase === "idle" && (
          <div className="py-6 text-center">
            <p className="text-[36px]" aria-hidden>
              ☀️ 🌧️ 🎬
            </p>
            <h2 className="mt-2 font-display text-[22px] font-bold text-[#0F172A]">
              ¿Qué vibra sientes en 30 segundos?
            </h2>
            <p className="mx-auto mt-1.5 max-w-[290px] text-[13px] text-[#5B6B82]">
              Escucha el piano y elige rápido si suena alegre, triste o de suspenso. Cada 3 seguidos te regala +3 segundos.
            </p>
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                startGame();
              }}
              className="neu-button neu-button--primary mt-5 w-full"
            >
              <Play size={16} fill="currentColor" />
              Empezar Blitz 30s
            </button>
          </div>
        )}

        {phase === "playing" && prompt && (
          <div className="mt-5 space-y-4">
            <div className="flex flex-col items-center justify-center rounded-2xl bg-[#F5F7FC] py-5">
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  playChord(prompt);
                }}
                className="flex h-14 w-14 items-center justify-center rounded-full bg-[#2563EB] text-white shadow-[0_10px_24px_rgba(37,99,235,0.32)] active:scale-95"
                aria-label="Volver a escuchar el sonido"
              >
                <Volume2 size={24} />
              </button>
              <p className="mt-2 text-[12px] font-semibold text-[#5B6B82]">
                ¿Qué emoción escuchas?
              </p>
            </div>

            <div className={cn("grid gap-3", showSuspense ? "grid-cols-3" : "grid-cols-2")}>
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  answer("alegre");
                }}
                className="flex min-h-[112px] touch-none select-none flex-col items-center justify-center gap-1.5 rounded-3xl border-2 border-amber-300 bg-amber-50 text-amber-900 transition-transform active:scale-95"
              >
                <span className="text-[30px]" aria-hidden>☀️</span>
                <span className="font-display text-[16px] font-bold">Alegre</span>
              </button>

              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  answer("triste");
                }}
                className="flex min-h-[112px] touch-none select-none flex-col items-center justify-center gap-1.5 rounded-3xl border-2 border-indigo-300 bg-indigo-50 text-indigo-900 transition-transform active:scale-95"
              >
                <span className="text-[30px]" aria-hidden>🌧️</span>
                <span className="font-display text-[16px] font-bold">Triste</span>
              </button>

              {showSuspense && (
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    answer("suspenso");
                  }}
                  className="flex min-h-[112px] touch-none select-none flex-col items-center justify-center gap-1.5 rounded-3xl border-2 border-purple-300 bg-purple-50 text-purple-900 transition-transform active:scale-95"
                >
                  <span className="text-[30px]" aria-hidden>🎬</span>
                  <span className="font-display text-[15px] font-bold">Suspenso</span>
                </button>
              )}
            </div>
          </div>
        )}

        {phase === "over" && (
          <div className="py-5 text-center">
            <div className="mb-2 flex flex-wrap items-center justify-center gap-1.5">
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
            <p className="font-display text-[44px] font-bold leading-none tabular-nums text-[#0F172A]">
              {score} pts
            </p>
            <p className="mt-1.5 text-[13px] text-[#5B6B82]">
              {correctCount} de {totalCount} aciertos · Mejor racha: {bestCombo}
            </p>
            {nearMiss && (
              <p className="mt-2 text-[12px] font-semibold text-amber-700">
                {nearMiss}
              </p>
            )}
            <button
              type="button"
              onClick={startGame}
              className="neu-button neu-button--primary mt-5 w-full"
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
