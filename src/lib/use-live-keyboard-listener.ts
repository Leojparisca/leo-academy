"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CHORD_QUALITIES, type ChordQuality } from "@/data/curriculum";
import { LETTERS, midiToName, midiToPc } from "@/lib/harmony";

export type LiveInputSource = "midi" | "mic" | "screen";
export type LiveListenerMode = "mono" | "poly";
export type MicStatus = "idle" | "requesting" | "listening" | "denied" | "error";
export type MidiAccessStatus = "idle" | "ready" | "denied" | "unsupported";

export type LiveNoteDetection = {
  midi: number;
  noteName: string;
  frequency: number;
  confidence: number;
};

export type LiveChordDetection = {
  chordSymbol: string;
  rootPc: number;
  quality: ChordQuality;
  bassPc?: number;
  confidence: number;
};

const SUPPORTED_QUALITIES: ChordQuality[] = [
  "maj",
  "min",
  "dim7",
  "sus2",
  "sus4",
  "add9",
  "maj7",
  "dom7",
  "m7",
];

// Tuned for phone speakers/acoustic keys in a room: ignores ambient hum & fan noise.
const RMS_THRESHOLD = 0.015;
const SILENCE_RESET_MS = 150;
const STABILITY_MIN_MS = 155;
const STABILITY_MIN_FRAMES = 4;
const ANALYSIS_INTERVAL_MS = 34;

type ChordTemplate = {
  rootPc: number;
  quality: ChordQuality;
  symbol: string;
  pcs: number[];
  weights: number[];
  norm: number;
};

const CHORD_TEMPLATES: ChordTemplate[] = (() => {
  const list: ChordTemplate[] = [];
  for (let rootPc = 0; rootPc < 12; rootPc += 1) {
    for (const quality of SUPPORTED_QUALITIES) {
      const def = CHORD_QUALITIES[quality];
      const pcs = def.intervals.map((step) => (rootPc + step) % 12);
      const weights = new Array<number>(12).fill(0);
      pcs.forEach((pc, idx) => {
        // Root and 3rd carry slightly stronger weight than 5th/7th.
        weights[pc] = idx === 0 ? 1.15 : idx === 1 ? 1.0 : 0.9;
      });
      const norm = Math.sqrt(weights.reduce((acc, w) => acc + w * w, 0));
      list.push({
        rootPc,
        quality,
        symbol: `${LETTERS[rootPc]}${def.short}`,
        pcs,
        weights,
        norm,
      });
    }
  }
  return list;
})();

function computeRms(samples: Float32Array): number {
  let sumSq = 0;
  for (let i = 0; i < samples.length; i += 1) {
    const v = samples[i];
    sumSq += v * v;
  }
  return Math.sqrt(sumSq / samples.length);
}

/**
 * Monophonic YIN pitch detector (normalized difference + parabolic interpolation).
 * Restricts range to C2..C6 (65..1047 Hz) and rejects noise with clarity < 0.84.
 */
function detectPitchYIN(
  timeData: Float32Array,
  sampleRate: number,
): LiveNoteDetection | null {
  const frameSize = Math.min(2048, timeData.length);
  const half = Math.floor(frameSize / 2);
  const minTau = Math.max(8, Math.floor(sampleRate / 1100));
  const maxTau = Math.min(half - 2, Math.floor(sampleRate / 60));
  if (maxTau <= minTau + 2) return null;

  const cmnd = new Float32Array(maxTau + 1);
  cmnd[0] = 1;
  let runningSum = 0;

  for (let tau = 1; tau <= maxTau; tau += 1) {
    let diff = 0;
    for (let j = 0; j < half; j += 1) {
      const delta = timeData[j] - timeData[j + tau];
      diff += delta * delta;
    }
    runningSum += diff;
    cmnd[tau] = runningSum > 0 ? (diff * tau) / runningSum : 1;
  }

  const threshold = 0.16;
  let bestTau = -1;
  for (let tau = minTau; tau <= maxTau; tau += 1) {
    if (cmnd[tau] < threshold) {
      while (tau + 1 <= maxTau && cmnd[tau + 1] < cmnd[tau]) {
        tau += 1;
      }
      bestTau = tau;
      break;
    }
  }

  if (bestTau <= 0) return null;

  const prev = cmnd[Math.max(minTau, bestTau - 1)];
  const curr = cmnd[bestTau];
  const next = cmnd[Math.min(maxTau, bestTau + 1)];
  const denom = 2 * (2 * curr - next - prev);
  const shift = denom !== 0 ? (next - prev) / denom : 0;
  const refinedTau = bestTau + Math.max(-0.5, Math.min(0.5, shift));

  const frequency = sampleRate / refinedTau;
  if (!Number.isFinite(frequency) || frequency < 60 || frequency > 1100) {
    return null;
  }

  const midi = Math.round(69 + 12 * Math.log2(frequency / 440));
  if (midi < 36 || midi > 84) return null;

  const confidence = Math.max(0, Math.min(1, 1 - curr));
  return {
    midi,
    noteName: midiToName(midi),
    frequency: Math.round(frequency * 10) / 10,
    confidence,
  };
}

