"use client";

import { motion } from "framer-motion";
import {
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  Flame,
  Sparkles,
  Trophy,
  Users,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useState } from "react";
import { EcoMagico } from "@/components/games/eco-magico";
import { GroupClass } from "@/components/games/group-class";
import { PulsoNeon } from "@/components/games/pulso-neon";
import { TeclasFuego } from "@/components/games/teclas-fuego";
import { VibraBlitz } from "@/components/games/vibra-blitz";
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

type GameId = "teclas" | "eco" | "pulso" | "vibra";

const GAMES: Array<{
  id: GameId;
  recordId: ArcadeGameKey;
  title: string;
  subtitle: string;
  badge: string;
  accent: string;
  iconBg: string;
  icon: LucideIcon;
}> = [
  {
    id: "teclas",
    recordId: "teclas-fuego",
    title: "Teclas de Fuego",
    subtitle: "Toca las fichas que caen y desbloquea canciones con coronas",
    badge: "Piano Tiles",
    accent: "from-[#EFF6FF] to-white border-[#BFDBFE]",
    iconBg: "bg-[#2563EB] text-white",
    icon: Flame,
  },
  {
    id: "eco",
    recordId: "eco-magico",
    title: "Eco Mágico",
    subtitle: "Repite la secuencia de luces y sonidos cada vez más larga",
    badge: "Memoria",
    accent: "from-[#ECFDF5] to-white border-[#A7F3D0]",
    iconBg: "bg-[#10B981] text-white",
    icon: Sparkles,
  },
  {
    id: "pulso",
    recordId: "pulso-neon",
    title: "Pulso Neón",
    subtitle: "Un solo toque justo cuando la luz cruza el aro",
    badge: "Reflejos",
    accent: "from-[#FFFBEB] to-white border-[#FDE68A]",
    iconBg: "bg-[#F59E0B] text-white",
    icon: Zap,
  },
  {
    id: "vibra",
    recordId: "vibra-blitz",
    title: "Vibra Blitz 30s",
    subtitle: "¿Suena alegre, triste o suspenso? Contrarreloj frenético",
    badge: "30 seg",
    accent: "from-[#FDF2F8] to-white border-[#FBCFE8]",
    iconBg: "bg-[#EC4899] text-white",
    icon: Trophy,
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
    else if (open === "eco" || open === "melodia") setActiveView("eco");
    else if (open === "pulso" || open === "ritmo") setActiveView("pulso");
    else if (open === "vibra" || open === "armonia") setActiveView("vibra");
    else if (open === "group") setActiveView("group");
  }, []);

  const openView = (next: GameId | "group") => {
    setActiveView(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  if (activeView !== null) {
    const current = GAMES.find((g) => g.id === activeView);
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setActiveView(null)}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-white px-3.5 py-2 text-[13px] font-semibold text-[#0F172A] shadow-sm transition-colors hover:bg-[#F5F7FC]"
          >
            <ArrowLeft size={15} />
            Juegos
          </button>
          {current && (
            <span className="font-display text-[15px] font-bold text-[#0F172A]">
              {current.title}
            </span>
          )}
        </div>

        <motion.div
          key={activeView}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
        >
          {activeView === "group" && <GroupClass />}
          {activeView === "teclas" && <TeclasFuego />}
          {activeView === "eco" && <EcoMagico />}
          {activeView === "pulso" && <PulsoNeon />}
          {activeView === "vibra" && <VibraBlitz />}
        </motion.div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <header className="flex items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-[28px] font-bold leading-tight tracking-[-0.02em] text-[#0F172A]">
            Arcade Musical
          </h1>
          <p className="mt-0.5 text-[13px] text-[#5B6B82]">
            Cero teoría. Gana coronas y desbloquea canciones.
          </p>
        </div>
        <span className="flex-none rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-[12px] font-bold text-amber-800">
          👑 {totalCrowns}/16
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
          <p className="font-display text-[16px] font-bold leading-snug">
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
              onClick={() => openView(daily.openTab)}
              className="flex-none rounded-full bg-white px-4 py-2 text-[12px] font-extrabold text-[#0B0F19] transition-transform active:scale-95"
            >
              Aceptar
            </button>
          )}
        </div>
      </section>

      <section aria-label="Elige un juego" className="space-y-3">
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
                "flex w-full items-center gap-3.5 rounded-3xl border bg-gradient-to-r p-4 text-left shadow-[0_10px_28px_rgba(15,23,42,0.05)] transition-all active:scale-[0.985]",
                game.accent,
              )}
            >
              <span
                className={cn(
                  "grid h-12 w-12 flex-none place-items-center rounded-2xl shadow-sm",
                  game.iconBg,
                )}
              >
                <Icon size={22} />
              </span>

              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2">
                  <span className="truncate font-display text-[16px] font-bold text-[#0F172A]">
                    {game.title}
                  </span>
                  <span className="flex-none rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-bold text-[#5B6B82] shadow-sm">
                    {game.badge}
                  </span>
                </span>
                <span className="mt-0.5 block text-[12px] leading-snug text-[#5B6B82]">
                  {game.subtitle}
                </span>
                {rec && crown && (
                  <span className="mt-1.5 flex flex-wrap items-center gap-2">
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold",
                        crown.current.badgeClass,
                      )}
                    >
                      {crown.current.emoji} {crown.current.label}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700">
                      <Trophy size={11} className="text-amber-500" />
                      {rec.score} pts
                    </span>
                  </span>
                )}
              </span>

              <ChevronRight size={18} className="flex-none text-[#94A3B8]" />
            </button>
          );
        })}
      </section>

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
