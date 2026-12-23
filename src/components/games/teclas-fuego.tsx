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
const VISIBLE_ROWS = 4.5;
const HIT_ROW = VISIBLE_ROWS - 0.85; // Glowing strike zone near bottom keys

type Song = {
  id: string;
  title: string;
  genre: string;
  crownsRequired: number;
  baseSpeed: number; // tiles per second
  accent: string; // primary neon hex
  accentAlt: string; // overdrive neon hex
  notes: number[]; // melody MIDI
  chords: number[][]; // backing chord progression (every 4 notes)
};

const SONGS: Song[] = [
  {
    id: "pop-anthem",
    title: "Himno Pop",
    genre: "Pop · 4 Acordes",
    crownsRequired: 0,
    baseSpeed: 2.45,
    accent: "#38BDF8",
    accentAlt: "#F59E0B",
    notes: [
      67, 67, 69, 67, 64, 64, 62, 60,
      67, 67, 69, 67, 72, 71, 67, 64,
      69, 69, 72, 71, 69, 67, 64, 62,
      65, 67, 69, 67, 64, 62, 60, 60,
    ],
    chords: [
      [48, 55, 60], // C
      [43, 50, 55], // G
      [45, 52, 57], // Am
      [41, 48, 53], // F
    ],
  },
  {
    id: "lofi-night",
    title: "Lo-Fi Nocturno",
    genre: "Chill · Groove",
    crownsRequired: 0,
    baseSpeed: 2.3,
    accent: "#A78BFA",
    accentAlt: "#F472B6",
    notes: [
      64, 67, 71, 69, 67, 64, 62, 64,
      60, 64, 67, 69, 67, 64, 62, 60,
      62, 65, 69, 72, 71, 69, 67, 64,
      67, 69, 71, 74, 72, 71, 67, 64,
    ],
    chords: [
      [45, 52, 57, 60], // Am7
      [41, 48, 53, 57], // Fmaj7
      [48, 55, 60, 64], // Cmaj7
      [43, 50, 55, 59], // G6
    ],
  },
  {
    id: "oda-epic",
    title: "Oda Épica",
    genre: "Clásico · Estadio",
    crownsRequired: 0,
    baseSpeed: 2.5,
    accent: "#60A5FA",
    accentAlt: "#FBBF24",
    notes: [
      64, 64, 65, 67, 67, 65, 64, 62,
      60, 60, 62, 64, 64, 62, 62, 64,
      64, 64, 65, 67, 67, 65, 64, 62,
      60, 60, 62, 64, 62, 60, 60, 60,
    ],
    chords: [
      [48, 55, 60], // C
      [43, 50, 55], // G
      [45, 52, 57], // Am
      [43, 50, 55], // G
    ],
  },
  {
    id: "elisa-remix",
    title: "Para Elisa Remix",
    genre: "Neoclásico",
    crownsRequired: 1,
    baseSpeed: 2.8,
    accent: "#F43F5E",
    accentAlt: "#F59E0B",
    notes: [
      76, 75, 76, 75, 76, 71, 74, 72,
      69, 60, 64, 69, 71, 64, 68, 71,
      72, 64, 76, 75, 76, 75, 76, 71,
      74, 72, 69, 60, 64, 69, 71, 64,
    ],
    chords: [
      [45, 52, 57], // Am
      [40, 47, 52], // E
      [45, 52, 57], // Am
      [48, 55, 60], // C
    ],
  },
  {
    id: "canon-rock",
    title: "Canon Rock",
    genre: "Progresivo",
    crownsRequired: 2,
    baseSpeed: 2.75,
    accent: "#22D3EE",
    accentAlt: "#F97316",
    notes: [
      76, 74, 72, 71, 69, 67, 69, 71,
      72, 76, 79, 76, 74, 71, 74, 79,
      76, 72, 76, 72, 69, 72, 76, 72,
      65, 69, 72, 69, 67, 71, 74, 79,
    ],
    chords: [
      [48, 55, 60], // C
      [43, 50, 55], // G
      [45, 52, 57], // Am
      [41, 48, 53], // F
    ],
  },
  {
    id: "pirata",
    title: "Aventura Pirata",
    genre: "Cine · Acción",
    crownsRequired: 3,
    baseSpeed: 3.0,
    accent: "#FB923C",
    accentAlt: "#FACC15",
    notes: [
      62, 65, 67, 67, 67, 69, 70, 70,
      70, 72, 69, 69, 67, 65, 67, 62,
      62, 65, 67, 67, 67, 70, 72, 72,
      72, 74, 70, 70, 69, 67, 69, 62,
    ],
    chords: [
      [38, 45, 50], // Dm
      [46, 53, 58], // Bb
      [41, 48, 53], // F
      [45, 52, 57], // A
    ],
  },
  {
    id: "magico",
    title: "Tema Mágico",
    genre: "Fantasía · Pro",
    crownsRequired: 5,
    baseSpeed: 3.15,
    accent: "#C084FC",
    accentAlt: "#38BDF8",
    notes: [
      64, 69, 72, 71, 69, 76, 74, 71,
      69, 72, 71, 68, 71, 64, 64, 69,
      72, 71, 69, 76, 79, 78, 77, 73,
      77, 76, 75, 63, 72, 69, 64, 69,
    ],
    chords: [
      [45, 52, 57], // Am
      [40, 47, 52], // E
      [41, 48, 53], // F
      [40, 47, 52], // E
    ],
  },
];

