"use client";

import { motion } from "framer-motion";
import {
  ArrowLeft,
  AudioLines,
  ChevronRight,
  Gem,
  Piano,
  Users,
  Waves,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useState } from "react";
import { CascadaZafiro } from "@/components/games/cascada-zafiro";
import { ChordArchitect } from "@/components/games/chord-architect";
import { GroovePadDual } from "@/components/games/groove-pad-dual";
import { GroupClass } from "@/components/games/group-class";
import { IntervalHunter } from "@/components/games/interval-hunter";

type GameId = "cascada" | "ritmo" | "melodia" | "armonia";

const GAMES: Array<{
  id: GameId;
  title: string;
  subtitle: string;
  icon: LucideIcon;
}> = [
  {
    id: "cascada",
    title: "Cascada Zafiro",
    subtitle: "Teclas y acordes en pantalla completa",
    icon: Gem,
  },
  {
    id: "ritmo",
    title: "Groove Pad Dual",
    subtitle: "Entrena el pulso a dos manos",
    icon: Waves,
  },
  {
    id: "melodia",
    title: "Cazador de Intervalos",
    subtitle: "Entrena tu oído melódico",
    icon: AudioLines,
  },
  {
    id: "armonia",
    title: "Arquitecto de Acordes",
    subtitle: "Construye tríadas y séptimas",
    icon: Piano,
  },
];

export function GamesHub() {
  const [activeView, setActiveView] = useState<GameId | "group" | null>(null);

  useEffect(() => {
    const open = new URLSearchParams(window.location.search).get("open");
    if (
      open === "cascada" ||
      open === "ritmo" ||
      open === "melodia" ||
      open === "armonia" ||
      open === "group"
    ) {
      setActiveView(open);
    }
  }, []);

  const openView = (next: GameId | "group") => {
    setActiveView(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  if (activeView !== null) {
    return (
      <div className="space-y-4">
        <div className="flex items-center">
          <button
            type="button"
            onClick={() => setActiveView(null)}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-white px-3.5 py-2 text-[13px] font-semibold text-[#0F172A] shadow-sm transition-colors hover:bg-[#F5F7FC]"
          >
            <ArrowLeft size={15} />
            Juegos
          </button>
        </div>

        <motion.div
          key={activeView}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
        >
          {activeView === "group" && <GroupClass />}
          {activeView === "ritmo" && <GroovePadDual />}
          {activeView === "melodia" && <IntervalHunter />}
          {activeView === "armonia" && <ChordArchitect />}
          {activeView === "cascada" && <CascadaZafiro />}
        </motion.div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-display text-[28px] font-bold leading-tight tracking-[-0.02em] text-[#0F172A]">
          Juegos
        </h1>
        <p className="mt-1 text-[13px] text-[#5B6B82]">
          Entrena oído, ritmo y armonía jugando.
        </p>
      </header>

      <section className="rounded-3xl border border-[#DBEAFE] bg-gradient-to-b from-[#EAF1FF] to-[#FFFFFF] p-5 shadow-[0_10px_30px_rgba(15,23,42,0.06)]">
        <div className="flex items-center gap-3">
          <span className="grid h-11 w-11 flex-none place-items-center rounded-2xl bg-white text-[#2563EB] shadow-sm">
            <Users size={20} />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-[17px] font-bold leading-snug text-[#0F172A]">
              Clase en Grupo · Pasa el teléfono
            </h2>
            <p className="text-[12px] text-[#5B6B82]">
              Turnos rápidos de 2 a 5 alumnos en un solo dispositivo.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => openView("group")}
          className="neu-button neu-button--primary mt-4 w-full"
        >
          Iniciar grupo
        </button>
      </section>

      <section aria-label="Elige un juego" className="space-y-2.5">
        {GAMES.map((game) => {
          const Icon = game.icon;
          return (
            <button
              key={game.id}
              type="button"
              onClick={() => openView(game.id)}
              className="flex w-full items-center gap-3.5 rounded-3xl border border-[#E2E8F0] bg-white p-4 text-left shadow-[0_10px_30px_rgba(15,23,42,0.06)] transition-all active:scale-[0.99]"
            >
              <span className="grid h-11 w-11 flex-none place-items-center rounded-2xl bg-[#EAF1FF] text-[#2563EB]">
                <Icon size={20} />
              </span>

              <span className="min-w-0 flex-1">
                <span className="block truncate font-display text-[15px] font-bold text-[#0F172A]">
                  {game.title}
                </span>
                <span className="mt-0.5 block truncate text-[12px] text-[#5B6B82]">
                  {game.subtitle}
                </span>
              </span>

              <ChevronRight size={18} className="flex-none text-[#94A3B8]" />
            </button>
          );
        })}
      </section>
    </div>
  );
}
