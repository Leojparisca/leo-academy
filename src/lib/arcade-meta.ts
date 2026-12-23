"use client";

import { readBestRecord } from "@/lib/game-records";

export type ArcadeGameKey =
  | "teclas-fuego"
  | "eco-magico"
  | "pulso-neon"
  | "vibra-blitz";

export type CrownTierId = "none" | "bronce" | "plata" | "oro" | "diamante";

export type CrownTier = {
  id: CrownTierId;
  label: string;
  emoji: string;
  minScore: number;
  badgeClass: string;
};

const THRESHOLDS: Record<ArcadeGameKey, [number, number, number, number]> = {
  "teclas-fuego": [180, 450, 900, 1600],
  "eco-magico": [100, 260, 520, 900],
  "pulso-neon": [180, 450, 900, 1500],
  "vibra-blitz": [140, 300, 520, 800],
};

const TIER_META: Record<
  CrownTierId,
  { label: string; emoji: string; badgeClass: string }
> = {
  none: {
    label: "Sin corona",
    emoji: "🎯",
    badgeClass: "bg-[#F5F7FC] text-[#5B6B82]",
  },
  bronce: {
    label: "Bronce",
    emoji: "🥉",
    badgeClass: "bg-orange-100 text-orange-800",
  },
  plata: {
    label: "Plata",
    emoji: "🥈",
    badgeClass: "bg-slate-200 text-slate-800",
  },
  oro: {
    label: "Oro",
    emoji: "🥇",
    badgeClass: "bg-amber-100 text-amber-800",
  },
  diamante: {
    label: "Diamante",
    emoji: "💎",
    badgeClass: "bg-sky-100 text-sky-800",
  },
};

export function crownInfoForScore(gameId: ArcadeGameKey, score: number) {
  const [t1, t2, t3, t4] = THRESHOLDS[gameId];
  const tiers: CrownTier[] = [
    { id: "bronce", minScore: t1, ...TIER_META.bronce },
    { id: "plata", minScore: t2, ...TIER_META.plata },
    { id: "oro", minScore: t3, ...TIER_META.oro },
    { id: "diamante", minScore: t4, ...TIER_META.diamante },
  ];

  let current: CrownTier = { id: "none", minScore: 0, ...TIER_META.none };
  let next: CrownTier | null = tiers[0];
  let crownsEarned = 0;

  for (let i = 0; i < tiers.length; i += 1) {
    if (score >= tiers[i].minScore) {
      current = tiers[i];
      crownsEarned = i + 1;
      next = tiers[i + 1] ?? null;
    }
  }

  const floor = current.minScore;
  const ceiling = next ? next.minScore : t4;
  const pct = next
    ? Math.min(100, Math.max(0, Math.round(((score - floor) / (ceiling - floor)) * 100)))
    : 100;

  return { current, next, crownsEarned, pct };
}

export function countTotalCrowns(studentId: string | undefined | null): number {
  if (!studentId) return 0;
  const keys: ArcadeGameKey[] = [
    "teclas-fuego",
    "eco-magico",
    "pulso-neon",
    "vibra-blitz",
  ];
  let total = 0;
  for (const key of keys) {
    const rec = readBestRecord(studentId, key);
    if (rec) total += crownInfoForScore(key, rec.score).crownsEarned;
  }
  return total;
}

export function nearMissMessage(
  gameId: ArcadeGameKey,
  score: number,
  prevBestScore: number | null,
): string | null {
  if (score <= 0) return null;
  if (prevBestScore && score < prevBestScore) {
    const diff = prevBestScore - score;
    if (diff <= Math.max(120, Math.round(prevBestScore * 0.28))) {
      return `¡Casi! Te faltaron solo ${diff} pts para romper tu récord.`;
    }
  }
  const { next } = crownInfoForScore(gameId, score);
  if (next) {
    const diff = next.minScore - score;
    if (diff > 0) {
      return `Te faltaron ${diff} pts para ${next.emoji} Corona ${next.label}.`;
    }
  }
  return null;
}