/**
 * Polyphonic 12-bin chromagram chord detector across C2..C6 with spectral
 * concentration checks so white noise and single notes never false-trigger chords.
 */
function detectChordChromagram(
  freqData: Float32Array,
  sampleRate: number,
  fftSize: number,
): LiveChordDetection | null {
  const chroma = new Float32Array(12);
  const binHz = sampleRate / fftSize;
  const minBin = Math.max(1, Math.floor(62 / binHz));
  const maxBin = Math.min(freqData.length - 1, Math.ceil(1320 / binHz));

  let totalEnergy = 0;
  for (let bin = minBin; bin <= maxBin; bin += 1) {
    const db = freqData[bin];
    if (db <= -82) continue;

    const freq = bin * binHz;
    const midiFloat = 69 + 12 * Math.log2(freq / 440);
    const nearestMidi = Math.round(midiFloat);
    if (nearestMidi < 36 || nearestMidi > 86) continue;

    const centsOff = Math.abs(midiFloat - nearestMidi) * 100;
    if (centsOff > 38) continue;

    // Emphasize fundamentals/low partials (C3..E5) so 5th harmonics don't add phantom 7ths.
    const bandWeight = freq <= 720 ? 1.0 : 0.48;
    const mag = Math.pow(10, db / 20);
    const energy = Math.pow(mag, 1.35) * bandWeight;

    const pc = midiToPc(nearestMidi);
    chroma[pc] += energy;
    totalEnergy += energy;
  }

  if (totalEnergy <= 1e-6) return null;

  // Reject flat broadband noise (white noise / room hiss spreads evenly across all 12 PCs).
  const sorted = Array.from(chroma).sort((a, b) => b - a);
  const top4Sum = sorted[0] + sorted[1] + sorted[2] + sorted[3];
  if (top4Sum / totalEnergy < 0.5) return null;

  const maxBinEnergy = sorted[0];
  let chromaNorm = 0;
  for (let i = 0; i < 12; i += 1) {
    chromaNorm += chroma[i] * chroma[i];
  }
  chromaNorm = Math.sqrt(chromaNorm);
  if (chromaNorm <= 1e-8) return null;

  let bestTemplate: ChordTemplate | null = null;
  let secondTemplate: ChordTemplate | null = null;
  let bestScore = -1;
  let secondScore = -1;

  for (const tpl of CHORD_TEMPLATES) {
    if (chroma[tpl.rootPc] < maxBinEnergy * 0.25) continue;

    let activeTones = 0;
    let dot = 0;
    let unexplained = 0;
    const inChord = new Set(tpl.pcs);

    for (let pc = 0; pc < 12; pc += 1) {
      if (inChord.has(pc)) {
        dot += chroma[pc] * tpl.weights[pc];
        if (chroma[pc] >= maxBinEnergy * 0.12) activeTones += 1;
      } else {
        unexplained += chroma[pc];
      }
    }

    // Require distinct pitches so a single note's overtone doesn't mimic a triad,
    // and require 4 distinct pitches for 4-note extensions like add9 and dim7.
    const requiredTones =
      tpl.quality === "add9" || tpl.quality === "dim7" ? 4 : 3;
    if (activeTones < requiredTones) continue;

    const cosine = dot / (chromaNorm * tpl.norm);
    const penalty = (unexplained / totalEnergy) * 0.28;
    const score = cosine - penalty;

    if (score > bestScore) {
      secondScore = bestScore;
      secondTemplate = bestTemplate;
      bestScore = score;
      bestTemplate = tpl;
    } else if (score > secondScore) {
      secondScore = score;
      secondTemplate = tpl;
    }
  }

  if (!bestTemplate || bestScore < 0.64) return null;
  const symmetricDimTie =
    bestTemplate.quality === "dim7" && secondTemplate?.quality === "dim7";
  if (!symmetricDimTie && secondScore > 0 && bestScore - secondScore < 0.025) {
    return null;
  }

  return {
    chordSymbol: bestTemplate.symbol,
    rootPc: bestTemplate.rootPc,
    quality: bestTemplate.quality,
    confidence: Math.max(0, Math.min(1, bestScore)),
  };
}

