"use client";

import { motion } from "framer-motion";
import {
  ArrowLeft,
  CheckCircle2,
  Flame,
  Play,
  Trophy,
  Users,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useState } from "react";
import { GroupClass } from "@/components/games/group-class";
import { PulsoNeon } from "@/components/games/pulso-neon";
import { TeclasFuego } from "@/components/games/teclas-fuego";
import { useAcademy } from "@/components/providers/academy-provider";
import {
  countTotalCrowns,
  crownInfoForScore,
  getDailyArcadeChallenge,
  getDailyChallengeStatus,
  type ArcadeGameKey,
} from "@/lib/arcade-meta";
import {
  readBestRecord,
  subscribeGameRecords,
  type GameRecord,
} from "@/lib/game-records";
import { cn } from "@/lib/utils";

type GameId = "teclas" | "pulso";

const GAMES: Array<{
  id: GameId;
  recordId: ArcadeGameKey;
  title: string;
  tagline: string;
  features: string;
  gradient: string;
  glow: string;
  pillBg: string;
  icon: LucideIcon;
}> = [
  {
    id: "teclas",
    recordId: "teclas-fuego",
    title: "Teclas de Fuego",
    tagline: "Piano + banda en vivo reactiva a tu racha",
    features: "7 pistas · Overdrive · Precisión en vivo",
    gradient: "from-[#0B1224] via-[#101D3D] to-[#1D4ED8]",
    glow: "shadow-[0_18px_42px_rgba(37,99,235,0.28)]",
    pillBg: "bg-sky-400/20 text-sky-200 border-sky-400/30",
    icon: Flame,
  },
  {
    id: "pulso",
    recordId: "pulso-neon",
    title: "Pulso Neón",
    tagline: "Enciende batería, bajo y acordes con tu ritmo",
    features: "4 géneros · Capas dinámicas · 1 toque",
    gradient: "from-[#120B24] via-[#26124A] to-[#C2410C]",
    glow: "shadow-[0_18px_42px_rgba(234,88,12,0.24)]",
    pillBg: "bg-amber-400/20 text-amber-200 border-amber-400/30",
    icon: Zap,
  },
];