/* -------------------------------------------------------------------------
   Daily Arcade Challenge (+80 XP bonus + daily streak)
   ------------------------------------------------------------------------- */

export type DailyChallenge = {
  id: string;
  gameId: ArcadeGameKey;
  openTab: "teclas" | "eco" | "pulso" | "vibra";
  title: string;
  targetScore: number;
  xpBonus: number;
};

const DAILY_POOL: Omit<DailyChallenge, "id">[] = [
  {
    gameId: "teclas-fuego",
    openTab: "teclas",
    title: "Consigue 350 pts en Teclas de Fuego",
    targetScore: 350,
    xpBonus: 80,
  },
  {
    gameId: "eco-magico",
    openTab: "eco",
    title: "Consigue 200 pts en Eco Mágico",
    targetScore: 200,
    xpBonus: 80,
  },
  {
    gameId: "pulso-neon",
    openTab: "pulso",
    title: "Consigue 320 pts en Pulso Neón",
    targetScore: 320,
    xpBonus: 80,
  },
  {
    gameId: "vibra-blitz",
    openTab: "vibra",
    title: "Consigue 240 pts en Vibra Blitz 30s",
    targetScore: 240,
    xpBonus: 80,
  },
];

function todayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getDailyArcadeChallenge(): DailyChallenge {
  const iso = todayIso();
  const dayNum = Math.floor(Date.now() / 86_400_000);
  const pick = DAILY_POOL[Math.abs(dayNum) % DAILY_POOL.length];
  return { ...pick, id: `${iso}:${pick.gameId}` };
}

type DailyStore = {
  lastDoneDate: string | null;
  streak: number;
};

const DAILY_KEY = "leo:arcade-daily-v1";

function readDailyStore(studentId: string | undefined | null): DailyStore {
  if (!studentId || typeof window === "undefined") {
    return { lastDoneDate: null, streak: 0 };
  }
  try {
    const raw = window.localStorage.getItem(`${DAILY_KEY}:${studentId}`);
    if (!raw) return { lastDoneDate: null, streak: 0 };
    const parsed = JSON.parse(raw) as Partial<DailyStore>;
    return {
      lastDoneDate: typeof parsed.lastDoneDate === "string" ? parsed.lastDoneDate : null,
      streak: typeof parsed.streak === "number" ? parsed.streak : 0,
    };
  } catch {
    return { lastDoneDate: null, streak: 0 };
  }
}

export function getDailyChallengeStatus(studentId: string | undefined | null) {
  const store = readDailyStore(studentId);
  const today = todayIso();
  return {
    doneToday: store.lastDoneDate === today,
    streak: store.streak,
  };
}

/**
 * Marks today's challenge done if `gameId` matches and `score >= targetScore`.
 * Returns `true` only on the first completion today so the caller awards XP once.
 */
export function tryCompleteDailyChallenge(
  studentId: string | undefined | null,
  gameId: ArcadeGameKey,
  score: number,
): DailyChallenge | null {
  if (!studentId || typeof window === "undefined") return null;
  const challenge = getDailyArcadeChallenge();
  if (challenge.gameId !== gameId || score < challenge.targetScore) return null;

  const store = readDailyStore(studentId);
  const today = todayIso();
  if (store.lastDoneDate === today) return null;

  const yesterday = new Date(Date.now() - 86_400_000);
  const yIso = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, "0")}-${String(yesterday.getDate()).padStart(2, "0")}`;
  const nextStreak = store.lastDoneDate === yIso ? store.streak + 1 : 1;

  try {
    window.localStorage.setItem(
      `${DAILY_KEY}:${studentId}`,
      JSON.stringify({ lastDoneDate: today, streak: nextStreak }),
    );
  } catch {
    /* Storage blocked: still return challenge so XP is awarded. */
  }
  return challenge;
}