function matchMidiChord(midis: number[]): LiveChordDetection | null {
  if (midis.length < 3) return null;
  const heldPcs = new Set(midis.map(midiToPc));
  if (heldPcs.size < 3) return null;

  const bassPc = midiToPc(Math.min(...midis));
  let best: ChordTemplate | null = null;
  let bestMatchScore = -1;

  for (const tpl of CHORD_TEMPLATES) {
    if (heldPcs.size !== tpl.pcs.length) continue;
    if (!tpl.pcs.every((pc) => heldPcs.has(pc))) continue;
    const score = tpl.rootPc === bassPc ? 2 : 1;
    if (score > bestMatchScore) {
      bestMatchScore = score;
      best = tpl;
    }
  }

  if (!best) return null;
  return {
    chordSymbol: best.symbol,
    rootPc: best.rootPc,
    quality: best.quality,
    bassPc,
    confidence: 1,
  };
}

/**
 * Reusable live physical-keyboard listener combining USB-MIDI (priority) and
 * raw Web Audio microphone pitch/chord detection with stability filtering.
 */
export function useLiveKeyboardListener({
  mode = "poly",
  enabled = true,
}: {
  mode?: LiveListenerMode;
  enabled?: boolean;
}) {
  const [micStatus, setMicStatus] = useState<MicStatus>("idle");
  const [midiStatus, setMidiStatus] = useState<MidiAccessStatus>("idle");
  const [midiDevices, setMidiDevices] = useState<string[]>([]);
  const [screenForced, setScreenForced] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rmsLevel, setRmsLevel] = useState(0);
  const [heldMidiNotes, setHeldMidiNotes] = useState<number[]>([]);

  const [liveNote, setLiveNote] = useState<LiveNoteDetection | null>(null);
  const [candidateNote, setCandidateNote] = useState<LiveNoteDetection | null>(
    null,
  );
  const [liveChord, setLiveChord] = useState<LiveChordDetection | null>(null);
  const [candidateChord, setCandidateChord] =
    useState<LiveChordDetection | null>(null);

  const modeRef = useRef(mode);
  modeRef.current = mode;
  const enabledRef = useRef(enabled);
  enabledRef.current = enabled;
  const screenForcedRef = useRef(screenForced);
  screenForcedRef.current = screenForced;
  const midiConnectedRef = useRef(false);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const sourceNodeRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const rafRef = useRef<number | null>(null);

  const midiAccessRef = useRef<MIDIAccess | null>(null);
  const midiHeldRef = useRef<Set<number>>(new Set());

  const stableRef = useRef<{
    key: string | null;
    firstSeenAt: number;
    frames: number;
    lastSoundAt: number;
    lastAnalysisAt: number;
    lastRmsAt: number;
  }>({
    key: null,
    firstSeenAt: 0,
    frames: 0,
    lastSoundAt: 0,
    lastAnalysisAt: 0,
    lastRmsAt: 0,
  });

  const resetDetection = useCallback(() => {
    stableRef.current.key = null;
    stableRef.current.firstSeenAt = 0;
    stableRef.current.frames = 0;
    setCandidateNote(null);
    setLiveNote(null);
    setCandidateChord(null);
    setLiveChord(null);
  }, []);

  const stopMic = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (sourceNodeRef.current) {
      try {
        sourceNodeRef.current.disconnect();
      } catch {
        // Ignore disconnect errors on torn-down graphs.
      }
      sourceNodeRef.current = null;
    }
    analyserRef.current = null;
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (audioCtxRef.current) {
      const ctx = audioCtxRef.current;
      audioCtxRef.current = null;
      void ctx.close().catch(() => {});
    }
    setRmsLevel(0);
    setMicStatus((prev) => (prev === "listening" || prev === "requesting" ? "idle" : prev));
    resetDetection();
  }, [resetDetection]);

  // USB-MIDI detection (auto-detects supported browsers; gracefully degrades on iOS Safari).
  useEffect(() => {
    if (typeof navigator === "undefined" || !("requestMIDIAccess" in navigator)) {
      setMidiStatus("unsupported");
      return;
    }
    if (!enabled) return;

    let cancelled = false;

    const handleMidiState = (access: MIDIAccess) => {
      if (cancelled) return;
      const names: string[] = [];
      for (const input of access.inputs.values()) {
        names.push(input.name?.trim() || "Teclado MIDI");
        input.onmidimessage = (event: MIDIMessageEvent) => {
          if (!enabledRef.current || screenForcedRef.current) return;
          const data = event.data;
          if (!data || data.length < 3) return;
          const command = data[0] & 0xf0;
          const midi = data[1];
          const velocity = data[2];

          if (command === 0x90 && velocity > 0) {
            midiHeldRef.current.add(midi);
          } else if (command === 0x80 || (command === 0x90 && velocity === 0)) {
            midiHeldRef.current.delete(midi);
          } else if (command === 0xb0 && (midi === 120 || midi === 123)) {
            midiHeldRef.current.clear();
          } else {
            return;
          }

          const held = Array.from(midiHeldRef.current).sort((a, b) => a - b);
          setHeldMidiNotes(held);

          if (modeRef.current === "mono") {
            if (command === 0x90 && velocity > 0) {
              const freq = Math.round(440 * Math.pow(2, (midi - 69) / 12) * 10) / 10;
              const det: LiveNoteDetection = {
                midi,
                noteName: midiToName(midi),
                frequency: freq,
                confidence: 1,
              };
              setCandidateNote(det);
              setLiveNote(det);
            } else if (held.length === 0) {
              setCandidateNote(null);
              setLiveNote(null);
            }
          } else {
            const chord = matchMidiChord(held);
            setCandidateChord(chord);
            setLiveChord(chord);
          }
        };
      }
      midiConnectedRef.current = names.length > 0;
      setMidiDevices(names);
      setMidiStatus("ready");
    };

    const connectMidi = async () => {
      try {
        const access = await navigator.requestMIDIAccess({ sysex: false });
        if (cancelled) return;
        midiAccessRef.current = access;
        access.onstatechange = () => {
          midiHeldRef.current.clear();
          setHeldMidiNotes([]);
          handleMidiState(access);
        };
        handleMidiState(access);
      } catch {
        if (!cancelled) setMidiStatus("denied");
      }
    };

    // Wait for first pointer/key gesture before prompting MIDI access if not yet granted.
    const trigger = () => void connectMidi();
    window.addEventListener("pointerdown", trigger, { once: true, capture: true });
    window.addEventListener("keydown", trigger, { once: true, capture: true });

    return () => {
      cancelled = true;
      window.removeEventListener("pointerdown", trigger, true);
      window.removeEventListener("keydown", trigger, true);
      const access = midiAccessRef.current;
      if (access) {
        access.onstatechange = null;
        for (const input of access.inputs.values()) {
          input.onmidimessage = null;
        }
      }
      midiHeldRef.current.clear();
      midiConnectedRef.current = false;
    };
  }, [enabled]);

  const startMic = useCallback(async () => {
    setScreenForced(false);
    setError(null);

    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {
      setMicStatus("error");
      setError("Este navegador no permite acceso al micrófono.");
      return;
    }

    stopMic();
    setMicStatus("requesting");

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
          channelCount: 1,
        },
      });
      streamRef.current = stream;

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      const ctx = new AudioCtx();
      if (ctx.state === "suspended") {
        await ctx.resume();
      }
      audioCtxRef.current = ctx;

      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 8192;
      analyser.smoothingTimeConstant = 0.22;
      source.connect(analyser);

      sourceNodeRef.current = source;
      analyserRef.current = analyser;

      const timeData = new Float32Array(analyser.fftSize);
      const freqData = new Float32Array(analyser.frequencyBinCount);
      setMicStatus("listening");

      const tick = () => {
        if (!analyserRef.current || !audioCtxRef.current || !enabledRef.current) {
          return;
        }

        const nowMs = performance.now();
        if (nowMs - stableRef.current.lastAnalysisAt < ANALYSIS_INTERVAL_MS) {
          rafRef.current = requestAnimationFrame(tick);
          return;
        }
        stableRef.current.lastAnalysisAt = nowMs;

        // If USB-MIDI is actively connected, keep MIDI priority and pause mic matching.
        if (midiConnectedRef.current || screenForcedRef.current) {
          rafRef.current = requestAnimationFrame(tick);
          return;
        }

        const currentAnalyser = analyserRef.current;
        const currentCtx = audioCtxRef.current;
        currentAnalyser.getFloatTimeDomainData(timeData);
        const rms = computeRms(timeData);

        if (nowMs - stableRef.current.lastRmsAt > 90) {
          stableRef.current.lastRmsAt = nowMs;
          setRmsLevel(Math.min(1, rms * 12));
        }

        if (rms < RMS_THRESHOLD) {
          if (
            stableRef.current.lastSoundAt > 0 &&
            nowMs - stableRef.current.lastSoundAt >= SILENCE_RESET_MS
          ) {
            resetDetection();
          }
          rafRef.current = requestAnimationFrame(tick);
          return;
        }

        stableRef.current.lastSoundAt = nowMs;

        if (modeRef.current === "mono") {
          const detected = detectPitchYIN(timeData, currentCtx.sampleRate);
          if (detected) {
            setCandidateNote(detected);
            const key = `note:${detected.midi}`;
            if (stableRef.current.key === key) {
              stableRef.current.frames += 1;
              if (
                stableRef.current.frames >= STABILITY_MIN_FRAMES &&
                nowMs - stableRef.current.firstSeenAt >= STABILITY_MIN_MS
              ) {
                setLiveNote(detected);
              }
            } else {
              stableRef.current.key = key;
              stableRef.current.firstSeenAt = nowMs;
              stableRef.current.frames = 1;
            }
          }
        } else {
          currentAnalyser.getFloatFrequencyData(freqData);
          const detected = detectChordChromagram(
            freqData,
            currentCtx.sampleRate,
            currentAnalyser.fftSize,
          );
          if (detected) {
            setCandidateChord(detected);
            const key = `chord:${detected.rootPc}:${detected.quality}`;
            if (stableRef.current.key === key) {
              stableRef.current.frames += 1;
              if (
                stableRef.current.frames >= STABILITY_MIN_FRAMES &&
                nowMs - stableRef.current.firstSeenAt >= STABILITY_MIN_MS
              ) {
                setLiveChord(detected);
              }
            } else {
              stableRef.current.key = key;
              stableRef.current.firstSeenAt = nowMs;
              stableRef.current.frames = 1;
            }
          }
        }

        rafRef.current = requestAnimationFrame(tick);
      };

      rafRef.current = requestAnimationFrame(tick);
    } catch (err) {
      stopMic();
      const name = err instanceof Error ? err.name : "";
      if (name === "NotAllowedError" || name === "PermissionDeniedError") {
        setMicStatus("denied");
        setError(
          "Permiso de micrófono denegado. Usa el piano en pantalla o habilita el micrófono.",
        );
      } else {
        setMicStatus("error");
        setError("No se pudo abrir el micrófono en este dispositivo.");
      }
    }
  }, [resetDetection, stopMic]);

  const setScreenMode = useCallback(() => {
    setScreenForced(true);
    stopMic();
  }, [stopMic]);

  useEffect(() => {
    if (!enabled) stopMic();
  }, [enabled, stopMic]);

  useEffect(() => {
    return () => {
      stopMic();
    };
  }, [stopMic]);

  const inputSource: LiveInputSource = screenForced
    ? "screen"
    : midiDevices.length > 0
      ? "midi"
      : micStatus === "listening"
        ? "mic"
        : "screen";

  return {
    inputSource,
    micStatus,
    midiStatus,
    midiDevices,
    isListening: inputSource === "midi" || micStatus === "listening",
    error,
    rmsLevel,
    heldMidiNotes,
    liveNote,
    candidateNote,
    liveChord,
    candidateChord,
    startMic,
    stopMic,
    setScreenMode,
    resetDetection,
  };
}
