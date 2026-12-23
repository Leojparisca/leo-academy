"use client";

import { Lock, Music, Play, RotateCcw, Sparkles } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAcademy } from "@/components/providers/academy-provider";
import {
  countTotalCrowns,
  crownInfoForScore,
  nearMissMessage,
  tryCompleteDailyChallenge,
} from "@/lib/arcade-meta";
import { BeatstarAudioPlayer } from "@/lib/beatstar-audio";
import {
  BEATSTAR_TRACKS,
  type BeatLane,
  type BeatNote,
  type BeatTrack,
} from "@/lib/beatstar-tracks";
import {
  readBestRecord,
  saveBestRecord,
  type GameRecord,
} from "@/lib/game-records";
import { useAudioEngine } from "@/lib/use-audio-engine";
import { cn } from "@/lib/utils";

const GAME_ID = "teclas-fuego";
const LANES = 4;
const LOOKAHEAD_BEATS = 4.2; // Visible highway length in beats
const HIT_WINDOW_BEATS = 0.42; // Forgiving window for mobile playability
const PERFECT_WINDOW_BEATS = 0.18;

type RuntimeNote = BeatNote & {
  uid: number;
  hit: boolean;
  missed: boolean;
  holding: boolean;
  holdCompleted: boolean;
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

type FloatingJudge = {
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

/**
 * Projects a normalized highway coordinate into 3D perspective screen space.
 * u = 0 at horizon, u = 1 at strike bar, u > 1 past strike bar.
 */
function projectPoint(
  u: number,
  laneFrac: number, // 0..4
  w: number,
  h: number,
) {
  const horizonY = h * 0.31;
  const strikeY = h * 0.835;
  const clampedU = Math.max(0, u);
  const p = Math.pow(clampedU, 1.85);
  const y = horizonY + p * (strikeY - horizonY);
  const topHalfW = w * 0.185;
  const botHalfW = w * 0.485;
  const halfW = topHalfW + p * (botHalfW - topHalfW);
  const left = w * 0.5 - halfW;
  const x = left + (laneFrac / LANES) * (halfW * 2);
  return { x, y, halfW, p };
}

export function TeclasFuego() {
  const audio = useAudioEngine();
  const { activeStudent, recordGameResult } = useAcademy();
  const audioRef = useRef(audio);
  audioRef.current = audio;

  const mp3PlayerRef = useRef<BeatstarAudioPlayer | null>(null);
  const stageImgRef = useRef<HTMLImageElement | null>(null);

  const [trackIdx, setTrackIdx] = useState(0);
  const track = BEATSTAR_TRACKS[trackIdx];

  const [phase, setPhase] = useState<"idle" | "loading" | "playing" | "over">("idle");
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [mult, setMult] = useState(1);
  const [isDrop, setIsDrop] = useState(false);
  const [clearedSong, setClearedSong] = useState(false);
  const [isNewRecord, setIsNewRecord] = useState(false);
  const [best, setBest] = useState<GameRecord | null>(null);
  const [prevBestSnap, setPrevBestSnap] = useState<number | null>(null);
  const [dailyBonus, setDailyBonus] = useState(false);
  const [totalCrowns, setTotalCrowns] = useState(0);
  const [lockHint, setLockHint] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const trackRef = useRef<BeatTrack>(track);
  trackRef.current = track;

  const stateRef = useRef({
    phase: "idle" as "idle" | "loading" | "playing" | "over",
    notes: [] as RuntimeNote[],
    sparks: [] as Spark[],
    judges: [] as FloatingJudge[],
    laneFlash: [0, 0, 0, 0],
    laneHeld: [false, false, false, false],
    pointerToLane: new Map<number, number>(),
    songBeat: -2,
    startPerfMs: 0,
    usingMp3: false,
    score: 0,
    combo: 0,
    bestCombo: 0,
    hits: 0,
    perfects: 0,
    misses: 0,
    lives: 5,
    beatPulse: 0,
    lastPulseBeat: -99,
    shake: 0,
    lastFrameMs: 0,
    padActive: false,
  });

  // Preload stadium backdrop image
  useEffect(() => {
    if (typeof window === "undefined") return;
    const img = new window.Image();
    img.src = track.stageImage;
    img.onload = () => {
      stageImgRef.current = img;
    };
  }, [track.stageImage]);

  useEffect(() => {
    setBest(readBestRecord(activeStudent?.id, GAME_ID));
    setTotalCrowns(countTotalCrowns(activeStudent?.id));
  }, [activeStudent?.id]);

  useEffect(() => {
    mp3PlayerRef.current = new BeatstarAudioPlayer();
    return () => {
      mp3PlayerRef.current?.stop();
      audioRef.current.engine.stopPad(0.2);
    };
  }, []);

  const finishRun = useCallback(
    (completed: boolean) => {
      const s = stateRef.current;
      if (s.phase === "over") return;
      s.phase = "over";
      s.padActive = false;
      mp3PlayerRef.current?.stop();
      audioRef.current.engine.stopPad(0.25);
      setPhase("over");
      setClearedSong(completed);
      vibrate(completed ? 30 : 60);

      const finalScore = s.score;
      const total = Math.max(1, s.hits + s.misses);
      const accuracy = Math.round((s.hits / total) * 100);
      const prev = readBestRecord(activeStudent?.id, GAME_ID);
      setPrevBestSnap(prev?.score ?? null);
      const beatRec = finalScore > 0 && (!prev || finalScore > prev.score);
      setIsNewRecord(beatRec);

      if (finalScore > 0) {
        const saved = saveBestRecord(activeStudent?.id, GAME_ID, {
          score: finalScore,
          accuracy,
          maxBpm: trackRef.current.bpm,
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
        const baseXp = Math.max(15, Math.min(120, Math.round(s.hits * 2)));
        void recordGameResult({
          skill: "melody",
          accuracy,
          xp: baseXp + (daily ? daily.xpBonus : 0),
          detail: daily
            ? `Teclas de Fuego · ${trackRef.current.title} (+Reto Diario)`
            : `Teclas de Fuego · ${trackRef.current.title}`,
        });
      }
    },
    [activeStudent?.id, recordGameResult],
  );

  const startRun = useCallback(async () => {
    const t = trackRef.current;
    audioRef.current.unlock();
    audioRef.current.engine.stopPad(0.15);
    mp3PlayerRef.current?.stop();

    setPhase("loading");
    setLockHint(null);

    let usingMp3 = false;
    if (t.audioUrl && mp3PlayerRef.current) {
      usingMp3 = await mp3PlayerRef.current.load(t.audioUrl, t.leadAudioUrl);
    }

    const s = stateRef.current;
    s.notes = t.notes.map((n, idx) => ({
      ...n,
      uid: idx + 1,
      hit: false,
      missed: false,
      holding: false,
      holdCompleted: false,
    }));
    s.sparks = [];
    s.judges = [];
    s.laneFlash = [0, 0, 0, 0];
    s.laneHeld = [false, false, false, false];
    s.pointerToLane.clear();
    s.score = 0;
    s.combo = 0;
    s.bestCombo = 0;
    s.hits = 0;
    s.perfects = 0;
    s.misses = 0;
    s.lives = 5;
    s.beatPulse = 0;
    s.lastPulseBeat = -99;
    s.shake = 0;
    s.padActive = false;
    s.usingMp3 = usingMp3;

    if (usingMp3 && mp3PlayerRef.current) {
      mp3PlayerRef.current.start(t.offsetSeconds ?? 0);
      s.songBeat = 0;
    } else {
      // 2-beat lead-in so first notes glide smoothly down the 3D highway
      s.songBeat = -2;
    }
    s.startPerfMs = performance.now();
    s.lastFrameMs = performance.now();
    s.phase = "playing";

    setPhase("playing");
    setScore(0);
    setCombo(0);
    setMult(1);
    setIsDrop(false);
    setClearedSong(false);
    setIsNewRecord(false);
    setDailyBonus(false);
    setPrevBestSnap(readBestRecord(activeStudent?.id, GAME_ID)?.score ?? null);
  }, [activeStudent?.id]);

  // Reset to idle when switching tracks
  useEffect(() => {
    mp3PlayerRef.current?.stop();
    audioRef.current.engine.stopPad(0.15);
    stateRef.current.phase = "idle";
    setPhase("idle");
    setScore(0);
    setCombo(0);
    setMult(1);
    setIsDrop(false);
  }, [trackIdx]);

  const spawnBurst = useCallback(
    (lane: number, text: string, color: string, intense: boolean) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      const pt = projectPoint(1, lane + 0.5, w, h);
      const s = stateRef.current;
      const count = intense ? 18 : 10;
      for (let i = 0; i < count; i += 1) {
        const angle = -Math.PI * (0.1 + Math.random() * 0.8);
        const speed = 110 + Math.random() * (intense ? 240 : 150);
        s.sparks.push({
          x: pt.x + (Math.random() - 0.5) * 18,
          y: pt.y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 40,
          life: 1,
          color: i % 3 === 0 ? "#FFFFFF" : color,
          size: 2 + Math.random() * 3,
        });
      }
      s.judges.push({
        text,
        x: pt.x,
        y: pt.y - 34,
        life: 1,
        color,
      });
    },
    [],
  );

  const pressLane = useCallback(
    (lane: BeatLane) => {
      const s = stateRef.current;
      if (s.phase !== "playing") return;
      audioRef.current.unlock();
      s.laneFlash[lane] = 1;
      s.laneHeld[lane] = true;

      // Find closest unhit note on this lane within hit window
      let candidate: RuntimeNote | null = null;
      let bestDiff = Number.POSITIVE_INFINITY;
      for (const n of s.notes) {
        if (n.hit || n.missed || n.lane !== lane) continue;
        const diff = Math.abs(n.beat - s.songBeat);
        if (diff <= HIT_WINDOW_BEATS && diff < bestDiff) {
          candidate = n;
          bestDiff = diff;
        }
      }

      if (!candidate) {
        // Stray tap breaks combo gently without instant death
        if (s.combo > 0) {
          s.combo = 0;
          setCombo(0);
          setMult(1);
          mp3PlayerRef.current?.triggerMissDuck();
          spawnBurst(lane, "FUERA", "#FB7185", false);
        }
        return;
      }

      candidate.hit = true;
      if (candidate.duration && candidate.duration > 0) {
        candidate.holding = true;
      }

      const isPerfect = bestDiff <= PERFECT_WINDOW_BEATS;
      s.hits += 1;
      if (isPerfect) s.perfects += 1;
      s.combo += 1;
      s.bestCombo = Math.max(s.bestCombo, s.combo);
      s.beatPulse = 1;

      const nextMult =
        s.combo >= 24 ? 4 : s.combo >= 14 ? 3 : s.combo >= 6 ? 2 : 1;
      const pts = (isPerfect ? 30 : 18) * nextMult;
      s.score += pts;

      setScore(s.score);
      setCombo(s.combo);
      setMult(nextMult);
      vibrate(isPerfect ? 12 : 7);

      if (s.usingMp3) {
        mp3PlayerRef.current?.triggerHitRestore();
      } else {
        // Built-in studio Grand Piano + dynamic backing band
        const t = trackRef.current;
        const noteDur = candidate.duration
          ? Math.min(2.2, (candidate.duration * 60) / t.bpm)
          : 0.65;
        if (candidate.midi) {
          audioRef.current.playNote(
            candidate.midi,
            noteDur,
            isPerfect ? 0.92 : 0.82,
          );
        }
        const barIdx = Math.max(0, Math.floor(candidate.beat / 4));
        const chord = t.fallbackChords[barIdx % t.fallbackChords.length];
        if (candidate.beat % 4 < 0.25) {
          audioRef.current.playNote(chord[0], 1.1, 0.62);
          audioRef.current.playPercussion("kick", { accent: true });
        } else if (s.combo >= 8 && Math.abs((candidate.beat % 4) - 2) < 0.25) {
          audioRef.current.playPercussion("snare");
        }
        if (s.combo >= 18 && (!s.padActive || candidate.beat % 4 < 0.25)) {
          s.padActive = true;
          audioRef.current.engine.startPad(chord, { volume: 0.04, fade: 0.5 });
        }
      }

      spawnBurst(
        lane,
        isPerfect ? "PERFECTO" : "BIEN",
        isPerfect ? "#FDE047" : "#93C5FD",
        isPerfect,
      );
    },
    [spawnBurst],
  );

  const releaseLane = useCallback((lane: BeatLane) => {
    const s = stateRef.current;
    s.laneHeld[lane] = false;
    for (const n of s.notes) {
      if (n.holding && n.lane === lane) {
        n.holding = false;
        n.holdCompleted = true;
      }
    }
  }, []);

  // Keyboard controls: D F J K
  useEffect(() => {
    const map: Record<string, BeatLane> = { d: 0, f: 1, j: 2, k: 3 };
    const down = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const lane = map[e.key.toLowerCase()];
      if (lane !== undefined) pressLane(lane);
    };
    const up = (e: KeyboardEvent) => {
      const lane = map[e.key.toLowerCase()];
      if (lane !== undefined) releaseLane(lane);
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, [pressLane, releaseLane]);

  // 60fps 3D Perspective Stage Loop
  useEffect(() => {
    const loop = (nowMs: number) => {
      const s = stateRef.current;
      const t = trackRef.current;
      const dt = s.lastFrameMs
        ? Math.min(0.05, (nowMs - s.lastFrameMs) / 1000)
        : 0.016;
      s.lastFrameMs = nowMs;

      if (s.phase === "playing") {
        const bps = t.bpm / 60;
        if (s.usingMp3 && mp3PlayerRef.current) {
          s.songBeat = mp3PlayerRef.current.getSongTime() * bps;
        } else {
          s.songBeat = -2 + ((nowMs - s.startPerfMs) / 1000) * bps;
        }

        // Stadium beat pulse every quarter note
        const wholeBeat = Math.floor(s.songBeat);
        if (wholeBeat > s.lastPulseBeat && wholeBeat >= 0) {
          s.lastPulseBeat = wholeBeat;
          s.beatPulse = Math.max(s.beatPulse, 0.72);
        }

        const inDrop = s.songBeat >= t.dropBeat;
        setIsDrop((prev) => (prev !== inDrop ? inDrop : prev));

        // Process active Hold Notes & missed notes
        for (const n of s.notes) {
          if (n.holding && n.duration) {
            const endBeat = n.beat + n.duration;
            if (s.songBeat >= endBeat) {
              n.holding = false;
              n.holdCompleted = true;
              s.score += 40;
              setScore(s.score);
              spawnBurst(n.lane, "HOLD +40", "#FDE047", true);
            } else if (s.laneHeld[n.lane]) {
              // Continuous golden sparks while holding
              if (Math.random() < 0.45 && canvasRef.current) {
                const pt = projectPoint(
                  1,
                  n.lane + 0.5,
                  canvasRef.current.clientWidth,
                  canvasRef.current.clientHeight,
                );
                s.sparks.push({
                  x: pt.x + (Math.random() - 0.5) * 16,
                  y: pt.y,
                  vx: (Math.random() - 0.5) * 90,
                  vy: -80 - Math.random() * 110,
                  life: 0.7,
                  color: "#FDE047",
                  size: 2.5,
                });
              }
            }
          }

          if (!n.hit && !n.missed && s.songBeat - n.beat > HIT_WINDOW_BEATS) {
            n.missed = true;
            s.misses += 1;
            s.combo = 0;
            s.lives -= 1;
            s.shake = 12;
            setCombo(0);
            setMult(1);
            if (s.padActive) {
              s.padActive = false;
              audioRef.current.engine.stopPad(0.25);
            }
            mp3PlayerRef.current?.triggerMissDuck();
            spawnBurst(n.lane, "FALLO", "#FB7185", false);
            vibrate(40);
            if (s.lives <= 0) {
              finishRun(false);
              break;
            }
          }
        }

        // Song finished cleanly!
        if (s.phase === "playing" && s.songBeat >= t.totalBeats + 1.5) {
          finishRun(true);
        }
      }

      if (s.beatPulse > 0) s.beatPulse = Math.max(0, s.beatPulse - dt * 3.8);
      if (s.shake > 0) s.shake = Math.max(0, s.shake - dt * 38);
      for (let i = 0; i < LANES; i += 1) {
        const floor = s.laneHeld[i] ? 0.55 : 0;
        s.laneFlash[i] = Math.max(floor, s.laneFlash[i] - dt * 4.8);
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const w = canvas.clientWidth;
        const h = canvas.clientHeight;
        if (
          canvas.width !== Math.round(w * dpr) ||
          canvas.height !== Math.round(h * dpr)
        ) {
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

          const inDrop = s.phase === "playing" && s.songBeat >= t.dropBeat;

          // 1. Deep obsidian backdrop
          ctx.fillStyle = "#06080D";
          ctx.fillRect(0, 0, w, h);

          // 2. Stadium concert stage horizon image with subtle beat zoom
          const stageImg = stageImgRef.current;
          const stageH = h * 0.42;
          if (stageImg) {
            const zoom = 1.03 + s.beatPulse * (inDrop ? 0.045 : 0.02);
            const drawW = w * zoom;
            const drawH = stageH * zoom;
            ctx.save();
            ctx.globalAlpha = inDrop ? 0.96 : 0.78 + s.beatPulse * 0.14;
            ctx.drawImage(
              stageImg,
              (w - drawW) / 2,
              (stageH - drawH) / 2 - 4,
              drawW,
              drawH,
            );
            ctx.restore();
          }

          // Smooth obsidian vignette blending stage into 3D highway
          const fade = ctx.createLinearGradient(0, h * 0.18, 0, h * 0.44);
          fade.addColorStop(0, "rgba(6,8,13,0)");
          fade.addColorStop(0.75, "rgba(6,8,13,0.88)");
          fade.addColorStop(1, "#06080D");
          ctx.fillStyle = fade;
          ctx.fillRect(0, h * 0.18, w, h * 0.3);

          // 3. 3D Perspective Highway Trapezoid
          const tl = projectPoint(0, 0, w, h);
          const tr = projectPoint(0, LANES, w, h);
          const bl = projectPoint(1.16, 0, w, h);
          const br = projectPoint(1.16, LANES, w, h);

          const deckGrad = ctx.createLinearGradient(0, tl.y, 0, h);
          deckGrad.addColorStop(0, "#10141F");
          deckGrad.addColorStop(0.55, "#111622");
          deckGrad.addColorStop(1, "#0A0D14");
          ctx.fillStyle = deckGrad;
          ctx.beginPath();
          ctx.moveTo(tl.x, tl.y);
          ctx.lineTo(tr.x, tr.y);
          ctx.lineTo(br.x, br.y);
          ctx.lineTo(bl.x, bl.y);
          ctx.closePath();
          ctx.fill();

          // Horizontal scrolling beat lines in 3D perspective
          const firstGridBeat = Math.floor(s.songBeat);
          ctx.strokeStyle = inDrop
            ? "rgba(251,191,36,0.16)"
            : "rgba(255,255,255,0.08)";
          ctx.lineWidth = 1;
          for (let b = firstGridBeat; b <= firstGridBeat + LOOKAHEAD_BEATS + 1; b += 1) {
            const u = 1 - (b - s.songBeat) / LOOKAHEAD_BEATS;
            if (u < 0 || u > 1.14) continue;
            const gl = projectPoint(u, 0, w, h);
            const gr = projectPoint(u, LANES, w, h);
            ctx.beginPath();
            ctx.moveTo(gl.x, gl.y);
            ctx.lineTo(gr.x, gr.y);
            ctx.stroke();
          }

          // Active lane glow beams in perspective
          for (let i = 0; i < LANES; i += 1) {
            if (s.laneFlash[i] > 0.02) {
              const ltl = projectPoint(0.25, i, w, h);
              const ltr = projectPoint(0.25, i + 1, w, h);
              const lbl = projectPoint(1, i, w, h);
              const lbr = projectPoint(1, i + 1, w, h);
              const beam = ctx.createLinearGradient(0, lbl.y, 0, ltl.y);
              beam.addColorStop(
                0,
                `rgba(253,224,71,${s.laneFlash[i] * 0.34})`,
              );
              beam.addColorStop(1, "rgba(253,224,71,0)");
              ctx.fillStyle = beam;
              ctx.beginPath();
              ctx.moveTo(ltl.x, ltl.y);
              ctx.lineTo(ltr.x, ltr.y);
              ctx.lineTo(lbr.x, lbr.y);
              ctx.lineTo(lbl.x, lbl.y);
              ctx.closePath();
              ctx.fill();
            }
          }

          // Thin brushed silver lane dividers
          ctx.strokeStyle = "rgba(226,232,240,0.22)";
          ctx.lineWidth = 1.25;
          for (let i = 1; i < LANES; i += 1) {
            const topP = projectPoint(0, i, w, h);
            const botP = projectPoint(1.16, i, w, h);
            ctx.beginPath();
            ctx.moveTo(topP.x, topP.y);
            ctx.lineTo(botP.x, botP.y);
            ctx.stroke();
          }

          // Sculpted metallic side rails
          const railGrad = ctx.createLinearGradient(0, tl.y, 0, h);
          railGrad.addColorStop(0, "rgba(148,163,184,0.35)");
          railGrad.addColorStop(0.5, "rgba(226,232,240,0.85)");
          railGrad.addColorStop(1, "rgba(100,116,139,0.5)");
          ctx.strokeStyle = railGrad;
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.moveTo(tl.x, tl.y);
          ctx.lineTo(bl.x, bl.y);
          ctx.moveTo(tr.x, tr.y);
          ctx.lineTo(br.x, br.y);
          ctx.stroke();

          // 4. Sculpted Glass-and-Metal Strike Bar (at u = 1)
          const sbTopL = projectPoint(0.955, 0, w, h);
          const sbTopR = projectPoint(0.955, LANES, w, h);
          const sbBotL = projectPoint(1.055, 0, w, h);
          const sbBotR = projectPoint(1.055, LANES, w, h);

          ctx.fillStyle = "rgba(255,255,255,0.08)";
          ctx.beginPath();
          ctx.moveTo(sbTopL.x, sbTopL.y);
          ctx.lineTo(sbTopR.x, sbTopR.y);
          ctx.lineTo(sbBotR.x, sbBotR.y);
          ctx.lineTo(sbBotL.x, sbBotL.y);
          ctx.closePath();
          ctx.fill();

          ctx.strokeStyle = inDrop
            ? "rgba(253,224,71,0.75)"
            : "rgba(226,232,240,0.55)";
          ctx.lineWidth = 1.6;
          ctx.stroke();

          // Individual strike pads
          for (let i = 0; i < LANES; i += 1) {
            const ptl = projectPoint(0.962, i + 0.08, w, h);
            const ptr = projectPoint(0.962, i + 0.92, w, h);
            const pbl = projectPoint(1.048, i + 0.08, w, h);
            const pbr = projectPoint(1.048, i + 0.92, w, h);
            const flash = s.laneFlash[i];
            ctx.fillStyle =
              flash > 0.1
                ? `rgba(254,240,138,${0.35 + flash * 0.55})`
                : "rgba(255,255,255,0.1)";
            ctx.beginPath();
            ctx.moveTo(ptl.x, ptl.y);
            ctx.lineTo(ptr.x, ptr.y);
            ctx.lineTo(pbr.x, pbr.y);
            ctx.lineTo(pbl.x, pbl.y);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle =
              flash > 0.1 ? "#FEF08A" : "rgba(255,255,255,0.28)";
            ctx.lineWidth = 1.4;
            ctx.stroke();
          }

          // 5. Render 3D Notes (Hold Ribbons first, then Sculpted 3D Keycaps)
          if (s.phase === "playing") {
            for (const n of s.notes) {
              if (n.missed || n.holdCompleted) continue;
              if (n.hit && !n.holding) continue;

              const headBeat = n.holding ? Math.max(n.beat, s.songBeat) : n.beat;
              const uHead = 1 - (headBeat - s.songBeat) / LOOKAHEAD_BEATS;
              if (uHead < -0.05 && !n.duration) continue;

              // Draw Golden Hold Ribbon
              if (n.duration && n.duration > 0) {
                const tailBeat = n.beat + n.duration;
                const uTail = 1 - (tailBeat - s.songBeat) / LOOKAHEAD_BEATS;
                const drawHead = Math.min(1.02, Math.max(0, uHead));
                const drawTail = Math.max(0, Math.min(1.02, uTail));
                if (drawHead > drawTail && drawHead > 0) {
                  const rtl = projectPoint(drawTail, n.lane + 0.24, w, h);
                  const rtr = projectPoint(drawTail, n.lane + 0.76, w, h);
                  const rbl = projectPoint(drawHead, n.lane + 0.24, w, h);
                  const rbr = projectPoint(drawHead, n.lane + 0.76, w, h);
                  const ribGrad = ctx.createLinearGradient(0, rtl.y, 0, rbl.y);
                  ribGrad.addColorStop(0, "rgba(253,224,71,0.28)");
                  ribGrad.addColorStop(0.5, "rgba(245,158,11,0.72)");
                  ribGrad.addColorStop(1, "rgba(254,240,138,0.92)");
                  ctx.fillStyle = ribGrad;
                  ctx.beginPath();
                  ctx.moveTo(rtl.x, rtl.y);
                  ctx.lineTo(rtr.x, rtr.y);
                  ctx.lineTo(rbr.x, rbr.y);
                  ctx.lineTo(rbl.x, rbl.y);
                  ctx.closePath();
                  ctx.fill();

                  // Tail cap
                  if (uTail > 0 && uTail < 1.05) {
                    const tcL = projectPoint(uTail, n.lane + 0.18, w, h);
                    const tcR = projectPoint(uTail, n.lane + 0.82, w, h);
                    ctx.strokeStyle = "#FEF08A";
                    ctx.lineWidth = Math.max(2, 5 * tcL.p);
                    ctx.beginPath();
                    ctx.moveTo(tcL.x, tcL.y);
                    ctx.lineTo(tcR.x, tcR.y);
                    ctx.stroke();
                  }
                }
              }

              // Draw Sculpted 3D Head Keycap
              if (uHead >= 0 && uHead <= 1.12) {
                const isHold = Boolean(n.duration && n.duration > 0);
                const thick = 0.055;
                const uBack = Math.max(0, uHead - thick);
                const uFront = Math.min(1.16, uHead + thick * 0.55);

                const tlN = projectPoint(uBack, n.lane + 0.1, w, h);
                const trN = projectPoint(uBack, n.lane + 0.9, w, h);
                const blN = projectPoint(uFront, n.lane + 0.1, w, h);
                const brN = projectPoint(uFront, n.lane + 0.9, w, h);
                const depthH = Math.max(3, 11 * tlN.p);

                // Metallic 3D skirt (thickness)
                ctx.fillStyle = isHold ? "#B45309" : "#64748B";
                ctx.beginPath();
                ctx.moveTo(blN.x, blN.y);
                ctx.lineTo(brN.x, brN.y);
                ctx.lineTo(brN.x, brN.y + depthH);
                ctx.lineTo(blN.x, blN.y + depthH);
                ctx.closePath();
                ctx.fill();

                // Outer silver / gold bezel
                ctx.fillStyle = isHold ? "#FDE68A" : "#E2E8F0";
                ctx.beginPath();
                ctx.moveTo(tlN.x, tlN.y);
                ctx.lineTo(trN.x, trN.y);
                ctx.lineTo(brN.x, brN.y);
                ctx.lineTo(blN.x, blN.y);
                ctx.closePath();
                ctx.fill();

                // Inner glossy sapphire core
                const itl = projectPoint(uBack + 0.008, n.lane + 0.18, w, h);
                const itr = projectPoint(uBack + 0.008, n.lane + 0.82, w, h);
                const ibl = projectPoint(uFront - 0.008, n.lane + 0.18, w, h);
                const ibr = projectPoint(uFront - 0.008, n.lane + 0.82, w, h);
                const capGrad = ctx.createLinearGradient(0, itl.y, 0, ibl.y);
                capGrad.addColorStop(0, isHold ? "#1E293B" : "#1D4ED8");
                capGrad.addColorStop(1, "#0B132B");
                ctx.fillStyle = capGrad;
                ctx.beginPath();
                ctx.moveTo(itl.x, itl.y);
                ctx.lineTo(itr.x, itr.y);
                ctx.lineTo(ibr.x, ibr.y);
                ctx.lineTo(ibl.x, ibl.y);
                ctx.closePath();
                ctx.fill();
              }
            }
          }

          // 6. Sparks & floating judgments
          for (let i = s.sparks.length - 1; i >= 0; i -= 1) {
            const p = s.sparks[i];
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.vy += 420 * dt;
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

          for (let i = s.judges.length - 1; i >= 0; i -= 1) {
            const j = s.judges[i];
            j.y -= 48 * dt;
            j.life -= dt * 2.2;
            if (j.life <= 0) {
              s.judges.splice(i, 1);
              continue;
            }
            ctx.globalAlpha = j.life;
            ctx.fillStyle = j.color;
            ctx.font = "800 16px system-ui, sans-serif";
            ctx.textAlign = "center";
            ctx.fillText(j.text, j.x, j.y);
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
  }, [finishRun, spawnBurst]);

  const laneFromPointer = (e: React.PointerEvent<HTMLCanvasElement>): BeatLane => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    return Math.min(3, Math.max(0, Math.floor((x / rect.width) * LANES))) as BeatLane;
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const lane = laneFromPointer(e);
    stateRef.current.pointerToLane.set(e.pointerId, lane);
    pressLane(lane);
  };

  const onPointerUpOrCancel = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const lane = stateRef.current.pointerToLane.get(e.pointerId);
    if (lane !== undefined) {
      stateRef.current.pointerToLane.delete(e.pointerId);
      releaseLane(lane as BeatLane);
    }
  };

  const crown = crownInfoForScore(GAME_ID, score);
  const nearMiss = !isNewRecord
    ? nearMissMessage(GAME_ID, score, prevBestSnap)
    : null;

  return (
    <div className="space-y-3">
      {/* Track selector */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
        {BEATSTAR_TRACKS.map((item, idx) => {
          const locked = totalCrowns < item.crownsRequired;
          return (
            <button
              key={item.id}
              type="button"
              disabled={phase === "playing" || phase === "loading"}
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
                  {item.crownsRequired}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {lockHint && (
        <p className="rounded-2xl border border-amber-200 bg-amber-50 px-3 py-2 text-[12px] font-medium text-amber-900">
          {lockHint}
        </p>
      )}

      {/* 3D Beatstar Stadium Stage */}
      <div className="relative overflow-hidden rounded-[28px] border border-[#1E293B] bg-[#06080D] shadow-[0_24px_60px_rgba(6,8,13,0.52)]">
        {/* Minimalist AAA Top HUD */}
        <div className="pointer-events-none absolute inset-x-0 top-0 z-10 space-y-2.5 bg-gradient-to-b from-black/85 via-black/45 to-transparent px-4 pb-6 pt-3">
          {/* Thin gold crown progress bar */}
          <div className="flex items-center gap-2">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/15">
              <div
                className="h-full rounded-full bg-gradient-to-r from-amber-200 via-amber-400 to-yellow-300 transition-all duration-200"
                style={{ width: `${crown.pct}%` }}
              />
            </div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
              {crown.current.id === "none"
                ? crown.next?.label ?? ""
                : crown.current.label}
            </span>
          </div>

          <div className="flex items-center justify-between gap-3">
            {/* Album Cover + Track Title */}
            <div className="flex min-w-0 items-center gap-2.5">
              <div
                className="grid h-10 w-10 flex-none place-items-center rounded-xl border border-white/25 shadow-md"
                style={{
                  background: `linear-gradient(135deg, ${track.coverFrom}, ${track.coverTo})`,
                }}
              >
                <div className="h-4 w-4 rounded-full border-2 border-white/80" />
              </div>
              <div className="min-w-0">
                <p className="truncate font-display text-[14px] font-bold tracking-wide text-white">
                  {track.title}
                </p>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-white/60">
                  {track.genre} · {track.bpm} BPM
                  {isDrop ? " · DROP" : ""}
                </p>
              </div>
            </div>

            {/* Score + Circular Multiplier */}
            <div className="flex items-center gap-2.5">
              <div className="text-right">
                <p className="font-display text-[22px] font-bold leading-none tabular-nums text-white">
                  {score.toLocaleString("es-ES")}
                </p>
                {combo >= 3 && (
                  <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-wider text-amber-300">
                    {combo} racha
                  </p>
                )}
              </div>
              <div
                className={cn(
                  "grid h-10 w-10 place-items-center rounded-full border-2 font-display text-[14px] font-extrabold transition-all",
                  mult >= 4
                    ? "border-amber-300 bg-amber-400/20 text-amber-200 shadow-[0_0_18px_rgba(251,191,36,0.45)]"
                    : mult >= 2
                      ? "border-sky-300/70 bg-sky-400/15 text-sky-200"
                      : "border-white/25 bg-white/5 text-white/75",
                )}
              >
                x{mult}
              </div>
            </div>
          </div>
        </div>

        <canvas
          ref={canvasRef}
          onPointerDown={onPointerDown}
          onPointerUp={onPointerUpOrCancel}
          onPointerCancel={onPointerUpOrCancel}
          className="block h-[560px] w-full touch-none select-none cursor-pointer"
        />

        {/* Idle Start Overlay */}
        {(phase === "idle" || phase === "loading") && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-gradient-to-b from-[#06080D]/45 via-[#06080D]/80 to-[#06080D]/95 p-6 text-center backdrop-blur-[2px]">
            <div
              className="grid h-16 w-16 place-items-center rounded-2xl border border-white/25 shadow-2xl"
              style={{
                background: `linear-gradient(135deg, ${track.coverFrom}, ${track.coverTo})`,
              }}
            >
              <div className="h-6 w-6 rounded-full border-2 border-white/85" />
            </div>
            <p className="mt-3 text-[11px] font-bold uppercase tracking-[0.16em] text-amber-300">
              {track.genre} · {track.bpm} BPM
            </p>
            <h2 className="mt-1 font-display text-[28px] font-bold tracking-tight text-white">
              {track.title}
            </h2>
            <p className="mt-1.5 max-w-[260px] text-[12px] text-white/70">
              Toca las fichas zafiro al cruzar la barra y mantén presionadas las estelas doradas.
            </p>
            {best && (
              <p className="mt-2 text-[11px] font-semibold text-amber-200/85">
                Mejor puntaje: {best.score.toLocaleString("es-ES")} pts
              </p>
            )}
            <button
              type="button"
              disabled={phase === "loading"}
              onClick={() => void startRun()}
              className="mt-5 flex h-12 items-center gap-2 rounded-full bg-white px-8 text-[14px] font-extrabold text-[#06080D] shadow-xl transition-transform active:scale-95 disabled:opacity-60"
            >
              <Play size={16} fill="currentColor" />
              {phase === "loading" ? "Cargando audio..." : "Tocar pista"}
            </button>
          </div>
        )}

        {/* Game Over / Song Clear Overlay */}
        {phase === "over" && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#06080D]/92 p-6 text-center backdrop-blur-md">
            <div className="mb-2 flex flex-wrap items-center justify-center gap-1.5">
              {isNewRecord && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-3 py-1 text-[11px] font-extrabold text-[#06080D]">
                  <Sparkles size={12} />
                  NUEVO RÉCORD
                </span>
              )}
              {dailyBonus && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400 px-3 py-1 text-[11px] font-extrabold text-[#06080D]">
                  RETO DIARIO +80 XP
                </span>
              )}
            </div>
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-amber-300">
              {clearedSong ? "PISTA COMPLETADA" : "FIN DEL CONCIERTO"}
            </p>
            <p className="mt-1 font-display text-[52px] font-bold leading-none tabular-nums text-white">
              {score.toLocaleString("es-ES")}
            </p>
            <p className="mt-1.5 text-[12px] text-white/70">
              {track.title} · Mejor racha: {stateRef.current.bestCombo} ·{" "}
              {stateRef.current.perfects} perfectos
            </p>
            {nearMiss && (
              <p className="mt-2.5 max-w-[260px] rounded-xl bg-amber-400/15 px-3 py-1.5 text-[12px] font-semibold text-amber-300">
                {nearMiss}
              </p>
            )}
            <button
              type="button"
              onClick={() => void startRun()}
              className="mt-5 flex h-12 items-center gap-2 rounded-full bg-white px-7 text-[14px] font-bold text-[#06080D] shadow-lg transition-transform active:scale-95"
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
