"use client";

import { Flame, Lock, Music, RotateCcw, Sparkles, Trophy } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArcadeCrownBar } from "@/components/games/arcade-hud";
import { useAcademy } from "@/components/providers/academy-provider";
import {
  countTotalCrowns,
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

const GAME_ID = "teclas-fuego";
const LANES = 4;

type Song = {
  id: string;
  title: string;
  tag: string;
  crownsRequired: number;
  baseSpeed: number; // tiles per second
  notes: number[]; // MIDI notes
};

const SONGS: Song[] = [
  {
    id: "oda",
    title: "Oda a la Alegría",
    tag: "Fácil",
    crownsRequired: 0,
    baseSpeed: 2.35,
    notes: [
      64, 64, 65, 67, 67, 65, 64, 62, 60, 60, 62, 64, 64, 62, 62,
      64, 64, 65, 67, 67, 65, 64, 62, 60, 60, 62, 64, 62, 60, 60,
    ],
  },
  {
    id: "estrellita",
    title: "Estrellita",
    tag: "Fácil",
    crownsRequired: 0,
    baseSpeed: 2.25,
    notes: [
      60, 60, 67, 67, 69, 69, 67, 65, 65, 64, 64, 62, 62, 60,
      67, 67, 65, 65, 64, 64, 62, 67, 67, 65, 65, 64, 64, 62,
      60, 60, 67, 67, 69, 69, 67, 65, 65, 64, 64, 62, 62, 60,
    ],
  },
  {
    id: "cumple",
    title: "Cumpleaños Feliz",
    tag: "Clásico",
    crownsRequired: 0,
    baseSpeed: 2.4,
    notes: [
      60, 60, 62, 60, 65, 64,
      60, 60, 62, 60, 67, 65,
      60, 60, 72, 69, 65, 64, 62,
      70, 70, 69, 65, 67, 65,
    ],
  },
  {
    id: "elisa",
    title: "Para Elisa",
    tag: "Medio",
    crownsRequired: 1,
    baseSpeed: 2.8,
    notes: [
      76, 75, 76, 75, 76, 71, 74, 72, 69, 60, 64, 69, 71, 64, 68, 71, 72,
      64, 76, 75, 76, 75, 76, 71, 74, 72, 69, 60, 64, 69, 71, 64, 72, 71, 69,
    ],
  },
  {
    id: "canon",
    title: "Canon en Do",
    tag: "Medio",
    crownsRequired: 2,
    baseSpeed: 2.55,
    notes: [
      76, 74, 72, 71, 69, 67, 69, 71,
      72, 76, 79, 76, 74, 71, 74, 79,
      76, 72, 76, 72, 69, 72, 76, 72,
      65, 69, 72, 69, 67, 71, 74, 79,
    ],
  },
  {
    id: "pirata",
    title: "Aventura Pirata",
    tag: "Rápido",
    crownsRequired: 3,
    baseSpeed: 2.95,
    notes: [
      62, 65, 67, 67, 67, 69, 70, 70, 70, 72, 69, 69, 67, 65, 67,
      62, 65, 67, 67, 67, 70, 72, 72, 72, 74, 70, 70, 69, 67, 69,
    ],
  },
  {
    id: "magico",
    title: "Tema Mágico",
    tag: "Épico",
    crownsRequired: 5,
    baseSpeed: 3.1,
    notes: [
      64, 69, 72, 71, 69, 76, 74, 71,
      69, 72, 71, 68, 71, 64,
      64, 69, 72, 71, 69, 76, 79, 78, 77, 73, 77, 76, 75, 63, 72, 69,
    ],
  },
];

type Tile = {
  id: number;
  lane: number;
  midi: number;
  y: number; // in tile-heights from top (0 = top, VISIBLE_ROWS = bottom)
  hit: boolean;
  hitAt?: number;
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

const VISIBLE_ROWS = 4.2;

function vibrate(ms: number) {
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
    navigator.vibrate(ms);
  }
}

function laneForNote(midi: number, prevLane: number, prevMidi: number): number {
  if (midi === prevMidi) return (prevLane + 1) % LANES;
  if (midi > prevMidi) return Math.min(LANES - 1, prevLane + (midi - prevMidi >= 4 ? 2 : 1)) === prevLane
    ? (prevLane + 1) % LANES
    : Math.min(LANES - 1, prevLane + (midi - prevMidi >= 4 ? 2 : 1));
  const down = Math.max(0, prevLane - (prevMidi - midi >= 4 ? 2 : 1));
  return down === prevLane ? (prevLane + LANES - 1) % LANES : down;
}

export function TeclasFuego() {
  const audio = useAudioEngine();
  const { activeStudent, recordGameResult } = useAcademy();
  const audioRef = useRef(audio);
  audioRef.current = audio;

  const [songIdx, setSongIdx] = useState(0);
  const [phase, setPhase] = useState<"ready" | "playing" | "over">("ready");
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [turboLevel, setTurboLevel] = useState(1);
  const [isNewRecord, setIsNewRecord] = useState(false);
  const [best, setBest] = useState<GameRecord | null>(null);
  const [prevBestSnap, setPrevBestSnap] = useState<number | null>(null);
  const [dailyBonus, setDailyBonus] = useState(false);
  const [totalCrowns, setTotalCrowns] = useState(0);
  const [lockHint, setLockHint] = useState<string | null>(null);
  const [overReason, setOverReason] = useState<"miss" | "wrong">("miss");

  const song = SONGS[songIdx];
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const stateRef = useRef({
    phase: "ready" as "ready" | "playing" | "over",
    tiles: [] as Tile[],
    sparks: [] as Spark[],
    nextTileId: 1,
    noteCursor: 0,
    lastLane: 1,
    lastMidi: 64,
    speed: song.baseSpeed,
    turbo: 1,
    score: 0,
    combo: 0,
    bestCombo: 0,
    hits: 0,
    lastFrame: 0,
    shake: 0,
    wrongLane: -1,
    wrongTimer: 0,
    fever: false,
  });

  useEffect(() => {
    setBest(readBestRecord(activeStudent?.id, GAME_ID));
    setTotalCrowns(countTotalCrowns(activeStudent?.id));
  }, [activeStudent?.id]);

  const spawnTile = useCallback(
    (yPos: number, currentSong: Song) => {
      const s = stateRef.current;
      const midi = currentSong.notes[s.noteCursor % currentSong.notes.length];
      const lane =
        s.noteCursor === 0
          ? 1
          : laneForNote(midi, s.lastLane, s.lastMidi);
      s.lastLane = lane;
      s.lastMidi = midi;
      s.noteCursor += 1;
      s.tiles.push({
        id: s.nextTileId++,
        lane,
        midi,
        y: yPos,
        hit: false,
      });
    },
    [],
  );

  const resetBoard = useCallback(
    (selectedSong: Song) => {
      const s = stateRef.current;
      s.phase = "ready";
      s.tiles = [];
      s.sparks = [];
      s.nextTileId = 1;
      s.noteCursor = 0;
      s.lastLane = 1;
      s.lastMidi = selectedSong.notes[0];
      s.speed = selectedSong.baseSpeed;
      s.turbo = 1;
      s.score = 0;
      s.combo = 0;
      s.bestCombo = 0;
      s.hits = 0;
      s.lastFrame = 0;
      s.shake = 0;
      s.wrongLane = -1;
      s.wrongTimer = 0;
      s.fever = false;

      // Pre-populate visible rows so the first tile sits ready to tap near the bottom
      for (let row = 0; row < 6; row += 1) {
        spawnTile(VISIBLE_ROWS - 1.35 - row, selectedSong);
      }

      setPhase("ready");
      setScore(0);
      setCombo(0);
      setTurboLevel(1);
      setIsNewRecord(false);
      setDailyBonus(false);
      setPrevBestSnap(readBestRecord(activeStudent?.id, GAME_ID)?.score ?? null);
    },
    [spawnTile],
  );

  useEffect(() => {
    resetBoard(song);
  }, [song, resetBoard]);

  const endGame = useCallback(
    (reason: "miss" | "wrong") => {
      const s = stateRef.current;
      if (s.phase === "over") return;
      s.phase = "over";
      s.shake = 12;
      vibrate(45);
      audioRef.current.playPercussion("kick");
      setOverReason(reason);
      setPhase("over");

      const finalScore = s.score;
      const accuracy = Math.min(100, Math.max(55, 65 + Math.round(s.hits * 0.7)));
      const prevBest = readBestRecord(activeStudent?.id, GAME_ID);
      setPrevBestSnap(prevBest?.score ?? null);
      const beatRecord = finalScore > 0 && (!prevBest || finalScore > prevBest.score);
      setIsNewRecord(beatRecord);

      if (finalScore > 0) {
        const saved = saveBestRecord(activeStudent?.id, GAME_ID, {
          score: finalScore,
          accuracy,
          maxBpm: Math.round(s.speed * 40),
          links: s.bestCombo,
        });
        if (saved) setBest(saved);
        setTotalCrowns(countTotalCrowns(activeStudent?.id));
        const daily = tryCompleteDailyChallenge(activeStudent?.id, GAME_ID, finalScore);
        setDailyBonus(Boolean(daily));
        const baseXp = Math.max(10, Math.min(120, Math.round(s.hits * 1.6)));
        void recordGameResult({
          skill: "melody",
          accuracy,
          xp: baseXp + (daily ? daily.xpBonus : 0),
          detail: daily
            ? `Teclas de Fuego · ${song.title} (+Reto Diario)`
            : `Teclas de Fuego · ${song.title}`,
        });
      }
    },
    [activeStudent?.id, recordGameResult, song.title],
  );

  const handleLaneTap = useCallback(
    (lane: number) => {
      const s = stateRef.current;
      if (s.phase === "over") return;
      audioRef.current.unlock();

      // Find the lowest unhit tile (closest to the bottom)
      const unhit = s.tiles.filter((t) => !t.hit);
      if (!unhit.length) return;
      unhit.sort((a, b) => b.y - a.y);
      const target = unhit[0];

      if (target.lane === lane) {
        if (s.phase === "ready") {
          s.phase = "playing";
          s.lastFrame = performance.now();
          setPhase("playing");
        }
        target.hit = true;
        target.hitAt = performance.now();

        // Play the real piano note!
        audioRef.current.playNote(target.midi, 0.9, 0.86);
        vibrate(10);

        s.hits += 1;
        s.combo += 1;
        s.bestCombo = Math.max(s.bestCombo, s.combo);
        const mult = s.combo >= 30 ? 8 : s.combo >= 15 ? 4 : s.combo >= 6 ? 2 : 1;
        s.fever = s.combo >= 15;
        s.score += 10 * mult;

        // Turbo speed boost every full loop of the song!
        const newTurbo = 1 + Math.floor(s.hits / song.notes.length);
        if (newTurbo > s.turbo) {
          s.turbo = newTurbo;
          s.speed = song.baseSpeed * Math.pow(1.14, newTurbo - 1);
          setTurboLevel(newTurbo);
        }

        // Spawn sparks
        const canvas = canvasRef.current;
        if (canvas) {
          const laneW = canvas.clientWidth / LANES;
          const tileH = canvas.clientHeight / VISIBLE_ROWS;
          const cx = lane * laneW + laneW / 2;
          const cy = (target.y + 0.5) * tileH;
          const colors = s.fever
            ? ["#F59E0B", "#FBBF24", "#FEF08A", "#FB923C"]
            : ["#38BDF8", "#2563EB", "#818CF8", "#FFFFFF"];
          for (let i = 0; i < 12; i += 1) {
            const angle = (Math.PI * 2 * i) / 12 + Math.random() * 0.4;
            const spd = 90 + Math.random() * 190;
            s.sparks.push({
              x: cx,
              y: cy,
              vx: Math.cos(angle) * spd,
              vy: Math.sin(angle) * spd - 40,
              life: 1,
              color: colors[i % colors.length],
              size: 3 + Math.random() * 3.5,
            });
          }
        }

        setScore(s.score);
        setCombo(s.combo);
      } else if (s.phase === "playing") {
        s.wrongLane = lane;
        s.wrongTimer = 0.4;
        endGame("wrong");
      }
    },
    [endGame, song.baseSpeed, song.notes.length],
  );

  // Desktop keyboard support: D F J K
  useEffect(() => {
    const map: Record<string, number> = { KeyD: 0, KeyF: 1, KeyJ: 2, KeyK: 3 };
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const lane = map[e.code];
      if (lane !== undefined) {
        e.preventDefault();
        handleLaneTap(lane);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [handleLaneTap]);

  // 60fps canvas loop
  useEffect(() => {
    const loop = (now: number) => {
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
          ctx.save();
          ctx.scale(dpr, dpr);

          const dt = s.lastFrame ? Math.min(0.05, (now - s.lastFrame) / 1000) : 0;
          s.lastFrame = now;

          if (s.phase === "playing") {
            for (const tile of s.tiles) {
              tile.y += s.speed * dt;
            }
            // Spawn new tiles at the top as needed
            let minY = Number.POSITIVE_INFINITY;
            for (const tile of s.tiles) {
              if (tile.y < minY) minY = tile.y;
            }
            while (minY > -1.2) {
              minY -= 1;
              spawnTile(minY, song);
            }
            // Check missed tile at bottom
            for (const tile of s.tiles) {
              if (!tile.hit && tile.y >= VISIBLE_ROWS - 0.05) {
                endGame("miss");
                break;
              }
            }
            // Prune off-screen hit tiles
            s.tiles = s.tiles.filter((t) => t.y < VISIBLE_ROWS + 1.2);
          }

          if (s.shake > 0) {
            const dx = (Math.random() - 0.5) * s.shake;
            const dy = (Math.random() - 0.5) * s.shake;
            ctx.translate(dx, dy);
            s.shake = Math.max(0, s.shake - dt * 40);
          }
          if (s.wrongTimer > 0) s.wrongTimer = Math.max(0, s.wrongTimer - dt);

          // Background gradient (shifts warm gold in Fever mode!)
          const bg = ctx.createLinearGradient(0, 0, 0, h);
          if (s.fever) {
            bg.addColorStop(0, "#1E1B4B");
            bg.addColorStop(0.55, "#312E81");
            bg.addColorStop(1, "#451A03");
          } else {
            bg.addColorStop(0, "#0B1120");
            bg.addColorStop(1, "#172554");
          }
          ctx.fillStyle = bg;
          ctx.fillRect(0, 0, w, h);

          const laneW = w / LANES;
          const tileH = h / VISIBLE_ROWS;

          // Lane dividers
          ctx.strokeStyle = "rgba(255,255,255,0.09)";
          ctx.lineWidth = 1;
          for (let i = 1; i < LANES; i += 1) {
            ctx.beginPath();
            ctx.moveTo(i * laneW, 0);
            ctx.lineTo(i * laneW, h);
            ctx.stroke();
          }

          // Wrong lane red flash
          if (s.wrongLane >= 0 && s.wrongTimer > 0) {
            ctx.fillStyle = `rgba(244, 63, 94, ${s.wrongTimer * 1.1})`;
            ctx.fillRect(s.wrongLane * laneW, 0, laneW, h);
          }

          // Hit zone guide line near bottom
          ctx.fillStyle = "rgba(255,255,255,0.04)";
          ctx.fillRect(0, h - tileH * 1.15, w, tileH * 1.15);

          // Draw tiles
          for (const tile of s.tiles) {
            const x = tile.lane * laneW + 5;
            const y = tile.y * tileH + 4;
            const tw = laneW - 10;
            const th = tileH - 8;

            if (tile.hit) {
              const age = tile.hitAt ? Math.min(1, (now - tile.hitAt) / 220) : 1;
              ctx.globalAlpha = Math.max(0, 1 - age);
              ctx.fillStyle = s.fever ? "#FBBF24" : "#38BDF8";
              ctx.beginPath();
              ctx.roundRect(x, y, tw, th, 14);
              ctx.fill();
              ctx.globalAlpha = 1;
              continue;
            }

            const grad = ctx.createLinearGradient(x, y, x, y + th);
            if (s.fever) {
              grad.addColorStop(0, "#F59E0B");
              grad.addColorStop(1, "#D97706");
            } else {
              grad.addColorStop(0, "#38BDF8");
              grad.addColorStop(1, "#2563EB");
            }
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.roundRect(x, y, tw, th, 14);
            ctx.fill();

            // Inner glossy top highlight
            ctx.fillStyle = "rgba(255,255,255,0.22)";
            ctx.beginPath();
            ctx.roundRect(x + 4, y + 4, tw - 8, th * 0.24, 8);
            ctx.fill();

            // Label on first tile when waiting to start
            if (s.phase === "ready" && tile.id === 1) {
              ctx.fillStyle = "#FFFFFF";
              ctx.font = "700 13px system-ui, sans-serif";
              ctx.textAlign = "center";
              ctx.fillText("TOCA", x + tw / 2, y + th / 2 + 5);
            }
          }

          // Update & draw sparks
          for (let i = s.sparks.length - 1; i >= 0; i -= 1) {
            const p = s.sparks[i];
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.vy += 380 * dt;
            p.life -= dt * 2.4;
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
      rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [endGame, song, spawnTile]);

  const onCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const lane = Math.min(LANES - 1, Math.max(0, Math.floor((x / rect.width) * LANES)));
    handleLaneTap(lane);
  };

  const nearMiss = !isNewRecord ? nearMissMessage(GAME_ID, score, prevBestSnap) : null;

  return (
    <div className="space-y-3">
      {/* Song selector with crown unlocks */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
        {SONGS.map((item, idx) => {
          const locked = totalCrowns < item.crownsRequired;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                if (locked) {
                  setLockHint(
                    `Consigue ${item.crownsRequired} ${item.crownsRequired === 1 ? "corona" : "coronas"} en cualquier juego para desbloquear "${item.title}" (llevas ${totalCrowns}).`,
                  );
                  return;
                }
                setLockHint(null);
                setSongIdx(idx);
              }}
              className={cn(
                "flex-none rounded-full border px-3 py-1.5 text-[12px] font-semibold transition-colors",
                locked
                  ? "border-[#E2E8F0] bg-[#F5F7FC] text-[#94A3B8]"
                  : songIdx === idx
                    ? "border-[#0B0F19] bg-[#0B0F19] text-white"
                    : "border-[#E2E8F0] bg-white text-[#5B6B82] hover:text-[#0F172A]",
              )}
            >
              {locked ? (
                <Lock size={11} className="mr-1 inline" />
              ) : (
                <Music size={11} className="mr-1 inline" />
              )}
              {item.title}
              {locked && (
                <span className="ml-1 rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                  {item.crownsRequired}👑
                </span>
              )}
            </button>
          );
        })}
      </div>

      {lockHint && (
        <p className="rounded-2xl border border-amber-200 bg-amber-50 px-3 py-2 text-[12px] font-medium text-amber-900">
          🔒 {lockHint}
        </p>
      )}

      <ArcadeCrownBar
        gameId={GAME_ID}
        score={score}
        prevBest={prevBestSnap}
        active={phase === "playing"}
      />

      {/* Arcade Stage */}
      <div className="relative overflow-hidden rounded-3xl border border-[#1E293B] bg-[#0B1120] shadow-[0_18px_45px_rgba(11,15,25,0.28)]">
        {/* Live HUD */}
        <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-center justify-between px-4 py-3">
          <div className="rounded-full bg-black/45 px-3 py-1 backdrop-blur-sm">
            <span className="font-display text-[22px] font-bold tabular-nums text-white">
              {score}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {turboLevel > 1 && (
              <span className="flex items-center gap-1 rounded-full bg-amber-500 px-2.5 py-1 text-[11px] font-bold text-[#0B0F19]">
                <Flame size={12} />
                TURBO x{turboLevel}
              </span>
            )}
            {combo >= 4 && (
              <span className="rounded-full bg-[#2563EB] px-2.5 py-1 text-[11px] font-bold text-white">
                {combo} racha
              </span>
            )}
            {best && (
              <span className="flex items-center gap-1 rounded-full bg-black/45 px-2.5 py-1 text-[11px] font-semibold text-white/80 backdrop-blur-sm">
                <Trophy size={11} className="text-amber-400" />
                {best.score}
              </span>
            )}
          </div>
        </div>

        <canvas
          ref={canvasRef}
          onPointerDown={onCanvasPointerDown}
          className="block h-[470px] w-full touch-none select-none cursor-pointer"
        />

        {/* Game Over overlay */}
        {phase === "over" && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#0B1120]/88 p-6 text-center backdrop-blur-sm">
            <div className="mb-2 flex flex-wrap items-center justify-center gap-1.5">
              {isNewRecord && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-3 py-1 text-[11px] font-extrabold text-[#0B0F19]">
                  <Sparkles size={12} />
                  ¡NUEVO RÉCORD!
                </span>
              )}
              {dailyBonus && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400 px-3 py-1 text-[11px] font-extrabold text-[#0B0F19]">
                  ⚡ RETO DIARIO +80 XP
                </span>
              )}
            </div>
            <p className="text-[12px] font-semibold uppercase tracking-wider text-sky-300">
              {overReason === "wrong" ? "Tocaste fuera de la ficha" : "¡Se escapó una nota!"}
            </p>
            <p className="mt-1 font-display text-[52px] font-bold leading-none tabular-nums text-white">
              {score}
            </p>
            <p className="mt-1 text-[12px] text-white/70">
              {song.title} · Mejor racha: {stateRef.current.bestCombo}
            </p>
            {nearMiss && (
              <p className="mt-2.5 max-w-[260px] rounded-xl bg-amber-400/15 px-3 py-1.5 text-[12px] font-semibold text-amber-300">
                {nearMiss}
              </p>
            )}

            <button
              type="button"
              onClick={() => resetBoard(song)}
              className="mt-5 flex h-12 items-center gap-2 rounded-full bg-white px-7 text-[14px] font-bold text-[#0B0F19] shadow-lg transition-transform active:scale-95"
            >
              <RotateCcw size={16} />
              Revancha inmediata
            </button>
          </div>
        )}
      </div>

      <p className="text-center text-[11px] text-[#5B6B82]">
        Toca las fichas azules antes de que bajen (en PC también sirven las teclas D · F · J · K).
      </p>
    </div>
  );
}
