"use client";

import { motion } from "framer-motion";
import {
  AudioLines,
  ChevronRight,
  Gem,
  Piano,
  Users,
  Waves,
  type LucideIcon,
} from "lucide-react";
import { useState } from "react";
import { CascadaZafiro } from "@/components/games/cascada-zafiro";
import { ChordArchitect } from "@/components/games/chord-architect";
import { GroovePadDual } from "@/components/games/groove-pad-dual";
import { GroupClass } from "@/components/games/group-class";
import { IntervalHunter } from "@/components/games/interval-hunter";
import { cn } from "@/lib/utils";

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
  const [tab, setTab] = useState<GameId>("ritmo");
  const [showGroup, setShowGroup] = useState(false);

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

      {/* Top Featured Group Card */}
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
          onClick={() => {
            setShowGroup(true);
            window.setTimeout(() => {
              document
                .getElementById("grupo-activo")
                ?.scrollIntoView({ behavior: "smooth", block: "start" });
            }, 60);
          }}
          className="neu-button neu-button--primary mt-4 w-full"
        >
          Iniciar grupo
        </button>
      </section>

      {/* 4 Clean White Game Cards */}
      <section aria-label="Elige un juego" className="space-y-2.5">
        {GAMES.map((game) => {
          const active = tab === game.id && !showGroup;
          const Icon = game.icon;
          return (
            <button
              key={game.id}
              type="button"
              onClick={() => {
                setShowGroup(false);
                setTab(game.id);
                window.setTimeout(() => {
                  document
                    .getElementById("juego-activo")
                    ?.scrollIntoView({ behavior: "smooth", block: "start" });
                }, 60);
              }}
              aria-pressed={active}
              className={cn(
                "flex w-full items-center gap-3.5 rounded-3xl border bg-white p-4 text-left shadow-[0_10px_30px_rgba(15,23,42,0.06)] transition-all active:scale-[0.99]",
                active ? "border-[#2563EB]" : "border-[#E2E8F0]",
              )}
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

              <ChevronRight
                size={18}
                className={cn(
                  "flex-none transition-colors",
                  active ? "text-[#2563EB]" : "text-[#94A3B8]",
                )}
              />
            </button>
          );
        })}
      </section>

      {showGroup ? (
        <section id="grupo-activo" className="scroll-mt-24">
          <GroupClass />
        </section>
      ) : (
        <section id="juego-activo" aria-label="Juego activo" className="scroll-mt-24">
          <motion.div
            key={tab}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22 }}
          >
            {tab === "ritmo" && <GroovePadDual />}
            {tab === "melodia" && <IntervalHunter />}
            {tab === "armonia" && <ChordArchitect />}
            {tab === "cascada" && <CascadaZafiro />}
          </motion.div>
        </section>
      )}
    </div>
  );
}
