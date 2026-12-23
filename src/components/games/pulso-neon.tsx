"use client";

import { Flame, Heart, Lock, Music, Play, RotateCcw, Sparkles, Trophy } from "lucide-react";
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
import {
  readStoredRhythmCalibration,
  rhythmCompensation,
} from "@/lib/use-rhythm-calibration";
import { cn } from "@/lib/utils";

const GAME_ID = "pulso-neon";
const TRAVEL_TIME = 1.6;
const EARLY_WIN = 0.16;
const LATE_WIN = 0.22;
const PERFECT_WIN = 0.068;

type GrooveTrack = {
  id: string;
  title: string;
  genre: string;
  startBpm: number;
  maxBpm: number;
  crownsRequired: number;
  accent: string;
  accentAlt: string;
  chords: number[][]; // 4-bar chord loop
  bass: number[]; // bass root per bar
  /** Beat offsets inside a 4-beat bar for backing drums (snare). */
  snareOffsets: number[];
  /** Target hit offsets in a bar (standard vs groove bars). */
  hitPatternBasic: number[];
  hitPatternHot: number[];
};

const TRACKS: GrooveTrack[] = [
  {
    id: "urbano",
    title: "Pulso Urbano",
    genre: "Dembow · 96 BPM",
    startBpm: 96,
    maxBpm: 124,
    crownsRequired: 0,
    accent: "#38BDF8",
    accentAlt: "#F59E0B",
    chords: [
      [57, 60, 64], // Am
      [53, 57, 60], // F
      [60, 64, 67], // C
      [55, 59, 62], // G
    ],
    bass: [45, 41, 48, 43],
    snareOffsets: [0.75, 1.5, 2.75, 3.5],
    hitPatternBasic: [0, 1, 2, 3],
    hitPatternHot: [0, 1, 2, 2.75, 3],
  },
  {
    id: "funk",
    title: "Funk de Noche",
    genre: "Pop Funk · 108 BPM",
    startBpm: 108,
    maxBpm: 136,
    crownsRequired: 0,
    accent: "#A78BFA",
    accentAlt: "#EC4899",
    chords: [
      [52, 55, 59, 62], // Em7
      [57, 60, 64, 67], // Am7
      [50, 54, 57, 60], // D7
      [55, 59, 62, 66], // Gmaj7
    ],
    bass: [40, 45, 38, 43],
    snareOffsets: [1, 3],
    hitPatternBasic: [0, 1, 2, 3],
    hitPatternHot: [0, 1.5, 2, 3, 3.5],
  },
  {
    id: "synthwave",
    title: "Neón 80s",
    genre: "Synthwave · 116 BPM",
    startBpm: 116,
    maxBpm: 144,
    crownsRequired: 1,
    accent: "#22D3EE",
    accentAlt: "#F43F5E",
    chords: [
      [53, 57, 60], // F
      [55, 59, 62], // G
      [57, 60, 64], // Am
      [57, 60, 64], // Am
    ],
    bass: [41, 43, 45, 45],
    snareOffsets: [1, 3],
    hitPatternBasic: [0, 1, 2, 3],
    hitPatternHot: [0, 1, 2, 2.5, 3.5],
  },
  {
    id: "estadio",
    title: "Estadio Épico",
    genre: "Rock · 124 BPM",
    startBpm: 124,
    maxBpm: 152,
    crownsRequired: 2,
    accent: "#FB923C",
    accentAlt: "#FACC15",
    chords: [
      [50, 53, 57], // Dm
      [58, 62, 65], // Bb
      [53, 57, 60], // F
      [55, 60, 64], // C
    ],
    bass: [38, 46, 41, 48],
    snareOffsets: [1, 3],
    hitPatternBasic: [0, 1, 2, 3],
    hitPatternHot: [0, 0.5, 1, 2, 2.5, 3],
  },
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

type Shockwave = {
  r: number;
  life: number;
  color: string;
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

  const [trackIdx, setTrackIdx] = useState(0);
  const track = TRACKS[trackIdx];

  const [phase, setPhase] = useState<"idle" | "playing" | "over">("idle");
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [lives, setLives] = useState(3);
  const [bpm, setBpm] = useState(track.startBpm);
  const [judge, setJudge] = useState<{
    id: number;
    text: string;
    tone: "perfect" | "good" | "miss";
  } | null>(null);
  const [best, setBest] = useState<GameRecord | null>(null);
  const [prevBestSnap, setPrevBestSnap] = useState<number | null>(null);
  const [isNewRecord, setIsNewRecord] = useState(false);
  const [dailyBonus, setDailyBonus] = useState(false);
  const [totalCrowns, setTotalCrowns] = useState(0);
  const [lockHint, setLockHint] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const trackRef = useRef(track);
  trackRef.current = track;

  const stateRef = useRef({
    running: false,
    bpm: track.startBpm,
    barIndex: 0,
    nextBarTime: 0,
    orbs: [] as PulseOrb[],
    sparks: [] as Spark[],
    waves: [] as Shockwave[],
    eqBars: Array.from({ length: 20 }, () => 0.14),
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
    padActive: false,
  });

  useEffect(() => {
    setBest(readBestRecord(activeStudent?.id, GAME_ID));
    setTotalCrowns(countTotalCrowns(activeStudent?.id));
  }, [activeStudent?.id]);

  useEffect(() => {
    setBpm(track.startBpm);
  }, [track.startBpm]);

  useEffect(() => {
    return () => {
      audioRef.current.engine.stopPad(0.2);
    };
  }, []);

  const showJudge = useCallback(
    (text: string, tone: "perfect" | "good" | "miss") => {
      setJudge({ id: Date.now() + Math.random(), text, tone });
    },
    [],
  );

  const endGame = useCallback(() => {
    const s = stateRef.current;
    if (!s.running) return;
    s.running = false;
    s.padActive = false;
    audioRef.current.engine.stopPad(0.25);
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
      setTotalCrowns(countTotalCrowns(activeStudent?.id));
      const daily = tryCompleteDailyChallenge(
        activeStudent?.id,
        GAME_ID,
        s.score,
      );
      setDailyBonus(Boolean(daily));
      const baseXp = Math.max(15, Math.min(120, Math.round(s.hits * 2.2)));
      void recordGameResult({
        skill: "rhythm",
        accuracy,
        xp: baseXp + (daily ? daily.xpBonus : 0),
        detail: daily
          ? `Pulso Neón · ${trackRef.current.title} (+Reto Diario)`
          : `Pulso Neón · ${trackRef.current.title}`,
      });
    }
  }, [activeStudent?.id, recordGameResult]);

  const scheduleBar = useCallback(() => {
    const s = stateRef.current;
    const t = trackRef.current;
    const barStart = s.nextBarTime;
    const spb = 60 / s.bpm;

    // Layer 1 (always): Kick on 1 & 3 + genre snare pattern
    audioRef.current.playPercussion("kick", { when: barStart, accent: true });
    audioRef.current.playPercussion("kick", { when: barStart + 2 * spb });
    for (const off of t.snareOffsets) {
      audioRef.current.playPercussion("snare", {
        when: barStart + off * spb,
      });
    }

    // Hi-hats intensify once Bass or Overdrive is unlocked
    const hatStep = s.combo >= 18 ? 0.5 : 1;
    for (let h = 0; h < 4; h += hatStep) {
      audioRef.current.playPercussion("hat", {
        when: barStart + h * spb,
        accent: h % 1 === 0,
      });
    }

    // Layer 2 (Combo >= 5): Deep Bassline kicks in
    const bassMidi = t.bass[s.barIndex % t.bass.length];
    if (s.combo >= 5) {
      audioRef.current.engine.noteOn(bassMidi, 0.72, { when: barStart });
      audioRef.current.engine.noteOn(bassMidi, 0.58, {
        when: barStart + 2 * spb,
      });
    }

    // Layer 3 (Combo >= 12): Full Piano Chords kick in
    const chord = t.chords[s.barIndex % t.chords.length];
    if (s.combo >= 12) {
      chord.forEach((midi) => {
        audioRef.current.engine.noteOn(midi, 0.42, { when: barStart });
        audioRef.current.engine.noteOn(midi, 0.32, {
          when: barStart + 2.5 * spb,
        });
      });
    }

    // Layer 4 (Combo >= 20): Overdrive lush pad
    if (s.combo >= 20) {
      s.padActive = true;
      audioRef.current.engine.startPad(chord, { volume: 0.045, fade: 0.45 });
    } else if (s.padActive) {
      s.padActive = false;
      audioRef.current.engine.stopPad(0.3);
    }

    // Schedule target orbs
    const pattern =
      s.barIndex >= 2 && s.barIndex % 2 === 1
        ? t.hitPatternHot
        : t.hitPatternBasic;

    for (const beatOffset of pattern) {
      s.orbs.push({
        id: s.nextId++,
        hitTime: barStart + beatOffset * spb,
        kind: Number.isInteger(beatOffset) ? "beat" : "offbeat",
        judged: false,
      });
    }

    s.barIndex += 1;
    s.nextBarTime = barStart + 4 * spb;

    if (s.barIndex % 4 === 0 && s.bpm < t.maxBpm) {
      s.bpm = Math.min(t.maxBpm, s.bpm + 5);
      setBpm(s.bpm);
    }
  }, []);

  const startGame = () => {
    audioRef.current.unlock();
    audioRef.current.engine.stopPad(0.15);
    const t = trackRef.current;
    const comp = rhythmCompensation(
      readStoredRhythmCalibration(),
      audioRef.current.getLatency(),
    );
    const now = audioRef.current.now();
    const s = stateRef.current;
    s.running = true;
    s.bpm = t.startBpm;
    s.barIndex = 0;
    s.nextBarTime = now + TRAVEL_TIME + 0.12;
    s.orbs = [];
    s.sparks = [];
    s.waves = [];
    s.eqBars = Array.from({ length: 20 }, () => 0.14);
    s.score = 0;
    s.combo = 0;
    s.bestCombo = 0;
    s.hits = 0;
    s.misses = 0;
    s.lives = 3;
    s.ringPulse = 0;
    s.shake = 0;
    s.padActive = false;
    s.compSeconds = comp.seconds;
    s.lastFrame = performance.now();

    scheduleBar();
    scheduleBar();

    setPhase("playing");
    setScore(0);
    setCombo(0);
    setLives(3);
    setBpm(t.startBpm);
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
    const ringX = canvas ? canvas.clientWidth * 0.24 : 84;
    const ringY = canvas ? canvas.clientHeight * 0.54 : 180;

    if (!bestOrb) {
      s.combo = 0;
      setCombo(0);
      if (s.padActive) {
        s.padActive = false;
        audioRef.current.engine.stopPad(0.25);
      }
      showJudge("¡Espera el aro!", "miss");
      return;
    }

    bestOrb.judged = true;
    const isPerfect = bestDist <= PERFECT_WIN;
    s.hits += 1;
    s.combo += 1;
    s.bestCombo = Math.max(s.bestCombo, s.combo);

    const layerMult = s.combo >= 20 ? 3 : s.combo >= 12 ? 2 : 1;
    const pts = (isPerfect ? 25 : 15) * layerMult;
    s.score += pts;

    setScore(s.score);
    setCombo(s.combo);

    // Celebratory layer unlock announcements
    if (s.combo === 5) showJudge("🎸 ¡BAJO ACTIVO!", "perfect");
    else if (s.combo === 12) showJudge("🎹 ¡ACORDES ACTIVOS!", "perfect");
    else if (s.combo === 20) showJudge("🔥 ¡OVERDRIVE x3!", "perfect");
    else showJudge(isPerfect ? `PERFECTO +${pts}` : `BIEN +${pts}`, isPerfect ? "perfect" : "good");

    vibrate(isPerfect ? 14 : 8);

    const t = trackRef.current;
    const color = s.combo >= 20 ? t.accentAlt : isPerfect ? "#FDE047" : t.accent;
    s.waves.push({ r: 26, life: 1, color });

    for (let i = 0; i < s.eqBars.length; i += 1) {
      s.eqBars[i] = Math.max(
        s.eqBars[i],
        0.25 + Math.random() * (s.combo >= 20 ? 0.95 : 0.68),
      );
    }

    for (let i = 0; i < (isPerfect ? 16 : 9); i += 1) {
      const a = (Math.PI * 2 * i) / (isPerfect ? 16 : 9) + Math.random() * 0.25;
      const spd = 85 + Math.random() * 175;
      s.sparks.push({
        x: ringX,
        y: ringY,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life: 1,
        color: i % 3 === 0 ? "#FFFFFF" : color,
        size: 2.4 + Math.random() * 3,
      });
    }
  }, [showJudge]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.code === "Space" || e.key === "Enter") {
        if (stateRef.current.running) {
          e.preventDefault();
          handleTap();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [handleTap]);

  // 60fps pro stage renderer
  useEffect(() => {
    const render = (nowMs: number) => {
      const s = stateRef.current;
      const t = trackRef.current;
      const dt = s.lastFrame ? Math.min(0.05, (nowMs - s.lastFrame) / 1000) : 0.016;
      s.lastFrame = nowMs;

      const audioNow = audioRef.current.now() - s.compSeconds;

      if (s.running) {
        while (s.nextBarTime - audioNow < TRAVEL_TIME + 1.5) {
          scheduleBar();
        }

        for (const orb of s.orbs) {
          if (!orb.judged && !orb.missed && audioNow - orb.hitTime > LATE_WIN) {
            orb.missed = true;
            s.misses += 1;
            s.combo = 0;
            s.lives -= 1;
            s.shake = 12;
            if (s.padActive) {
              s.padActive = false;
              audioRef.current.engine.stopPad(0.25);
            }
            setCombo(0);
            setLives(s.lives);
            showJudge("¡SE ESCAPÓ!", "miss");
            vibrate(40);
            if (s.lives <= 0) {
              endGame();
              break;
            }
          }
        }
        s.orbs = s.orbs.filter((o) => audioNow - o.hitTime < 0.7);
      }

      if (s.ringPulse > 0) s.ringPulse = Math.max(0, s.ringPulse - dt * 5);
      if (s.shake > 0) s.shake = Math.max(0, s.shake - dt * 38);
      for (let i = 0; i < s.eqBars.length; i += 1) {
        s.eqBars[i] = Math.max(0.08, s.eqBars[i] - dt * 1.8);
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
          const ringX = w * 0.24;
          const cy = h * 0.54;

          // Deep neon stage background
          const bg = ctx.createLinearGradient(0, 0, w, h);
          bg.addColorStop(0, isOverdrive ? "#1E0B2E" : "#070B18");
          bg.addColorStop(0.55, isOverdrive ? "#2C1139" : "#0E172E");
          bg.addColorStop(1, "#060912");
          ctx.fillStyle = bg;
          ctx.fillRect(0, 0, w, h);

          // Ambient radial glow around target core
          const rad = ctx.createRadialGradient(ringX, cy, 8, ringX, cy, w * 0.55);
          rad.addColorStop(
            0,
            isOverdrive ? "rgba(251,191,36,0.24)" : "rgba(56,189,248,0.18)",
          );
          rad.addColorStop(1, "rgba(0,0,0,0)");
          ctx.fillStyle = rad;
          ctx.fillRect(0, 0, w, h);

          // 20-bar animated equalizer across the bottom
          const eqW = w / s.eqBars.length;
          for (let i = 0; i < s.eqBars.length; i += 1) {
            const barH = s.eqBars[i] * h * 0.3;
            ctx.fillStyle = isOverdrive
              ? "rgba(251,191,36,0.18)"
              : "rgba(56,189,248,0.14)";
            ctx.fillRect(i * eqW + 3, h - barH, eqW - 6, barH);
          }

          // Glowing runway laser rail
          const rail = ctx.createLinearGradient(ringX, cy, w, cy);
          rail.addColorStop(0, isOverdrive ? t.accentAlt : t.accent);
          rail.addColorStop(1, "rgba(255,255,255,0.06)");
          ctx.strokeStyle = rail;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(ringX, cy);
          ctx.lineTo(w, cy);
          ctx.stroke();

          // Shockwaves expanding from target core
          for (let i = s.waves.length - 1; i >= 0; i -= 1) {
            const wv = s.waves[i];
            wv.r += dt * 210;
            wv.life -= dt * 2.4;
            if (wv.life <= 0) {
              s.waves.splice(i, 1);
              continue;
            }
            ctx.globalAlpha = wv.life * 0.7;
            ctx.strokeStyle = wv.color;
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(ringX, cy, wv.r, 0, Math.PI * 2);
            ctx.stroke();
          }
          ctx.globalAlpha = 1;

          // Target core ring
          const r = 28 + s.ringPulse * 9;
          ctx.strokeStyle = isOverdrive ? t.accentAlt : t.accent;
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(ringX, cy, r, 0, Math.PI * 2);
          ctx.stroke();

          ctx.fillStyle = isOverdrive
            ? `rgba(251,191,36,${0.16 + s.ringPulse * 0.35})`
            : `rgba(56,189,248,${0.16 + s.ringPulse * 0.35})`;
          ctx.beginPath();
          ctx.arc(ringX, cy, r - 3, 0, Math.PI * 2);
          ctx.fill();

          // Incoming neon orbs with motion trails
          if (s.running) {
            for (const orb of s.orbs) {
              if (orb.judged) continue;
              const timeLeft = orb.hitTime - audioNow;
              const progress = 1 - timeLeft / TRAVEL_TIME;
              if (progress < -0.1 || progress > 1.25) continue;
              const x = w - progress * (w - ringX);
              const orbR = orb.kind === "offbeat" ? 14 : 19;
              const orbColor = orb.missed
                ? "#F43F5E"
                : orb.kind === "offbeat"
                  ? "#FACC15"
                  : isOverdrive
                    ? t.accentAlt
                    : t.accent;

              // Motion trail behind orb
              const trail = ctx.createLinearGradient(x, cy, x + 56, cy);
              trail.addColorStop(0, orbColor);
              trail.addColorStop(1, "rgba(0,0,0,0)");
              ctx.globalAlpha = 0.45;
              ctx.fillStyle = trail;
              ctx.fillRect(x, cy - orbR * 0.45, 56, orbR * 0.9);
              ctx.globalAlpha = 1;

              ctx.fillStyle = orbColor;
              ctx.beginPath();
              ctx.arc(x, cy, orbR, 0, Math.PI * 2);
              ctx.fill();

              ctx.fillStyle = "#FFFFFF";
              ctx.beginPath();
              ctx.arc(x - 4, cy - 4, orbR * 0.32, 0, Math.PI * 2);
              ctx.fill();
            }
          }

          // Tap-anywhere subtle prompt at bottom while playing
          if (s.running) {
            ctx.fillStyle = "rgba(255,255,255,0.4)";
            ctx.font = "700 11px system-ui, sans-serif";
            ctx.textAlign = "center";
            ctx.fillText(
              "TOCA EN CUALQUIER PARTE AL CRUZAR EL ARO",
              w / 2,
              h - 18,
            );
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

  const nearMiss = !isNewRecord
    ? nearMissMessage(GAME_ID, score, prevBestSnap)
    : null;

  const layers = [
    { label: "🥁 Drums", on: phase === "playing" },
    { label: "🎸 Bass", on: combo >= 5 },
    { label: "🎹 Chords", on: combo >= 12 },
    { label: "🔥 Overdrive", on: combo >= 20 },
  ];

  return (
    <div className="space-y-3">
      {/* Genre Track Selector */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
        {TRACKS.map((item, idx) => {
          const locked = totalCrowns < item.crownsRequired;
          return (
            <button
              key={item.id}
              type="button"
              disabled={phase === "playing"}
              onClick={() => {
                if (locked) {
                  setLockHint(
                    `Consigue ${item.crownsRequired} ${item.crownsRequired === 1 ? "corona" : "coronas"} para desbloquear "${item.title}" (llevas ${totalCrowns}).`,
                  );
                  return;
                }
                setLockHint(null);
                setTrackIdx(idx);
              }}
              className={cn(
                "flex-none rounded-full border px-3 py-1.5 text-[12px] font-semibold transition-colors disabled:opacity-50",
                locked
                  ? "border-[#E2E8F0] bg-[#F5F7FC] text-[#94A3B8]"
                  : trackIdx === idx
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

      {/* Full-Screen Tap-Anywhere Immersive Pro Stage */}
      <div className="relative overflow-hidden rounded-[28px] border border-[#1E293B] bg-[#070B18] shadow-[0_22px_54px_rgba(7,11,24,0.42)]">
        {/* Top Glass HUD */}
        <div className="pointer-events-none absolute inset-x-0 top-0 z-10 space-y-2.5 bg-gradient-to-b from-black/75 via-black/35 to-transparent px-4 pb-6 pt-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="font-display text-[26px] font-bold leading-none tabular-nums text-white">
                {score}
              </span>
              <div className="flex items-center gap-0.5">
                {[0, 1, 2].map((i) => (
                  <Heart
                    key={i}
                    size={15}
                    className={cn(
                      i < lives ? "fill-rose-500 text-rose-500" : "text-white/20",
                    )}
                  />
                ))}
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-bold text-white backdrop-blur-sm">
                {bpm} BPM
              </span>
              {combo >= 4 && (
                <span className="flex items-center gap-1 rounded-full bg-amber-400 px-2.5 py-0.5 text-[11px] font-extrabold text-[#0B0F19]">
                  <Flame size={11} />
                  x{combo}
                </span>
              )}
              {best && (
                <span className="flex items-center gap-1 rounded-full bg-black/50 px-2.5 py-0.5 text-[11px] font-semibold text-white/85">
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

          {/* Dynamic Band Layer Pills */}
          <div className="flex flex-wrap items-center justify-between gap-1.5 pt-0.5">
            <div className="flex flex-wrap items-center gap-1">
              {layers.map((layer) => (
                <span
                  key={layer.label}
                  className={cn(
                    "rounded-full px-2 py-0.5 text-[10px] font-bold transition-all",
                    layer.on
                      ? "bg-white text-[#0B0F19] shadow-sm"
                      : "bg-white/10 text-white/40",
                  )}
                >
                  {layer.label}
                </span>
              ))}
            </div>

            {judge && phase === "playing" && (
              <span
                key={judge.id}
                className={cn(
                  "rounded-full px-2.5 py-0.5 text-[11px] font-extrabold",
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
        </div>

        <canvas
          ref={canvasRef}
          onPointerDown={(e) => {
            e.preventDefault();
            if (phase === "playing") handleTap();
          }}
          className="block h-[460px] w-full touch-none select-none cursor-pointer"
        />

        {/* Idle Start Overlay */}
        {phase === "idle" && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#070B18]/78 p-6 text-center backdrop-blur-sm">
            <span className="rounded-full bg-white/12 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-sky-300">
              {track.genre}
            </span>
            <h2 className="mt-2.5 font-display text-[28px] font-bold leading-tight text-white">
              {track.title}
            </h2>
            <p className="mt-1.5 max-w-[270px] text-[13px] text-white/75">
              Toca en cualquier parte justo cuando la luz cruce el aro. Mantén la racha para encender el bajo, los acordes y el modo Overdrive.
            </p>
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                startGame();
              }}
              className="mt-5 flex h-12 items-center gap-2 rounded-full bg-white px-8 text-[14px] font-extrabold text-[#0B0F19] shadow-xl transition-transform active:scale-95"
            >
              <Play size={16} fill="currentColor" />
              Encender la pista
            </button>
          </div>
        )}

        {/* Game Over Overlay */}
        {phase === "over" && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#070B18]/90 p-6 text-center backdrop-blur-md">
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
            <p className="font-display text-[52px] font-bold leading-none tabular-nums text-white">
              {score}
            </p>
            <p className="mt-1 text-[12px] text-white/70">
              {track.title} · {bpm} BPM · Mejor racha: {stateRef.current.bestCombo}
            </p>
            {nearMiss && (
              <p className="mt-2.5 max-w-[260px] rounded-xl bg-amber-400/15 px-3 py-1.5 text-[12px] font-semibold text-amber-300">
                {nearMiss}
              </p>
            )}
            <button
              type="button"
              onClick={startGame}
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