export function GamesHub() {
  const { activeStudent } = useAcademy();
  const [activeView, setActiveView] = useState<GameId | "group" | null>(null);
  const [records, setRecords] = useState<Record<string, GameRecord | null>>({});
  const [totalCrowns, setTotalCrowns] = useState(0);
  const [dailyStatus, setDailyStatus] = useState({ doneToday: false, streak: 0 });
  const daily = getDailyArcadeChallenge();

  useEffect(() => {
    const load = () => {
      const next: Record<string, GameRecord | null> = {};
      for (const game of GAMES) {
        next[game.recordId] = readBestRecord(activeStudent?.id, game.recordId);
      }
      setRecords(next);
      setTotalCrowns(countTotalCrowns(activeStudent?.id));
      setDailyStatus(getDailyChallengeStatus(activeStudent?.id));
    };
    load();
    return subscribeGameRecords(load);
  }, [activeStudent?.id, activeView]);

  useEffect(() => {
    const open = new URLSearchParams(window.location.search).get("open");
    if (open === "teclas" || open === "cascada") setActiveView("teclas");
    else if (open === "pulso" || open === "ritmo") setActiveView("pulso");
    else if (open === "group") setActiveView("group");
  }, []);

  const openView = (next: GameId | "group") => {
    setActiveView(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  if (activeView !== null) {
    const current = GAMES.find((g) => g.id === activeView);
    return (
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setActiveView(null)}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-white px-3.5 py-1.5 text-[12px] font-semibold text-[#0F172A] shadow-sm transition-colors hover:bg-[#F5F7FC]"
          >
            <ArrowLeft size={14} />
            Arcade
          </button>
          {current && (
            <span className="font-display text-[15px] font-bold text-[#0F172A]">
              {current.title}
            </span>
          )}
        </div>

        <motion.div
          key={activeView}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18 }}
        >
          {activeView === "group" && <GroupClass />}
          {activeView === "teclas" && <TeclasFuego />}
          {activeView === "pulso" && <PulsoNeon />}
        </motion.div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <header className="flex items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-[28px] font-bold leading-tight tracking-[-0.02em] text-[#0F172A]">
            Arcade Live
          </h1>
          <p className="mt-0.5 text-[13px] text-[#5B6B82]">
            Controla la banda en vivo. Gana coronas y desbloquea pistas.
          </p>
        </div>
        <span className="flex-none rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-[12px] font-bold text-amber-800">
          👑 {totalCrowns}/8
        </span>
      </header>

      {/* Daily Arcade Challenge */}
      <section className="rounded-3xl border border-[#0B0F19] bg-[#0B0F19] p-4 text-white shadow-[0_14px_34px_rgba(11,15,25,0.2)]">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-[#0B0F19]">
            <Flame size={11} />
            Reto del día · +{daily.xpBonus} XP
          </span>
          {dailyStatus.streak > 0 && (
            <span className="text-[11px] font-bold text-amber-300">
              🔥 {dailyStatus.streak} {dailyStatus.streak === 1 ? "día" : "días"}
            </span>
          )}
        </div>

        <div className="mt-2.5 flex items-center justify-between gap-3">
          <p className="font-display text-[15px] font-bold leading-snug">
            {daily.title}
          </p>
          {dailyStatus.doneToday ? (
            <span className="flex flex-none items-center gap-1 rounded-full bg-[#10B981] px-3 py-1.5 text-[12px] font-bold text-white">
              <CheckCircle2 size={14} />
              Listo
            </span>
          ) : (
            <button
              type="button"
              onClick={() => openView(daily.openTab === "pulso" ? "pulso" : "teclas")}
              className="flex-none rounded-full bg-white px-4 py-2 text-[12px] font-extrabold text-[#0B0F19] transition-transform active:scale-95"
            >
              Jugar reto
            </button>
          )}
        </div>
      </section>

      {/* 2 Flagship Pro Cards */}
      <section aria-label="Juegos principales" className="space-y-3.5">
        {GAMES.map((game) => {
          const Icon = game.icon;
          const rec = records[game.recordId];
          const crown = rec ? crownInfoForScore(game.recordId, rec.score) : null;
          return (
            <button
              key={game.id}
              type="button"
              onClick={() => openView(game.id)}
              className={cn(
                "group relative flex w-full flex-col overflow-hidden rounded-[28px] bg-gradient-to-br p-5 text-left text-white transition-transform active:scale-[0.985]",
                game.gradient,
                game.glow,
              )}
            >
              <div className="flex items-start justify-between gap-3">
                <span
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider",
                    game.pillBg,
                  )}
                >
                  <Icon size={12} />
                  {game.features}
                </span>

                <span className="grid h-10 w-10 flex-none place-items-center rounded-full bg-white text-[#0B0F19] shadow-lg transition-transform group-hover:scale-105">
                  <Play size={16} fill="currentColor" className="ml-0.5" />
                </span>
              </div>

              <h2 className="mt-4 font-display text-[24px] font-bold leading-none tracking-[-0.02em]">
                {game.title}
              </h2>
              <p className="mt-1.5 text-[13px] text-white/75">{game.tagline}</p>

              <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3">
                {rec && crown ? (
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-bold text-white">
                      {crown.current.emoji} {crown.current.label}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[12px] font-bold text-amber-300">
                      <Trophy size={12} />
                      {rec.score} pts
                    </span>
                  </div>
                ) : (
                  <span className="text-[11px] font-semibold text-white/60">
                    Sin récord todavía · Toca para estrenar
                  </span>
                )}
                <span className="text-[11px] font-bold uppercase tracking-wider text-white/80">
                  Entrar →
                </span>
              </div>
            </button>
          );
        })}
      </section>

      {/* Group Class Card */}
      <section className="rounded-3xl border border-[#DBEAFE] bg-gradient-to-b from-[#EAF1FF] to-[#FFFFFF] p-4 shadow-[0_8px_24px_rgba(15,23,42,0.05)]">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 flex-none place-items-center rounded-2xl bg-white text-[#2563EB] shadow-sm">
            <Users size={18} />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-[15px] font-bold leading-snug text-[#0F172A]">
              Clase en Grupo · Pasa el teléfono
            </h2>
            <p className="text-[12px] text-[#5B6B82]">
              Turnos rápidos de 2 a 5 alumnos en un solo celular.
            </p>
          </div>
          <button
            type="button"
            onClick={() => openView("group")}
            className="rounded-full bg-[#0B0F19] px-3.5 py-2 text-[12px] font-bold text-white"
          >
            Jugar
          </button>
        </div>
      </section>
    </div>
  );
}
