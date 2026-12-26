"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Check, Hand, Headphones, Play } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { starsForAccuracy, type RhythmDrill } from "@/data/curriculum";
import {
  CALIBRATION_CLICKS,
  readStoredRhythmCalibration,
  rhythmCompensation,
  saveAutoRhythmCalibration,
  useRhythmCalibration,
} from "@/lib/use-rhythm-calibration";
import { useAudioEngine } from "@/lib/use-audio-engine";
import { cn } from "@/lib/utils";

const BARS = 4;
/**
 * Asymmetric window: the residual bias after calibration is still late on
 * mobile and Bluetooth, so the late side keeps more margin than the early one.
 */
const EARLY_WINDOW = 0.16;
const LATE_WINDOW = 0.24;
/** Open tap capture slightly before beat 1 so early anticipation is never dropped. */
const PLAY_PRE_ROLL = 0.22;

type Phase = "idle" | "countin" | "listen" | "play";
type ExpectedHit = { time: number; judged: boolean };

type Feedback = { id: number; label: string; tone: "ok" | "soft" } | null;

/**
 * "Escucha y repite": the app plays one bar, the student answers it.
 * Four achieved bars fill the four progress circles and seal the lesson.
 */
export function RhythmCallResponse({
  drill,
  onComplete,
  onProgress,
}: {
  drill: RhythmDrill;
  onComplete: (stars: 1 | 2 | 3, accuracy: number) => void;
  onProgress?: (pct: number) => void;
}) {
  const audio = useAudioEngine();
  const audioRef = useRef(audio);
  audioRef.current = audio;

  const calibration = useRhythmCalibration({ bpm: drill.bpm });
  const calibrationRef = useRef(calibration);
  calibrationRef.current = calibration;

  const compensation = useMemo(
    () => rhythmCompensation(calibration.stored, calibration.latency),
    [calibration.stored, calibration.latency],
  );
  const compensationRef = useRef(compensation);
  compensationRef.current = compensation;

  const practiceRef = useRef(calibration.practiceMode);
  practiceRef.current = calibration.practiceMode;

  const [slowdown, setSlowdown] = useState(false);
  const beatsPerBar = drill.beatsPerBar ?? 4;
  const effectiveBpm = slowdown ? Math.max(56, Math.round(drill.bpm * 0.85)) : drill.bpm;
  const spb = 60 / effectiveBpm;

  const barHits = useMemo(() => {
    const inside = drill.hits
      .filter((hit) => hit.at >= 0 && hit.at < beatsPerBar)
      .sort((a, b) => a.at - b.at);
    return inside.length
      ? inside
      : ([
          { at: 0, hand: "left" },
          { at: 1, hand: "right" },
          { at: 2, hand: "left" },
          ...(beatsPerBar === 4 ? [{ at: 3, hand: "right" as const }] : []),
        ] as RhythmDrill["hits"]);
  }, [beatsPerBar, drill.hits]);

  // Deduplicate simultaneous hits (same `at`) for single-pad tapping while
  // keeping every voice in `barHits` for audio playback.
  const uniqueHitTimes = useMemo(() => {
    const times: number[] = [];
    for (const hit of barHits) {
      if (times.length === 0 || Math.abs(hit.at - times[times.length - 1]) > 0.02) {
        times.push(hit.at);
      }
    }
    return times;
  }, [barHits]);

  const minHitGapSeconds = useMemo(() => {
    if (uniqueHitTimes.length < 2) return spb;
    let minGap: number = beatsPerBar;
    for (let i = 1; i < uniqueHitTimes.length; i += 1) {
      minGap = Math.min(minGap, uniqueHitTimes[i] - uniqueHitTimes[i - 1]);
    }
    return Math.max(0.18, minGap * spb);
  }, [beatsPerBar, uniqueHitTimes, spb]);

  const earlyWindow = Math.min(EARLY_WINDOW, minHitGapSeconds * 0.48);
  const lateWindow = Math.min(LATE_WINDOW, minHitGapSeconds * 0.68);
  const earlyWindowRef = useRef(earlyWindow);
  earlyWindowRef.current = earlyWindow;
  const lateWindowRef = useRef(lateWindow);
  lateWindowRef.current = lateWindow;

  const [phase, setPhase] = useState<Phase>("idle");
  const [bar, setBar] = useState(0);
  const [lit, setLit] = useState<boolean[]>([false, false, false, false]);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [beat, setBeat] = useState(0);
  const [pulse, setPulse] = useState(0);
  const [tapFlash, setTapFlash] = useState(0);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [timingBias, setTimingBias] = useState<"early" | "center" | "late" | null>(null);
  const [activeListenHit, setActiveListenHit] = useState<number>(-1);
  const [hitStates, setHitStates] = useState<boolean[]>([]);

  const phaseRef = useRef<Phase>("idle");
  const canTapRef = useRef(false);
  const timers = useRef<number[]>([]);
  const rafRef = useRef<number | null>(null);
  const feedbackTimer = useRef<number | null>(null);
  const expectedRef = useRef<ExpectedHit[]>([]);
  const barDeltasRef = useRef<number[]>([]);
  const rawDeltasRef = useRef<number[]>([]);
  const qualityRef = useRef(0);
  const accuraciesRef = useRef<number[]>([]);
  const missedBarsRef = useRef(0);
  const completedRef = useRef(false);
  const runBarRef = useRef<(index: number) => void>(() => undefined);
  const finishBarRef = useRef<(index: number) => void>(() => undefined);
  const tapRef = useRef<() => void>(() => undefined);

  const clearTimers = useCallback(() => {
    timers.current.forEach((id) => window.clearTimeout(id));
    timers.current = [];
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const after = (ms: number, fn: () => void) => {
    const id = window.setTimeout(fn, ms);
    timers.current.push(id);
    return id;
  };

  const showFeedback = (label: string, tone: "ok" | "soft" = "ok") => {
    setFeedback({ id: Date.now(), label, tone });
    if (feedbackTimer.current) window.clearTimeout(feedbackTimer.current);
    feedbackTimer.current = window.setTimeout(() => setFeedback(null), 780);
  };

  const finishBar = (index: number) => {
    if (completedRef.current) return;
    canTapRef.current = false;

    // Silent auto-compensation: if the student tapped steadily with a
    // consistent +50ms..+320ms delay (common on mobile/Bluetooth), adjust the
    // session offset for the next bar even if taps missed the strict window.
    const deltas = barDeltasRef.current.length >= 2 ? barDeltasRef.current : rawDeltasRef.current;
    if (deltas.length >= 2) {
      const mean = deltas.reduce((sum, d) => sum + d, 0) / deltas.length;
      const variance =
        deltas.reduce((sum, d) => sum + (d - mean) ** 2, 0) / deltas.length;
      const stdDev = Math.sqrt(variance);
      if (stdDev <= 0.075 && mean >= 0.05 && mean <= 0.32) {
        const nextOffset = compensationRef.current.seconds + mean;
        compensationRef.current = {
          seconds: nextOffset,
          source: "calibration",
        };
        if (!readStoredRhythmCalibration()) {
          saveAutoRhythmCalibration(nextOffset, stdDev, deltas.length);
        }
      }
    }

    // Practice mode: no grade, no retry loop. The bar simply moves on so the
    // student keeps the pulse without being judged by a device we could not
    // measure.
    if (practiceRef.current) {
      setLit((previous) => {
        const next = [...previous];
        next[index] = true;
        return next;
      });
      onProgress?.(Math.round(((index + 1) / BARS) * 100));
      if (index === BARS - 1) {
        completedRef.current = true;
        clearTimers();
        setPhase("idle");
        phaseRef.current = "idle";
        showFeedback("¡Práctica completada!", "ok");
        after(850, () => onComplete(1, 70));
        return;
      }
      showFeedback("Sigue el pulso", "soft");
      after(900, () => runBarRef.current(index + 1));
      return;
    }

    const expected = expectedRef.current;
    const total = Math.max(1, expected.length);
    const judged = expected.filter((hit) => hit.judged).length;
    const barAccuracy = Math.round(qualityRef.current / total);
    const achieved = judged >= Math.ceil(total * 0.7) && barAccuracy >= 62;

    if (!achieved) {
      missedBarsRef.current += 1;
      if (missedBarsRef.current >= 2 && !slowdown) {
        setSlowdown(true);
        showFeedback("Vamos un poco más despacio.", "soft");
      } else {
        showFeedback("Casi. Escucha otra vez.", "soft");
      }
      after(1400, () => runBarRef.current(index));
      return;
    }
    missedBarsRef.current = 0;

    accuraciesRef.current.push(Math.min(100, Math.max(60, barAccuracy)));
    setLit((previous) => {
      const next = [...previous];
      next[index] = true;
      return next;
    });
    onProgress?.(Math.round(((index + 1) / BARS) * 100));

    if (index === BARS - 1) {
      completedRef.current = true;
      showFeedback("¡Lección completa!", "ok");
      after(0, () => audioRef.current.playNote(72, 0.34, 0.75));
      after(150, () => audioRef.current.playNote(76, 0.4, 0.75));
      after(300, () => audioRef.current.playNote(79, 0.75, 0.75));
      after(1150, () => {
        const values = accuraciesRef.current;
        const final = Math.round(
          values.reduce((sum, value) => sum + value, 0) /
            Math.max(1, values.length),
        );
        onComplete(starsForAccuracy(final), final);
      });
      return;
    }

    showFeedback("¡Compás logrado!", "ok");
    audioRef.current.playNote(76, 0.32, 0.7);
    after(1200, () => runBarRef.current(index + 1));
  };

  const runBar = (index: number) => {
    clearTimers();
    barDeltasRef.current = [];
    rawDeltasRef.current = [];
    canTapRef.current = false;
    setBar(index);
    setCountdown(null);
    setFeedback(null);
    setTimingBias(null);
    setActiveListenHit(-1);
    setHitStates(uniqueHitTimes.map(() => false));
    setPhase("countin");
    phaseRef.current = "countin";

    const origin = audioRef.current.now();
    const startAt = origin + 0.32;
    /** Milliseconds from "now" to an audio-clock position. */
    const at = (seconds: number) =>
      Math.max(0, (startAt + seconds - origin) * 1000);
    const listenStart = startAt + beatsPerBar * spb;
    const turnStart = listenStart + beatsPerBar * spb;

    // Schedule all audio on the Web Audio clock (6/8 marks primary accent on 1, secondary on 4).
    for (let count = 0; count < beatsPerBar; count += 1) {
      const clickKind = beatsPerBar === 6 && count === 3 ? "woodblock" : "click";
      audioRef.current.playPercussion(clickKind, {
        when: startAt + count * spb,
        accent: count === 0,
      });
      audioRef.current.playPercussion(clickKind, {
        when: listenStart + count * spb,
        accent: count === 0,
      });
      audioRef.current.playPercussion(clickKind, {
        when: turnStart + count * spb,
        accent: count === 0,
      });
    }
    barHits.forEach((hit) => {
      audioRef.current.playPercussion(
        hit.hand === "left" ? "kick" : "snare",
        { when: listenStart + hit.at * spb, accent: hit.at === 0 },
      );
    });

    expectedRef.current = uniqueHitTimes.map((hitAt) => ({
      time: turnStart + hitAt * spb,
      judged: false,
    }));
    qualityRef.current = 0;

    const countPhaseSec = beatsPerBar * spb;
    const listenPhaseSec = 2 * beatsPerBar * spb;
    const barEndSec = 3 * beatsPerBar * spb;

    // Sync visual pulse lights directly to `audio.now() - startAt` via rAF.
    let lastPhase: Phase = "countin";
    let lastBeat = -1;
    let lastListenHit = -1;
    let playedBacking = false;
    const tickVisuals = () => {
      const elapsed = audioRef.current.now() - startAt;
      if (elapsed >= barEndSec + 0.36) {
        canTapRef.current = false;
        rafRef.current = null;
        return;
      }
      // Unlock tap capture PLAY_PRE_ROLL seconds before beat 1 so anticipating
      // beat 1 (or React render lag) never drops the first hit.
      canTapRef.current = elapsed >= listenPhaseSec - PLAY_PRE_ROLL;
      if (elapsed >= 0) {
        const nextPhase: Phase =
          elapsed < countPhaseSec
            ? "countin"
            : elapsed < listenPhaseSec
              ? "listen"
              : "play";
        const phaseOffset =
          nextPhase === "countin"
            ? 0
            : nextPhase === "listen"
              ? countPhaseSec
              : listenPhaseSec;
        const nextBeat = Math.min(
          beatsPerBar - 1,
          Math.max(0, Math.floor((elapsed - phaseOffset) / spb)),
        );

        if (nextPhase === "listen") {
          const listenBeat = (elapsed - countPhaseSec) / spb;
          let currentHit = -1;
          for (let i = 0; i < uniqueHitTimes.length; i += 1) {
            if (listenBeat >= uniqueHitTimes[i] - 0.04) currentHit = i;
          }
          if (currentHit !== lastListenHit) {
            lastListenHit = currentHit;
            setActiveListenHit(currentHit);
          }
        } else if (lastListenHit !== -1) {
          lastListenHit = -1;
          setActiveListenHit(-1);
        }

        if (nextPhase !== lastPhase) {
          lastPhase = nextPhase;
          phaseRef.current = nextPhase;
          setPhase(nextPhase);
          if (nextPhase !== "countin") setCountdown(null);
          if (nextPhase === "play" && index === BARS - 1 && !playedBacking) {
            playedBacking = true;
            audioRef.current.playChord([60, 64, 67, 72], beatsPerBar * spb, 0.52);
          }
        }
        if (nextBeat !== lastBeat) {
          lastBeat = nextBeat;
          setBeat(nextBeat);
          setPulse((value) => value + 1);
          if (nextPhase === "countin") setCountdown(nextBeat + 1);
        }
      }
      rafRef.current = requestAnimationFrame(tickVisuals);
    };
    rafRef.current = requestAnimationFrame(tickVisuals);

    after(at(barEndSec + 0.42), () => finishBarRef.current(index));
  };

  const tap = () => {
    if (!canTapRef.current || completedRef.current) return;
    audioRef.current.unlock();
    audioRef.current.playPercussion("woodblock");
    setTapFlash((value) => value + 1);

    if (practiceRef.current) {
      showFeedback("Práctica: sigue el pulso", "soft");
      return;
    }

    const now = audioRef.current.now();
    // Remove the device's systematic lateness before judging. The calibrated
    // offset already contains the route latency; the browser's declared value
    // is only used when this device was never calibrated.
    const adjusted = now - compensationRef.current.seconds;
    const earlyWin = earlyWindowRef.current;
    const lateWin = lateWindowRef.current;
    let best: ExpectedHit | null = null;
    let bestIndex = -1;
    let bestDelta = 0;
    let bestDistance = Number.POSITIVE_INFINITY;
    let nearestRawDelta: number | null = null;
    let nearestRawDistance = Number.POSITIVE_INFINITY;
    for (let i = 0; i < expectedRef.current.length; i += 1) {
      const hit = expectedRef.current[i];
      if (hit.judged) continue;
      const delta = adjusted - hit.time;
      const distance = Math.abs(delta);
      if (delta >= -earlyWin && delta <= 0.38 && distance < nearestRawDistance) {
        nearestRawDelta = delta;
        nearestRawDistance = distance;
      }
      if (delta < -earlyWin || delta > lateWin) continue;
      if (distance < bestDistance) {
        best = hit;
        bestIndex = i;
        bestDelta = delta;
        bestDistance = distance;
      }
    }

    if (!best) {
      if (nearestRawDelta !== null) rawDeltasRef.current.push(nearestRawDelta);
      return;
    }
    best.judged = true;
    if (bestIndex >= 0) {
      setHitStates((prev) => {
        const next = [...prev];
        next[bestIndex] = true;
        return next;
      });
    }
    barDeltasRef.current.push(bestDelta);
    const window = bestDelta < 0 ? earlyWin : lateWin;
    qualityRef.current += 100 - Math.min(1, bestDistance / window) * 30;

    setTimingBias(
      bestDistance < 0.07 ? "center" : bestDelta < 0 ? "early" : "late",
    );
    showFeedback(
      bestDistance < 0.07
        ? "¡En el pulso!"
        : bestDelta < 0
          ? "Un poco temprano"
          : "Un poco tarde",
      bestDistance < 0.13 ? "ok" : "soft",
    );
  };

  const start = () => {
    if (!audioRef.current.unlock()) {
      showFeedback("Tu navegador no permite audio aquí.", "soft");
      return;
    }
    clearTimers();
    completedRef.current = false;
    accuraciesRef.current = [];
    qualityRef.current = 0;
    expectedRef.current = [];
    // Re-read the device offset: another tab may have calibrated meanwhile.
    compensationRef.current = rhythmCompensation(
      readStoredRhythmCalibration(),
      audioRef.current.getLatency(),
    );
    setLit([false, false, false, false]);
    onProgress?.(0);
    setBar(0);
    setFeedback(null);
    runBarRef.current(0);
  };

  runBarRef.current = runBar;
  finishBarRef.current = finishBar;
  tapRef.current = tap;

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat) return;
      if (event.code !== "Space" && event.key !== "Enter") return;
      // A focused button keeps its native activation (calibrate, start,
      // cancel). Only the two pads are driven by this shortcut.
      const target = event.target as HTMLElement | null;
      const button = target?.closest("button");
      if (button) {
        const label = button.getAttribute("aria-label") ?? "";
        const isPad =
          label === "Tocar el ritmo" || label === "Tocar el clic de calibración";
        if (!isPad) return;
      }
      event.preventDefault();
      const current = calibrationRef.current;
      if (current.status === "listening") {
        current.tap();
        return;
      }
      tapRef.current();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    return () => {
      clearTimers();
      if (feedbackTimer.current) window.clearTimeout(feedbackTimer.current);
      audioRef.current.releaseAll();
    };
  }, [clearTimers]);

  const [showCalibration, setShowCalibration] = useState(false);
  const litCount = lit.filter(Boolean).length;
  const listening = phase === "listen";
  const yourTurn = phase === "play";

  return (
    <div className="flex flex-col items-center space-y-6 pt-2">
      {/* 1 centered brief instruction */}
      <div className="text-center">
        {slowdown && (
          <p className="mb-1 text-[11px] font-semibold text-[#2563EB]">
            Tempo adaptado: {effectiveBpm} BPM
          </p>
        )}
        <p className="max-w-[280px] font-display text-[20px] font-bold leading-snug text-[#0F172A]">
          {phase === "idle"
            ? "Escucha el pulso y repite tocando el pad."
            : phase === "countin"
              ? "Prepárate para entrar."
              : listening
                ? "Escucha el patrón…"
                : bar === BARS - 1
                  ? "¡Último compás con música!"
                  : "Tu turno: toca el pulso"}
        </p>
      </div>

      {/* Live timing meter: Temprano · En el pulso · Tarde */}
      {yourTurn && (
        <div className="flex items-center gap-2 rounded-full border border-[#E2E8F0] bg-white px-3 py-1 text-[11px] font-semibold">
          <span className={timingBias === "early" ? "text-amber-600" : "text-[#94A3B8]"}>
            Temprano
          </span>
          <span className={timingBias === "center" ? "text-[#10B981]" : "text-[#94A3B8]"}>
            ● En el pulso
          </span>
          <span className={timingBias === "late" ? "text-amber-600" : "text-[#94A3B8]"}>
            Tarde
          </span>
        </div>
      )}

      {/* Progress dots for the 4 bars */}
      <div className="flex items-center gap-2.5" aria-label={`${litCount} de ${BARS} compases`}>
        {lit.map((on, index) => (
          <span
            key={index}
            className={cn(
              "grid h-9 w-9 place-items-center rounded-full border text-[12px] font-bold transition-all duration-200",
              on
                ? "border-[#10B981] bg-[#10B981] text-white"
                : index === bar && phase !== "idle"
                  ? "border-[#2563EB] bg-[#EAF1FF] text-[#2563EB]"
                  : "border-[#E2E8F0] bg-white text-[#5B6B82]",
            )}
          >
            {on ? <Check size={14} strokeWidth={2.8} /> : index + 1}
          </span>
        ))}
      </div>

      {/* Clear beat indicator (1..3 for 3/4, 1..4 for 4/4, or 1-2-3 · 4-5-6 for 6/8) */}
      <div
        className={cn(
          "flex items-center justify-center pt-2 pb-1",
          beatsPerBar === 6 ? "gap-1.5" : "gap-4",
        )}
      >
        {Array.from({ length: beatsPerBar }, (_, i) => i + 1).map((num, index) => {
          const activeBeat = phase !== "idle" && beat === index;
          const hasOn = uniqueHitTimes.some((t) => Math.abs(t - index) < 0.08);
          const hasOff = uniqueHitTimes.some(
            (t) => t > index + 0.15 && t < index + 0.92,
          );
          const glyph =
            hasOn && hasOff
              ? "♫"
              : hasOn
                ? "♩"
                : hasOff
                  ? "𝄽♪"
                  : "𝄽";
          const isSecondaryAccent = beatsPerBar === 6 && num === 4;
          return (
            <div key={num} className="flex items-center">
              {beatsPerBar === 6 && num === 4 && (
                <span className="mx-1 text-[16px] font-bold text-[#94A3B8]" aria-hidden>
                  ·
                </span>
              )}
              <div className="flex flex-col items-center gap-1">
                <span
                  className={cn(
                    "text-[15px] leading-none font-semibold",
                    !hasOn && !hasOff ? "text-[#94A3B8]" : "text-[#2563EB]",
                  )}
                  aria-hidden
                >
                  {glyph}
                </span>
                <motion.span
                  animate={activeBeat ? { scale: 1.12 } : { scale: 1 }}
                  transition={{ duration: 0.14 }}
                  className={cn(
                    "grid place-items-center rounded-full border font-bold tabular-nums transition-colors",
                    beatsPerBar === 6
                      ? "h-10 w-10 text-[16px]"
                      : "h-14 w-14 text-[20px]",
                    activeBeat
                      ? yourTurn
                        ? "border-[#0B0F19] bg-[#0B0F19] text-white"
                        : "border-[#2563EB] bg-[#2563EB] text-white"
                      : !hasOn && !hasOff
                        ? "border-dashed border-[#CBD5E1] bg-[#F8FAFC] text-[#94A3B8]"
                        : isSecondaryAccent
                          ? "border-[#BFDBFE] bg-[#EAF1FF] text-[#2563EB]"
                          : "border-[#E2E8F0] bg-white text-[#5B6B82]",
                  )}
                >
                  {num}
                </motion.span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Pattern hit guide: shows every expected hit (e.g. 8 eighth notes in Level 2) */}
      <div
        className="flex flex-wrap items-center justify-center gap-2 pb-2"
        aria-label={`Patrón de ${uniqueHitTimes.length} golpes`}
      >
        {uniqueHitTimes.map((hitAt, index) => {
          const isDownbeat = Math.abs(hitAt - Math.round(hitAt)) < 0.05;
          const isLitListen = listening && activeListenHit >= index;
          const isHitPlay = yourTurn && hitStates[index];
          return (
            <span
              key={`${hitAt}-${index}`}
              className={cn(
                "rounded-full transition-all duration-100",
                isDownbeat ? "h-3.5 w-3.5" : "h-2.5 w-2.5",
                isHitPlay
                  ? "scale-110 bg-[#10B981]"
                  : isLitListen
                    ? "scale-110 bg-[#2563EB]"
                    : "bg-[#CBD5E1]",
              )}
            />
          );
        })}
      </div>

      {/* Large tactile pad using onPointerDown (never disabled during pre-roll so beat 1 is never dropped) */}
      {phase === "idle" ? (
        <button
          type="button"
          onPointerDown={(event) => {
            event.preventDefault();
            start();
          }}
          disabled={calibration.status === "listening"}
          className="neu-button neu-button--primary h-14 w-full max-w-[320px] text-[15px] disabled:opacity-50"
        >
          <Play size={16} fill="currentColor" />
          {calibration.practiceMode ? "Empezar práctica" : "Empezar"}
        </button>
      ) : (
        <button
          type="button"
          onPointerDown={(event) => {
            event.preventDefault();
            tap();
          }}
          aria-label="Tocar el ritmo"
          className={cn(
            "flex min-h-[168px] w-full touch-none select-none flex-col items-center justify-center gap-2 rounded-3xl border transition-all duration-150",
            yourTurn
              ? "border-[#0B0F19] bg-[#0B0F19] text-white shadow-[0_14px_32px_rgba(11,15,25,0.22)] active:scale-[0.985]"
              : "border-[#E2E8F0] bg-white/70 text-[#5B6B82] opacity-55",
          )}
        >
          <motion.span
            key={tapFlash}
            initial={tapFlash ? { scale: 0.88 } : false}
            animate={{ scale: 1 }}
            transition={{ duration: 0.12 }}
            className={cn(
              "grid h-12 w-12 place-items-center rounded-full",
              yourTurn ? "bg-white/15 text-white" : "bg-[#F5F7FC] text-[#5B6B82]",
            )}
          >
            <Hand size={22} strokeWidth={1.7} />
          </motion.span>
          <span className="text-[16px] font-bold">
            {yourTurn
              ? uniqueHitTimes.length > 4
                ? `Tu turno · ${uniqueHitTimes.length} golpes`
                : "Tu turno · Toca aquí"
              : "Escucha…"}
          </span>
        </button>
      )}

      {/* Discreet calibration link at the bottom */}
      {phase === "idle" && (
        <div className="w-full pt-2 text-center">
          <button
            type="button"
            onClick={() => setShowCalibration((value) => !value)}
            className="text-[12px] font-medium text-[#5B6B82] underline-offset-4 hover:text-[#0F172A] hover:underline"
          >
            Calibrar latencia
          </button>

          {showCalibration && (
            <div className="mt-3 rounded-3xl border border-[#E2E8F0] bg-white p-4 text-left shadow-[0_10px_30px_rgba(15,23,42,0.06)]">
              <p className="text-[12px] text-[#5B6B82]">{calibration.message}</p>
              {calibration.status === "listening" ? (
                <div className="mt-3 space-y-2.5">
                  <div className="flex items-center gap-1.5">
                    {Array.from({ length: CALIBRATION_CLICKS }, (_, index) => (
                      <span
                        key={index}
                        className={cn(
                          "h-1.5 flex-1 rounded-full transition-colors",
                          index < calibration.taps.length
                            ? "bg-[#2563EB]"
                            : "bg-[#E2E8F0]",
                        )}
                      />
                    ))}
                  </div>
                  <button
                    type="button"
                    onPointerDown={(event) => {
                      event.preventDefault();
                      calibration.tap();
                    }}
                    aria-label="Tocar el clic de calibración"
                    className="flex min-h-[72px] w-full touch-none select-none items-center justify-center gap-2 rounded-2xl bg-[#0B0F19] text-[13px] font-bold text-white"
                  >
                    <Hand size={16} />
                    TOCA CON EL CLIC
                  </button>
                  <button
                    type="button"
                    onClick={calibration.cancel}
                    className="w-full text-[12px] font-medium text-[#5B6B82]"
                  >
                    Cancelar
                  </button>
                </div>
              ) : (
                <div className="mt-3 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={calibration.start}
                    className="neu-button flex-1 text-[12px]"
                  >
                    {calibration.stored ? "Volver a calibrar" : "Calibrar (4 toques)"}
                  </button>
                  {calibration.stored && (
                    <button
                      type="button"
                      onClick={calibration.reset}
                      className="neu-button text-[12px] text-[#5B6B82]"
                    >
                      Restablecer
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <AnimatePresence>
        {feedback && (
          <motion.div
            key={feedback.id}
            initial={{ opacity: 0, y: 8, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.96 }}
            className="pointer-events-none fixed inset-x-0 bottom-10 z-[80] flex justify-center px-4"
          >
            <span
              className={cn(
                "rounded-full border px-4 py-2 text-[13px] font-bold shadow-lg",
                feedback.tone === "ok"
                  ? "border-[#10B981]/30 bg-white text-[#0F172A]"
                  : "border-amber-300 bg-amber-50 text-amber-900",
              )}
            >
              {feedback.label}
            </span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