type Tile = {
  id: number;
  lane: number;
  midi: number;
  noteIndex: number;
  y: number;
  hit: boolean;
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

type FloatingText = {
  text: string;
  x: number;
  y: number;
  life: number;
  color: string;
};

function vibrate(ms: number) {
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
    navigator.vibrate(ms);
  }
}

function laneForNote(midi: number, prevLane: number, prevMidi: number): number {
  if (midi === prevMidi) return (prevLane + 1) % LANES;
  if (midi > prevMidi) {
    const up = Math.min(LANES - 1, prevLane + (midi - prevMidi >= 4 ? 2 : 1));
    return up === prevLane ? (prevLane + 1) % LANES : up;
  }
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
  const [bandTier, setBandTier] = useState<1 | 2 | 3>(1);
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
    floats: [] as FloatingText[],
    laneGlow: [0, 0, 0, 0],
    eqBars: Array.from({ length: 16 }, () => 0.12),
    nextTileId: 1,
    noteCursor: 0,
    lastLane: 1,
    lastMidi: 67,
    speed: song.baseSpeed,
    score: 0,
    combo: 0,
    bestCombo: 0,
    hits: 0,
    perfects: 0,
    lastFrame: 0,
    shake: 0,
    wrongLane: -1,
    wrongTimer: 0,
    padActive: false,
    beatPulse: 0,
  });

  useEffect(() => {
    setBest(readBestRecord(activeStudent?.id, GAME_ID));
    setTotalCrowns(countTotalCrowns(activeStudent?.id));
  }, [activeStudent?.id]);

  useEffect(() => {
    return () => {
      audioRef.current.engine.stopPad(0.2);
    };
  }, []);

  const spawnTile = useCallback((yPos: number, currentSong: Song) => {
    const s = stateRef.current;
    const noteIndex = s.noteCursor;
    const midi = currentSong.notes[noteIndex % currentSong.notes.length];
    const lane =
      noteIndex === 0 ? 1 : laneForNote(midi, s.lastLane, s.lastMidi);
    s.lastLane = lane;
    s.lastMidi = midi;
    s.noteCursor += 1;
    s.tiles.push({
      id: s.nextTileId++,
      lane,
      midi,
      noteIndex,
      y: yPos,
      hit: false,
    });
  }, []);

  const resetBoard = useCallback(
    (selectedSong: Song) => {
      audioRef.current.engine.stopPad(0.2);
      const s = stateRef.current;
      s.phase = "ready";
      s.tiles = [];
      s.sparks = [];
      s.floats = [];
      s.laneGlow = [0, 0, 0, 0];
      s.eqBars = Array.from({ length: 16 }, () => 0.12);
      s.nextTileId = 1;
      s.noteCursor = 0;
      s.lastLane = 1;
      s.lastMidi = selectedSong.notes[0];
      s.speed = selectedSong.baseSpeed;
      s.score = 0;
      s.combo = 0;
      s.bestCombo = 0;
      s.hits = 0;
      s.perfects = 0;
      s.lastFrame = 0;
      s.shake = 0;
      s.wrongLane = -1;
      s.wrongTimer = 0;
      s.padActive = false;
      s.beatPulse = 0;

      for (let row = 0; row < 6; row += 1) {
        spawnTile(HIT_ROW - 0.5 - row, selectedSong);
      }

      setPhase("ready");
      setScore(0);
      setCombo(0);
      setBandTier(1);
      setIsNewRecord(false);
      setDailyBonus(false);
      setPrevBestSnap(readBestRecord(activeStudent?.id, GAME_ID)?.score ?? null);
    },
    [activeStudent?.id, spawnTile],
  );

  useEffect(() => {
    resetBoard(song);
  }, [song, resetBoard]);

  const endGame = useCallback(
    (reason: "miss" | "wrong") => {
      const s = stateRef.current;
      if (s.phase === "over") return;
      s.phase = "over";
      s.shake = 14;
      s.padActive = false;
      vibrate(50);
      audioRef.current.engine.stopPad(0.25);
      audioRef.current.playPercussion("kick");
      setOverReason(reason);
      setPhase("over");

      const finalScore = s.score;
      const accuracy = Math.min(100, Math.max(58, 66 + Math.round(s.hits * 0.7)));
      const prevBest = readBestRecord(activeStudent?.id, GAME_ID);
      setPrevBestSnap(prevBest?.score ?? null);
      const beatRecord =
        finalScore > 0 && (!prevBest || finalScore > prevBest.score);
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
        const daily = tryCompleteDailyChallenge(
          activeStudent?.id,
          GAME_ID,
          finalScore,
        );
        setDailyBonus(Boolean(daily));
        const baseXp = Math.max(12, Math.min(120, Math.round(s.hits * 1.7)));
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
      s.laneGlow[lane] = 1;

      let target: Tile | null = null;
      for (const tile of s.tiles) {
        if (!tile.hit && (!target || tile.y > target.y)) {
          target = tile;
        }
      }
      if (!target) return;

      if (target.lane !== lane) {
        if (s.phase === "ready") return;
        s.wrongLane = lane;
        s.wrongTimer = 0.4;
        endGame("wrong");
        return;
      }

      if (s.phase === "ready") {
        s.phase = "playing";
        s.lastFrame = performance.now();
        setPhase("playing");
      }

      target.hit = true;
      s.hits += 1;
      s.combo += 1;
      s.bestCombo = Math.max(s.bestCombo, s.combo);
      s.beatPulse = 1;

      // Hit timing accuracy relative to glowing strike line
      const distFromStrike = Math.abs(target.y + 0.5 - HIT_ROW);
      const isPerfect = distFromStrike < 0.45;
      if (isPerfect) s.perfects += 1;

      // Live backing band synced to player's melody!
      const chordIdx = Math.floor(target.noteIndex / 4) % song.chords.length;
      const chord = song.chords[chordIdx];
      const beatInBar = target.noteIndex % 4;

      // 1. Lead melody note (Salamander Grand Piano)
      audioRef.current.playNote(target.midi, 0.72, isPerfect ? 0.92 : 0.82);

      // 2. Warm bass & backing chord on beat 1 (and beat 3 at higher energy)
      if (beatInBar === 0) {
        audioRef.current.playNote(chord[0], 1.15, 0.62);
        if (s.combo >= 6 && chord[1]) {
          audioRef.current.playNote(chord[1], 0.9, 0.42);
        }
      } else if (beatInBar === 2 && s.combo >= 10 && chord[2]) {
        audioRef.current.playNote(chord[2], 0.7, 0.36);
      }

      // 3. Dynamic Drum Groove unlocks as combo climbs
      if (beatInBar === 0) {
        audioRef.current.playPercussion("kick", { accent: true });
      } else if (beatInBar === 2 && s.combo >= 8) {
        audioRef.current.playPercussion("snare");
      } else if (s.combo >= 14) {
        audioRef.current.playPercussion("hat");
      }

      // 4. Overdrive harmonic string pad at 20+ streak
      const nextTier: 1 | 2 | 3 =
        s.combo >= 20 ? 3 : s.combo >= 8 ? 2 : 1;
      setBandTier(nextTier);
      if (nextTier === 3 && (!s.padActive || beatInBar === 0)) {
        s.padActive = true;
        audioRef.current.engine.startPad(chord, { volume: 0.045, fade: 0.5 });
      }

      // Smooth speed ramp every full phrase
      const loops = Math.floor(s.hits / song.notes.length);
      s.speed = Math.min(song.baseSpeed + 1.85, song.baseSpeed + loops * 0.28 + s.hits * 0.008);

      const mult = nextTier === 3 ? 3 : nextTier === 2 ? 2 : 1;
      const pts = (isPerfect ? 18 : 12) * mult;
      s.score += pts;

      // Kick equalizer bars
      for (let i = 0; i < s.eqBars.length; i += 1) {
        const energy = nextTier === 3 ? 0.95 : nextTier === 2 ? 0.72 : 0.48;
        s.eqBars[i] = Math.max(s.eqBars[i], 0.25 + Math.random() * energy);
      }

      setScore(s.score);
      setCombo(s.combo);
      vibrate(isPerfect ? 12 : 7);

      // Burst sparks + floating judgment
      const canvas = canvasRef.current;
      if (canvas) {
        const w = canvas.clientWidth;
        const h = canvas.clientHeight;
        const laneW = w / LANES;
        const cx = lane * laneW + laneW / 2;
        const cy = Math.min(h - 76, (target.y + 0.5) * (h / VISIBLE_ROWS));
        const sparkColor = nextTier === 3 ? song.accentAlt : song.accent;

        for (let i = 0; i < (isPerfect ? 16 : 9); i += 1) {
          const angle = (Math.PI * 2 * i) / (isPerfect ? 16 : 9) + Math.random() * 0.3;
          const spd = 90 + Math.random() * 190;
          s.sparks.push({
            x: cx,
            y: cy,
            vx: Math.cos(angle) * spd,
            vy: Math.sin(angle) * spd - 65,
            life: 1,
            color: i % 3 === 0 ? "#FFFFFF" : sparkColor,
            size: 2.2 + Math.random() * 3.2,
          });
        }

        s.floats.push({
          text: isPerfect ? `PERFECTO +${pts}` : `GENIAL +${pts}`,
          x: cx,
          y: cy - 18,
          life: 1,
          color: isPerfect ? "#FDE047" : "#7DD3FC",
        });
      }
    },
    [endGame, song],
  );

  // Desktop keyboard support: D, F, J, K
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const map: Record<string, number> = { d: 0, f: 1, j: 2, k: 3 };
      const lane = map[e.key.toLowerCase()];
      if (lane !== undefined) handleLaneTap(lane);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [handleLaneTap]);

  // 60fps pro stage loop
  useEffect(() => {
    const loop = (now: number) => {
      const s = stateRef.current;
      const dt = s.lastFrame ? Math.min(0.05, (now - s.lastFrame) / 1000) : 0.016;
      s.lastFrame = now;

      if (s.phase === "playing") {
        for (const tile of s.tiles) {
          tile.y += s.speed * dt;
        }
        for (const tile of s.tiles) {
          if (!tile.hit && tile.y >= VISIBLE_ROWS - 0.1) {
            endGame("miss");
            break;
          }
        }
        s.tiles = s.tiles.filter((t) => t.y < VISIBLE_ROWS + 1);
        let topY = VISIBLE_ROWS;
        for (const t of s.tiles) topY = Math.min(topY, t.y);
        while (topY > -1.2) {
          topY -= 1;
          spawnTile(topY, song);
        }
      }

      if (s.shake > 0) s.shake = Math.max(0, s.shake - dt * 42);
      if (s.wrongTimer > 0) s.wrongTimer = Math.max(0, s.wrongTimer - dt);
      if (s.beatPulse > 0) s.beatPulse = Math.max(0, s.beatPulse - dt * 4.2);
      for (let i = 0; i < LANES; i += 1) {
        s.laneGlow[i] = Math.max(0, s.laneGlow[i] - dt * 5.2);
      }
      for (let i = 0; i < s.eqBars.length; i += 1) {
        s.eqBars[i] = Math.max(0.08, s.eqBars[i] - dt * 1.9);
      }

      const canvas = canvasRef.current;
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
          if (s.shake > 0) {
            ctx.translate(
              (Math.random() - 0.5) * s.shake,
              (Math.random() - 0.5) * s.shake,
            );
          }

          const isOverdrive = s.combo >= 20;
          const isGroove = s.combo >= 8;
          const primary = isOverdrive ? song.accentAlt : song.accent;

          // Deep stage background with beat pulse
          const bg = ctx.createLinearGradient(0, 0, 0, h);
          bg.addColorStop(0, isOverdrive ? "#1A0F2E" : "#070C18");
          bg.addColorStop(0.65, isOverdrive ? "#241432" : "#0C152B");
          bg.addColorStop(1, "#050912");
          ctx.fillStyle = bg;
          ctx.fillRect(0, 0, w, h);

          // Ambient radial stage glow
          const glowR = w * (0.55 + s.beatPulse * 0.14);
          const rad = ctx.createRadialGradient(w / 2, h * 0.78, 10, w / 2, h * 0.78, glowR);
          rad.addColorStop(0, isOverdrive ? "rgba(251,191,36,0.22)" : isGroove ? "rgba(56,189,248,0.18)" : "rgba(56,189,248,0.09)");
          rad.addColorStop(1, "rgba(0,0,0,0)");
          ctx.fillStyle = rad;
          ctx.fillRect(0, 0, w, h);

          // 16-bar live background equalizer
          const eqW = w / s.eqBars.length;
          for (let i = 0; i < s.eqBars.length; i += 1) {
            const barH = s.eqBars[i] * h * 0.34;
            ctx.fillStyle = isOverdrive
              ? "rgba(251,191,36,0.14)"
              : "rgba(56,189,248,0.11)";
            ctx.fillRect(i * eqW + 3, h - 72 - barH, eqW - 6, barH);
          }

          const laneW = w / LANES;
          const rowH = h / VISIBLE_ROWS;
          const strikeY = HIT_ROW * rowH;

          // Lane light beams on tap
          for (let i = 0; i < LANES; i += 1) {
            if (s.laneGlow[i] > 0.01) {
              const beam = ctx.createLinearGradient(0, strikeY, 0, 0);
              beam.addColorStop(0, isOverdrive ? `rgba(251,191,36,${s.laneGlow[i] * 0.35})` : `rgba(56,189,248,${s.laneGlow[i] * 0.34})`);
              beam.addColorStop(1, "rgba(0,0,0,0)");
              ctx.fillStyle = beam;
              ctx.fillRect(i * laneW, 0, laneW, strikeY);
            }
          }

          // Lane dividers
          ctx.strokeStyle = "rgba(255,255,255,0.08)";
          ctx.lineWidth = 1;
          for (let i = 1; i < LANES; i += 1) {
            ctx.beginPath();
            ctx.moveTo(i * laneW, 0);
            ctx.lineTo(i * laneW, h);
            ctx.stroke();
          }

          // Wrong lane flash
          if (s.wrongTimer > 0 && s.wrongLane >= 0) {
            ctx.fillStyle = `rgba(244,63,94,${s.wrongTimer * 0.9})`;
            ctx.fillRect(s.wrongLane * laneW, 0, laneW, h);
          }

          // Glowing horizontal strike line
          ctx.strokeStyle = primary;
          ctx.lineWidth = 2.5 + s.beatPulse * 2;
          ctx.globalAlpha = 0.72;
          ctx.beginPath();
          ctx.moveTo(0, strikeY);
          ctx.lineTo(w, strikeY);
          ctx.stroke();
          ctx.globalAlpha = 1;

          // Falling neon tiles
          for (const tile of s.tiles) {
            if (tile.hit) continue;
            const pad = 7;
            const x = tile.lane * laneW + pad;
            const y = tile.y * rowH + 4;
            const tw = laneW - pad * 2;
            const th = rowH - 10;

            const grad = ctx.createLinearGradient(x, y, x, y + th);
            if (isOverdrive) {
              grad.addColorStop(0, "#FEF08A");
              grad.addColorStop(0.35, song.accentAlt);
              grad.addColorStop(1, "#EA580C");
            } else {
              grad.addColorStop(0, "#E0F2FE");
              grad.addColorStop(0.28, primary);
              grad.addColorStop(1, "#1D4ED8");
            }
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.roundRect(x, y, tw, th, 14);
            ctx.fill();

            // Specular highlight
            ctx.fillStyle = "rgba(255,255,255,0.3)";
            ctx.beginPath();
            ctx.roundRect(x + 5, y + 4, tw - 10, th * 0.2, 8);
            ctx.fill();

            if (s.phase === "ready" && tile.id === 1) {
              ctx.fillStyle = "#050912";
              ctx.font = "800 13px system-ui, sans-serif";
              ctx.textAlign = "center";
              ctx.fillText("TOCA AQUÍ", x + tw / 2, y + th / 2 + 5);
            }
          }

          // Bottom tactile piano-key dock
          const keyLabels = ["D", "F", "J", "K"];
          for (let i = 0; i < LANES; i += 1) {
            const kx = i * laneW + 4;
            const kw = laneW - 8;
            const kh = h - strikeY - 6;
            const pressed = s.laneGlow[i];
            ctx.fillStyle =
              pressed > 0.08
                ? primary
                : "rgba(255,255,255,0.07)";
            ctx.beginPath();
            ctx.roundRect(kx, strikeY + 4 + pressed * 4, kw, kh - pressed * 4, 12);
            ctx.fill();

            ctx.fillStyle =
              pressed > 0.08 ? "#050912" : "rgba(255,255,255,0.35)";
            ctx.font = "700 11px system-ui, sans-serif";
            ctx.textAlign = "center";
            ctx.fillText(keyLabels[i], kx + kw / 2, strikeY + kh * 0.6);
          }

          // Sparks
          for (let i = s.sparks.length - 1; i >= 0; i -= 1) {
            const p = s.sparks[i];
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.vy += 400 * dt;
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

          // Floating judgments
          for (let i = s.floats.length - 1; i >= 0; i -= 1) {
            const f = s.floats[i];
            f.y -= 55 * dt;
            f.life -= dt * 2.1;
            if (f.life <= 0) {
              s.floats.splice(i, 1);
              continue;
            }
            ctx.globalAlpha = f.life;
            ctx.fillStyle = f.color;
            ctx.font = "800 12px system-ui, sans-serif";
            ctx.textAlign = "center";
            ctx.fillText(f.text, f.x, f.y);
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
    const lane = Math.min(
      LANES - 1,
      Math.max(0, Math.floor((x / rect.width) * LANES)),
    );
    handleLaneTap(lane);
  };

  const nearMiss = !isNewRecord
    ? nearMissMessage(GAME_ID, score, prevBestSnap)
    : null;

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
                    `Consigue ${item.crownsRequired} ${item.crownsRequired === 1 ? "corona" : "coronas"} para desbloquear "${item.title}" (llevas ${totalCrowns}).`,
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

      {/* Full-Bleed Immersive Pro Stage */}
      <div className="relative overflow-hidden rounded-[28px] border border-[#1E293B] bg-[#070C18] shadow-[0_22px_54px_rgba(7,12,24,0.42)]">
        {/* Glass top HUD */}
        <div className="pointer-events-none absolute inset-x-0 top-0 z-10 space-y-2 bg-gradient-to-b from-black/75 via-black/35 to-transparent px-4 pb-6 pt-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="font-display text-[26px] font-bold leading-none tabular-nums text-white">
                {score}
              </p>
              <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-wider text-white/60">
                {song.title} · {song.genre}
              </p>
            </div>

            <div className="flex items-center gap-1.5">
              {bandTier === 3 ? (
                <span className="flex items-center gap-1 rounded-full bg-amber-400 px-2.5 py-1 text-[10px] font-extrabold text-[#0B0F19] shadow-md">
                  <Flame size={11} />
                  OVERDRIVE x3
                </span>
              ) : bandTier === 2 ? (
                <span className="rounded-full bg-sky-400 px-2.5 py-1 text-[10px] font-extrabold text-[#0B0F19]">
                  BANDA x2
                </span>
              ) : null}
              {combo >= 4 && (
                <span className="rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-bold text-white backdrop-blur-sm">
                  {combo} racha
                </span>
              )}
              {best && (
                <span className="flex items-center gap-1 rounded-full bg-black/50 px-2.5 py-1 text-[11px] font-semibold text-white/85 backdrop-blur-sm">
                  <Trophy size={11} className="text-amber-400" />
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
            dark
          />
        </div>

        <canvas
          ref={canvasRef}
          onPointerDown={onCanvasPointerDown}
          className="block h-[530px] w-full touch-none select-none cursor-pointer"
        />

        {/* Game Over overlay */}
        {phase === "over" && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#070C18]/90 p-6 text-center backdrop-blur-md">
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
              {overReason === "wrong"
                ? "Tocaste fuera de la nota"
                : "¡Se escapó una nota!"}
            </p>
            <p className="mt-1 font-display text-[54px] font-bold leading-none tabular-nums text-white">
              {score}
            </p>
            <p className="mt-1 text-[12px] text-white/70">
              {song.title} · Mejor racha: {stateRef.current.bestCombo} ·{" "}
              {stateRef.current.perfects} perfectos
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
    </div>
  );
}
