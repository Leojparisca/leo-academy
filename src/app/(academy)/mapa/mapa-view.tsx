"use client";

import { GraduationCap, LogOut } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { logoutStudentAction } from "@/server/actions/student-auth";
import { useAcademy } from "@/components/providers/academy-provider";
import { CurriculumMap } from "@/components/curriculum/curriculum-map";
import { DailyEarChallenge } from "@/components/curriculum/daily-ear-challenge";
import { LessonRunner } from "@/components/curriculum/lesson-runner";
import {
  CURRICULUM_TIERS,
  nodesForLevel,
  unlockedLevel,
  type CurriculumNode,
} from "@/data/curriculum";
import {
  readTeacherMission,
  subscribeTeacherMission,
  type TeacherMission,
} from "@/lib/teacher-mission";
import { LEVELS } from "@/lib/academy";
import { cn } from "@/lib/utils";

const DAY_NAMES = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];

export function MapaView({ teacherMode = false }: { teacherMode?: boolean }) {
  const {
    activeStudent,
    progress,
    curriculum,
    offlineMode,
    syncState,
    progressState,
    pendingSync,
    hydrated,
    reloadProgress,
  } = useAcademy();
  const router = useRouter();
  const [heroNode, setHeroNode] = useState<CurriculumNode | null>(null);
  const [switching, setSwitching] = useState(false);
  const [dailyDoneToday, setDailyDoneToday] = useState(false);
  const [mission, setMission] = useState<TeacherMission | null>(null);

  useEffect(() => {
    const sync = () => setMission(readTeacherMission(activeStudent?.id));
    sync();
    return subscribeTeacherMission(sync);
  }, [activeStudent?.id]);

  const completedIds = useMemo(
    () => new Set(curriculum.map((row) => row.nodeId)),
    [curriculum],
  );

  const localLevel = unlockedLevel(completedIds);
  const teacherLevel = activeStudent
    ? Math.min(CURRICULUM_TIERS.length, Math.max(1, activeStudent.currentLevel))
    : 1;
  const activeLevel = Math.max(localLevel, teacherLevel);

  const missionNode = useMemo(() => {
    if (!mission?.nodeId) return null;
    for (const tier of CURRICULUM_TIERS) {
      const found = nodesForLevel(tier.level).find((n) => n.id === mission.nodeId);
      if (found) return found;
    }
    return null;
  }, [mission?.nodeId]);

  const nextNode = useMemo(() => {
    if (missionNode) return missionNode;
    for (const tier of CURRICULUM_TIERS) {
      if (tier.level > activeLevel) break;
      const pending = nodesForLevel(tier.level).find(
        (node) => !completedIds.has(node.id),
      );
      if (pending) return pending;
    }
    return nodesForLevel(activeLevel)[0] ?? null;
  }, [activeLevel, completedIds, missionNode]);

  const currentProgress =
    progress.find((row) => row.levelId === `level-0${activeLevel}`)?.progress ??
    progress.find((row) => row.levelId === LEVELS[activeLevel - 1]?.id)?.progress ??
    0;

  const levelNodes = nodesForLevel(activeLevel);
  const levelCompletedCount = levelNodes.filter((n) =>
    completedIds.has(n.id),
  ).length;
  const heroPct =
    levelCompletedCount > 0
      ? Math.round((levelCompletedCount / levelNodes.length) * 100)
      : Math.max(8, currentProgress);

  const weeklyMinutes = activeStudent?.weeklyMinutes ?? 0;
  const todayIndex = (new Date().getDay() + 6) % 7;

  const weekDays = useMemo(() => {
    const today = new Date();
    const active = new Set<number>();
    if (weeklyMinutes > 0 || dailyDoneToday) active.add(todayIndex);
    const streak = Math.min(6, activeStudent?.streakDays ?? 0);
    for (let step = 1; step <= streak; step += 1) {
      const dayIdx = todayIndex - step;
      if (dayIdx < 0) break;
      active.add(dayIdx);
    }
    return DAY_NAMES.map((label, index) => {
      const date = new Date(today);
      date.setDate(today.getDate() + (index - todayIndex));
      return {
        label,
        dayNumber: date.getDate(),
        active: active.has(index),
        isToday: index === todayIndex,
      };
    });
  }, [activeStudent?.streakDays, dailyDoneToday, todayIndex, weeklyMinutes]);

  if (!activeStudent) {
    return (
      <section className="rounded-3xl border border-[#E2E8F0] bg-white p-6 shadow-[0_10px_30px_rgba(15,23,42,0.06)]">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#2563EB]">
          Sin perfil activo
        </p>
        <h1 className="mt-2 font-display text-2xl font-bold leading-tight text-[#0F172A]">
          Abre tu perfil para empezar.
        </h1>
        <p className="mt-2 text-[13px] leading-relaxed text-[#5B6B82]">
          El profesor puede registrar el primer alumno desde su mesa.
        </p>
        <Link
          href="/profesor"
          className="neu-button neu-button--primary mt-5 w-full"
        >
          Ir al panel del profesor
        </Link>
      </section>
    );
  }

  const isOfflineStatus =
    offlineMode || syncState === "offline" || progressState === "error";
  const isAllSaved =
    pendingSync === 0 && hydrated && !isOfflineStatus;
  const statusLabel =
    pendingSync > 0
      ? `Guardado en este celular · Subiendo (${pendingSync})...`
      : isOfflineStatus
        ? "Sin conexión · guardado aquí"
        : isAllSaved
          ? "Todo guardado"
          : "Sincronizando…";

  return (
    <div className="space-y-6">
      {/* Minimal Header */}
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="truncate font-display text-[28px] font-bold leading-tight tracking-[-0.02em] text-[#0F172A]">
            Hola, {activeStudent.firstName}
          </h1>
          <p className="mt-1 inline-flex items-center gap-1.5 text-[12px] font-medium text-[#5B6B82]">
            <span
              className={cn(
                "h-2 w-2 rounded-full",
                pendingSync > 0 || isOfflineStatus ? "bg-amber-500" : "bg-[#10B981]",
              )}
              aria-hidden
            />
            {statusLabel}
            {pendingSync > 0 ? (
              <button
                type="button"
                onClick={() => void reloadProgress()}
                className="ml-1 font-semibold text-[#2563EB] underline-offset-2 hover:underline"
              >
                Reintentar
              </button>
            ) : null}
          </p>
        </div>

        <div className="flex flex-none items-center gap-1.5">
          <button
            type="button"
            disabled={switching}
            onClick={async () => {
              if (switching) return;
              setSwitching(true);
              await logoutStudentAction();
              router.refresh();
            }}
            aria-label="Cambiar de alumno"
            title="Cambiar de alumno"
            className="inline-flex h-9 flex-none items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-white px-3 text-[12px] font-semibold text-[#5B6B82] shadow-[0_2px_10px_rgba(15,23,42,0.04)] transition-colors hover:text-[#0F172A] disabled:opacity-50"
          >
            <LogOut size={13} />
            <span className="hidden min-[380px]:inline">Salir</span>
          </button>
          <Link
            href="/profesor"
            className="inline-flex h-9 flex-none items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-white px-3.5 text-[12px] font-semibold text-[#5B6B82] shadow-[0_2px_10px_rgba(15,23,42,0.04)] transition-colors hover:text-[#0F172A]"
          >
            <GraduationCap size={14} className="text-[#2563EB]" />
            Profe
          </Link>
        </div>
      </header>

      {/* 7-day Streak Strip */}
      <section
        aria-label="Racha semanal"
        className="rounded-3xl border border-[#E2E8F0] bg-white px-3 py-3.5 shadow-[0_10px_30px_rgba(15,23,42,0.06)]"
      >
        <div className="grid grid-cols-7 gap-1">
          {weekDays.map((day) => (
            <div
              key={day.label}
              className={cn(
                "flex flex-col items-center gap-1.5 rounded-2xl py-1.5",
                day.isToday && "bg-[#EAF1FF]",
              )}
            >
              <span
                className={cn(
                  "text-[11px] font-medium",
                  day.isToday ? "text-[#2563EB]" : "text-[#5B6B82]",
                )}
              >
                {day.label}
              </span>
              <span
                className={cn(
                  "text-[13px] font-bold tabular-nums",
                  day.isToday ? "text-[#0F172A]" : "text-[#0F172A]/85",
                )}
              >
                {day.dayNumber}
              </span>
              <span
                className={cn(
                  "h-2 w-2 rounded-full",
                  day.active
                    ? "bg-[#10B981]"
                    : day.isToday
                      ? "bg-[#2563EB]"
                      : "bg-[#E2E8F0]",
                )}
                aria-hidden
              />
            </div>
          ))}
        </div>
      </section>

      {/* Daily 60-second Ear Challenge (Tick-Tock 24h loop) */}
      <DailyEarChallenge
        studentId={activeStudent.id}
        onCompleted={() => setDailyDoneToday(true)}
      />

      {/* Hero Practice Card (or Teacher Mission) */}
      {nextNode && (
        <section
          aria-label={missionNode ? "Misión de la semana" : "Tu siguiente práctica"}
          className="rounded-3xl border border-[#DBEAFE] bg-gradient-to-b from-[#EAF1FF] to-[#FFFFFF] p-5 shadow-[0_10px_30px_rgba(15,23,42,0.06)]"
        >
          <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#2563EB]">
            {missionNode ? "Misión de la semana · Profe Leo" : "Tu siguiente práctica"}
          </p>
          <h2 className="mt-1.5 font-display text-[22px] font-bold leading-snug text-[#0F172A]">
            {nextNode.title}
          </h2>
          {missionNode && mission?.note && (
            <p className="mt-1 text-[12px] font-medium text-[#5B6B82]">
              {mission.note}
            </p>
          )}
          <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-[#DCEBFF]">
            <div
              className="h-full rounded-full bg-[#2563EB] transition-[width] duration-500"
              style={{ width: `${heroPct}%` }}
            />
          </div>
          <button
            type="button"
            onClick={() => setHeroNode(nextNode)}
            className="neu-button neu-button--primary mt-5 w-full"
          >
            Empezar (2 min)
          </button>
        </section>
      )}

      {/* Level 1-5 Map */}
      <CurriculumMap teacherMode={teacherMode} />

      {heroNode && (
        <LessonRunner
          key={`hero-${heroNode.id}`}
          node={heroNode}
          onClose={() => setHeroNode(null)}
        />
      )}
    </div>
  );
}
