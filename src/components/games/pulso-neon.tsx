"use client";

import { Flame, Heart, Play, RotateCcw, Sparkles, Trophy, Zap } from "lucide-react";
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
import {
  readStoredRhythmCalibration,
  rhythmCompensation,
} from "@/lib/use-rhythm-calibration";
import { cn } from "@/lib/utils";

const GAME_ID = "pulso-neon";
const START_BPM = 92;
const MAX_BPM = 136;
const TRAVEL_TIME = 1.65; // seconds from right edge to target ring
const EARLY_WIN = 0.16;
const LATE_WIN = 0.22;
const PERFECT_WIN = 0.065;

const GROOVE_CHORDS: number[][] = [
  [48, 55, 60, 64], // C
  [45, 52, 57, 60], // Am
  [41, 53, 57, 60], // F
  [43, 50, 55, 59], // G
];

type PulseOrb = {
  id: number;
  hitTime: number;
  kind: "beat" | "offbeat";
  judged: boolean;
  missed?: boolean;
};

type Spark = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
  size: number;
};

function vibrate(ms: number) {
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
    navigator.vibrate(ms);
  }
}

export function PulsoNeon() {
  const audio = useAudioEngine();
  const { activeStudent, recordGameResult } = useAcademy();
  const audioRef = useRef(audio);
  audioRef.current = audio;

  const [phase, setPhase] = useState<"idle" | "playing" | "over">("idle");
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [lives, setLives] = useState(3);
  const [bpm, setBpm] = useState(START_BPM);
  const [judge, setJudge] = useState<{ id: number; text: string; tone: "perfect" | "good" | "miss" } | null>(null);
  const [best, setBest] = useState<GameRecord | null>(null);
  const [prevBestSnap, setPrevBestSnap] = useState<number | null>(null);
  const [isNewRecord, setIsNewRecord] = useState(false);
  const [dailyBonus, setDailyBonus] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const stateRef = useRef({
    running: false,
    bpm: START_BPM,
    barIndex: 0,
    nextBarTime: 0,
    orbs: [] as PulseOrb[],
    sparks: [] as Spark[],
    nextId: 1,
    score: 0,
    combo: 0,
    bestCombo: 0,
    hits: 0,
    misses: 0,
    lives: 3,
    ringPulse: 0,
    shake: 0,
    compSeconds: 0,
    lastFrame: 0,
  });

  useEffect(() => {
    setBest(readBestRecord(activeStudent?.id, GAME_ID));
  }, [activeStudent?.id]);

  const showJudge = useCallback((text: string, tone: "perfect" | "good" | "miss") => {
    setJudge({ id: Date.now() + Math.random(), text, tone });
  }, []);

  const endGame = useCallback(() => {
    const s = stateRef.current;
    if (!s.running) return;
    s.running = false;
    setPhase("over");
    vibrate(60);

    const total = Math.max(1, s.hits + s.misses);
    const accuracy = Math.round((s.hits / total) * 100);
    const prev = readBestRecord(activeStudent?.id, GAME_ID);
    setPrevBestSnap(prev?.score ?? null);
    const beat = s.score > 0 && (!prev || s.score > prev.score);
    setIsNewRecord(beat);

    if (s.score > 0) {
      const saved = saveBestRecord(activeStudent?.id, GAME_ID, {
        score: s.score,
        accuracy,
        maxBpm: s.bpm,
        links: s.bestCombo,
      });
      if (saved) setBest(saved);
      const daily = tryCompleteDailyChallenge(activeStudent?.id, GAME_ID, s.score);
      setDailyBonus(Boolean(daily));
      const baseXp = Math.max(15, Math.min(120, Math.round(s.hits * 2.2)));
      void recordGameResult({
        skill: "rhythm",
        accuracy,
        xp: baseXp + (daily ? daily.xpBonus : 0),
        detail: daily
          ? `Pulso Neón · ${s.bpm} BPM (+Reto Diario)`
          : `Pulso Neón · ${s.bpm} BPM`,
      });
    }
  }, [activeStudent?.id, recordGameResult]);

  const scheduleBar = useCallback(() => {
    const s = stateRef.current;
    const barStart = s.nextBarTime;
    const spb = 60 / s.bpm;

    // Backing drum beat + warm piano chord on beat 1
    for (let b = 0; b < 4; b += 1) {
      const when = barStart + b * spb;
      audioRef.current.playPercussion(b % 2 === 0 ? "kick" : "snare", {
        when,
        accent: b === 0,
      });
      audioRef.current.playPercussion("hat", { when: when + 0.5 * spb });
    }
    const chord = GROOVE_CHORDS[s.barIndex % GROOVE_CHORDS.length];
    const releaseMs = Math.max(
      120,
      Math.round((barStart - audioRef.current.now() + spb * 3.2) * 1000),
    );
    chord.forEach((midi) => {
      audioRef.current.engine.noteOn(midi, 0.34, { when: barStart });
      window.setTimeout(() => audioRef.current.noteOff(midi), releaseMs);
    });

    // Spawn target orbs for this bar — gets spicier as barIndex grows!
    const patterns: number[][] =
      s.barIndex < 2
        ? [[0, 2], [0, 1, 2, 3]]
        : s.barIndex < 5
          ? [[0, 1, 2, 3], [0, 1, 2.5, 3]]
          : [[0, 1, 2.5, 3], [0, 0.5, 2, 3], [0, 1.5, 2, 3.5]];
    const chosen = patterns[s.barIndex % patterns.length];
    for (const beatOffset of chosen) {
      s.orbs.push({
        id: s.nextId++,
        hitTime: barStart + beatOffset * spb,
        kind: beatOffset % 1 === 0 ? "beat" : "offbeat",
        judged: false,
      });
    }

    s.barIndex += 1;
    s.nextBarTime = barStart + 4 * spb;

    // Speed up every 3 bars!
    if (s.barIndex % 3 === 0 && s.bpm < MAX_BPM) {
      s.bpm = Math.min(MAX_BPM, s.bpm + 6);
      setBpm(s.bpm);
    }
  }, []);

  const startGame = () => {
    audioRef.current.unlock();
    const s = stateRef.current;
    const comp = rhythmCompensation(
      readStoredRhythmCalibration(),
      audioRef.current.getLatency(),
    );
    s.running = true;
    s.bpm = START_BPM;
    s.barIndex = 0;
    s.nextBarTime = audioRef.current.now() + 1.1;
    s.orbs = [];
    s.sparks = [];
    s.score = 0;
    s.combo = 0;
    s.bestCombo = 0;
    s.hits = 0;
    s.misses = 0;
    s.lives = 3;
    s.ringPulse = 0;
    s.shake = 0;
    s.compSeconds = comp.seconds;
    s.lastFrame = performance.now();

    scheduleBar();
    scheduleBar();

    setPhase("playing");
    setScore(0);
    setCombo(0);
    setLives(3);
    setBpm(START_BPM);
    setJudge(null);
    setIsNewRecord(false);
    setDailyBonus(false);
    setPrevBestSnap(readBestRecord(activeStudent?.id, GAME_ID)?.score ?? null);
  };

  const handleTap = useCallback(() => {
    const s = stateRef.current;
    if (!s.running) return;
    audioRef.current.unlock();
    audioRef.current.playPercussion("woodblock");
    s.ringPulse = 1;

    const now = audioRef.current.now() - s.compSeconds;
    let bestOrb: PulseOrb | null = null;
    let bestDist = Number.POSITIVE_INFINITY;

    for (const orb of s.orbs) {
      if (orb.judged || orb.missed) continue;
      const delta = now - orb.hitTime;
      if (delta < -EARLY_WIN || delta > LATE_WIN) continue;
      const dist = Math.abs(delta);
      if (dist < bestDist) {
        bestOrb = orb;
        bestDist = dist;
      }
    }

    const canvas = canvasRef.current;
    const ringX = canvas ? canvas.clientWidth * 0.22 : 80;
    const ringY = canvas ? canvas.clientHeight * 0.5 : 100;

    if (!bestOrb) {
      // Early/stray tap penalty only resets combo (doesn't unfairly steal a heart)
      s.combo = 0;
      setCombo(0);
      showJudge("¡Espera el aro!", "miss");
      return;
    }

    bestOrb.judged = true;
    const isPerfect = bestDist <= PERFECT_WIN;
    s.hits += 1;
    s.combo += 1;
    s.bestCombo = Math.max(s.bestCombo, s.combo);
    const mult = s.combo >= 15 ? 4 : s.combo >= 8 ? 3 : s.combo >= 4 ? 2 : 1;
    s.score += (isPerfect ? 30 : 18) * mult;

    vibrate(isPerfect ? 14 : 8);
    showJudge(
      isPerfect ? (s.combo >= 8 ? "¡EN FUEGO!" : "¡PERFECTO!") : "¡BIEN!",
      isPerfect ? "perfect" : "good",
    );

    const colors = isPerfect
      ? ["#FBBF24", "#38BDF8", "#34D399", "#FFFFFF"]
      : ["#38BDF8", "#818CF8"];
    for (let i = 0; i < (isPerfect ? 16 : 9); i += 1) {
      const a = (Math.PI * 2 * i) / (isPerfect ? 16 : 9) + Math.random() * 0.3;
      const spd = 80 + Math.random() * 190;
      s.sparks.push({
        x: ringX,
        y: ringY,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life: 1,
        color: colors[i % colors.length],
        size: 3 + Math.random() * 3,
      });
    }

    setScore(s.score);
    setCombo(s.combo);
  }, [showJudge]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.code === "Space" || e.key === "Enter") {
        if (!stateRef.current.running) return;
        e.preventDefault();
        handleTap();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [handleTap]);

  useEffect(() => {
    const render = (frameNow: number) => {
      const canvas = canvasRef.current;
      const s = stateRef.current;
      if (canvas) {
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const w = canvas.clientWidth;
        const h = canvas.clientHeight;
        if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
          canvas.width = Math.round(w * dpr);
          canvas.height = Math.round(h * dpr);
        }
        const ctx = canvas.getContext("2d");
        if (ctx) {
          const dt = s.lastFrame ? Math.min(0.05, (frameNow - s.lastFrame) / 1000) : 0;
          s.lastFrame = frameNow;
          const audioNow = audioRef.current.now() - s.compSeconds;

          if (s.running) {
            if (s.nextBarTime - audioNow < 2.2) {
              scheduleBar();
            }
            for (const orb of s.orbs) {
              if (!orb.judged && !orb.missed && audioNow - orb.hitTime > LATE_WIN) {
                orb.missed = true;
                s.misses += 1;
                s.combo = 0;
                s.lives -= 1;
                s.shake = 10;
                setCombo(0);
                setLives(s.lives);
                showJudge("¡Se escapó!", "miss");
                vibrate(35);
                if (s.lives <= 0) {
                  endGame();
                  break;
                }
              }
            }
            s.orbs = s.orbs.filter((o) => audioNow - o.hitTime < 0.6);
          }

          if (s.ringPulse > 0) s.ringPulse = Math.max(0, s.ringPulse - dt * 6);
          if (s.shake > 0) s.shake = Math.max(0, s.shake - dt * 36);

          ctx.save();
          ctx.scale(dpr, dpr);
          if (s.shake > 0) {
            ctx.translate((Math.random() - 0.5) * s.shake, (Math.random() - 0.5) * s.shake);
          }

          // Neon dark track background
          const grad = ctx.createLinearGradient(0, 0, w, 0);
          grad.addColorStop(0, "#0F172A");
          grad.addColorStop(1, s.combo >= 8 ? "#312E81" : "#1E293B");
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, w, h);

          const ringX = w * 0.22;
          const cy = h * 0.5;

          // Track rail
          ctx.strokeStyle = "rgba(255,255,255,0.14)";
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(0, cy);
          ctx.lineTo(w, cy);
          ctx.stroke();

          // Target ring
          const r = 24 + s.ringPulse * 9;
          ctx.strokeStyle = s.combo >= 8 ? "#FBBF24" : "#38BDF8";
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(ringX, cy, r, 0, Math.PI * 2);
          ctx.stroke();

          ctx.fillStyle = `rgba(56, 189, 248, ${0.12 + s.ringPulse * 0.28})`;
          ctx.beginPath();
          ctx.arc(ringX, cy, r - 2, 0, Math.PI * 2);
          ctx.fill();

          // Incoming orbs
          if (s.running) {
            for (const orb of s.orbs) {
              if (orb.judged) continue;
              const timeLeft = orb.hitTime - audioNow;
              const progress = 1 - timeLeft / TRAVEL_TIME;
              if (progress < -0.1 || progress > 1.25) continue;
              const x = w - progress * (w - ringX);
              const orbR = orb.kind === "offbeat" ? 13 : 17;

              ctx.fillStyle = orb.missed
                ? "#F43F5E"
                : orb.kind === "offbeat"
                  ? "#F59E0B"
                  : "#38BDF8";
              ctx.beginPath();
              ctx.arc(x, cy, orbR, 0, Math.PI * 2);
              ctx.fill();

              ctx.fillStyle = "#FFFFFF";
              ctx.beginPath();
              ctx.arc(x - 3, cy - 3, orbR * 0.32, 0, Math.PI * 2);
              ctx.fill();
            }
          }

          // Sparks
          for (let i = s.sparks.length - 1; i >= 0; i -= 1) {
            const p = s.sparks[i];
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.life -= dt * 2.5;
            if (p.life <= 0) {
              s.sparks.splice(i, 1);
              continue;
            }
            ctx.globalAlpha = p.life;
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.globalAlpha = 1;
          ctx.restore();
        }
      }
      rafRef.current = requestAnimationFrame(render);
    };
    rafRef.current = requestAnimationFrame(render);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      stateRef.current.running = false;
    };
  }, [endGame, scheduleBar, showJudge]);

  const nearMiss = !isNewRecord ? nearMissMessage(GAME_ID, score, prevBestSnap) : null;

  return (
    <div className="space-y-4">
      {/* Top HUD */}
      <div className="flex items-center justify-between rounded-2xl border border-[#E2E8F0] bg-white px-4 py-2.5 shadow-sm">
        <div className="flex items-center gap-1">
          {[0, 1, 2].map((i) => (
            <Heart
              key={i}
              size={18}
              className={cn(
                "transition-all",
                i < lives ? "fill-rose-500 text-rose-500" : "text-[#CBD5E1]",
              )}
            />
          ))}
        </div>

        <div className="flex items-center gap-2">
          <span className="rounded-full bg-[#F5F7FC] px-2.5 py-0.5 text-[11px] font-bold text-[#0F172A]">
            {bpm} BPM
          </span>
          {combo >= 4 && (
            <span className="flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
              <Flame size={12} />
              x{combo}
            </span>
          )}
          {best && (
            <span className="flex items-center gap-1 text-[12px] font-bold text-[#0F172A]">
              <Trophy size={13} className="text-amber-500" />
              {best.score}
            </span>
          )}
        </div>
      </div>

      <ArcadeCrownBar
        gameId={GAME_ID}
        score={score}
        prevBest={prevBestSnap}
        active={phase === "playing"}
      />

      {/* Neon Track Canvas */}
      <div className="relative overflow-hidden rounded-3xl border border-[#1E293B] bg-[#0F172A] shadow-[0_16px_40px_rgba(15,23,42,0.22)]">
        <div className="pointer-events-none absolute inset-x-0 top-3 z-10 flex items-center justify-between px-4">
          <span className="font-display text-[26px] font-bold tabular-nums text-white">
            {score}
          </span>
          {judge && (
            <span
              key={judge.id}
              className={cn(
                "rounded-full px-3 py-1 text-[12px] font-extrabold",
                judge.tone === "perfect"
                  ? "bg-amber-400 text-[#0B0F19]"
                  : judge.tone === "good"
                    ? "bg-sky-400 text-[#0B0F19]"
                    : "bg-rose-500 text-white",
              )}
            >
              {judge.text}
            </span>
          )}
        </div>

        <canvas
          ref={canvasRef}
          onPointerDown={(e) => {
            e.preventDefault();
            if (phase === "playing") handleTap();
          }}
          className="block h-[210px] w-full touch-none select-none"
        />
      </div>

      {/* Giant 1-tap button */}
      {phase === "playing" ? (
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            handleTap();
          }}
          className="flex min-h-[156px] w-full touch-none select-none flex-col items-center justify-center gap-2 rounded-3xl border-2 border-[#0B0F19] bg-[#0B0F19] text-white shadow-[0_14px_34px_rgba(11,15,25,0.26)] transition-transform active:scale-[0.97]"
        >
          <Zap size={30} className="text-sky-400" />
          <span className="font-display text-[18px] font-bold">
            TOCA CUANDO LLEGUE AL ARO
          </span>
        </button>
      ) : (
        <div className="rounded-3xl border border-[#E2E8F0] bg-white p-5 text-center shadow-sm">
          {phase === "over" ? (
            <>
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
              <p className="font-display text-[36px] font-bold leading-none text-[#0F172A]">
                {score} pts
              </p>
              <p className="mt-1 text-[12px] text-[#5B6B82]">
                Velocidad máxima: {bpm} BPM · Mejor racha: {stateRef.current.bestCombo}
              </p>
              {nearMiss && (
                <p className="mt-2 text-[12px] font-semibold text-amber-700">
                  {nearMiss}
                </p>
              )}
              <button
                type="button"
                onClick={startGame}
                className="neu-button neu-button--primary mt-4 w-full"
              >
                <RotateCcw size={15} />
                Revancha inmediata
              </button>
            </>
          ) : (
            <>
              <p className="font-display text-[18px] font-bold text-[#0F172A]">
                Un solo toque · Pura precisión
              </p>
              <p className="mt-1 text-[12px] text-[#5B6B82]">
                Toca el botón justo cuando cada esfera azul o dorada cruce el aro. Cada 3 compases sube la velocidad.
              </p>
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  startGame();
                }}
                className="neu-button neu-button--primary mt-4 w-full"
              >
                <Play size={15} fill="currentColor" />
                ¡A jugar!
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
