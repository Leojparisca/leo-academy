"use client";

import { AnimatePresence } from "framer-motion";
import {
  AudioLines,
  Award,
  BookOpen,
  Lock,
  Piano,
  Star,
  Waves,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useAcademy } from "@/components/providers/academy-provider";
import { LessonRunner } from "@/components/curriculum/lesson-runner";
import { ModuleExamRunner } from "@/components/curriculum/module-exam";
import { TeacherGuideSheet } from "@/components/teacher/teacher-guide-sheet";
import {
  BRANCHES,
  CURRICULUM_MODULES,
  CURRICULUM_TIERS,
  moduleExamAfterLevel,
  nodesForLevel,
  unlockedLevel,
  type BranchId,
  type CurriculumNode,
  type ModuleExam,
} from "@/data/curriculum";
import { cn } from "@/lib/utils";

const BRANCH_ICON: Record<BranchId, typeof Waves> = {
  ritmo: Waves,
  melodia: AudioLines,
  armonia: Piano,
};

export function CurriculumMap({
  teacherMode = false,
}: {
  teacherMode?: boolean;
}) {
  const { curriculum, activeStudent, progressState, reloadProgress } =
    useAcademy();
  const [openNode, setOpenNode] = useState<CurriculumNode | null>(null);
  const [openExam, setOpenExam] = useState<ModuleExam | null>(null);
  const [guideNode, setGuideNode] = useState<CurriculumNode | null>(null);
  const [retrying, setRetrying] = useState(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const guideTriggerRef = useRef<HTMLButtonElement | null>(null);

  const completedIds = useMemo(
    () => new Set(curriculum.map((row) => row.nodeId)),
    [curriculum],
  );
  const starsByNode = useMemo(
    () => new Map(curriculum.map((row) => [row.nodeId, row.stars])),
    [curriculum],
  );
  const accuracyByNode = useMemo(
    () => new Map(curriculum.map((row) => [row.nodeId, row.accuracy])),
    [curriculum],
  );
  const staleIds = useMemo(() => {
    const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
    const cutoff = Date.now() - sevenDaysMs;
    const set = new Set<string>();
    for (const row of curriculum) {
      const ts = Date.parse(row.updatedAt);
      if (!Number.isNaN(ts) && ts < cutoff) set.add(row.nodeId);
    }
    return set;
  }, [curriculum]);

  // Progression = the furthest of (a) what the student has sealed locally and
  // (b) what the teacher unlocked by hand.
  const localLevel = unlockedLevel(completedIds);
  const teacherLevel = activeStudent
    ? Math.min(CURRICULUM_TIERS.length, Math.max(1, activeStudent.currentLevel))
    : 1;
  const activeLevel = Math.max(localLevel, teacherLevel);

  const [selectedLevel, setSelectedLevel] = useState(activeLevel);

  useEffect(() => {
    setSelectedLevel(activeLevel);
  }, [activeLevel]);

  const selectedModule = useMemo(
    () =>
      CURRICULUM_MODULES.find(
        (m) => selectedLevel >= m.startLevel && selectedLevel <= m.endLevel,
      ) ?? CURRICULUM_MODULES[0],
    [selectedLevel],
  );

  const visibleTiers = useMemo(
    () =>
      CURRICULUM_TIERS.filter(
        (tier) =>
          tier.level >= selectedModule.startLevel &&
          tier.level <= selectedModule.endLevel,
      ),
    [selectedModule],
  );

  useEffect(() => {
    if (openNode || openExam || !triggerRef.current) return;
    triggerRef.current.focus({ preventScroll: true });
    triggerRef.current = null;
  }, [openExam, openNode]);

  useEffect(() => {
    if (guideNode || !guideTriggerRef.current) return;
    guideTriggerRef.current.focus({ preventScroll: true });
    guideTriggerRef.current = null;
  }, [guideNode]);

  const nodes = nodesForLevel(selectedLevel);
  const lockedTier = !teacherMode && selectedLevel > activeLevel;
  const levelExam = moduleExamAfterLevel(selectedLevel);
  const levelLessonsDone = nodes.every((entry) => completedIds.has(entry.id));
  const examDone = levelExam ? completedIds.has(levelExam.id) : false;
  const examUnlocked = Boolean(
    levelExam && (levelLessonsDone || examDone || teacherMode),
  );
  const examStars = levelExam ? starsByNode.get(levelExam.id) ?? 0 : 0;
  const examAccuracy = levelExam ? accuracyByNode.get(levelExam.id) : undefined;

  return (
    <section aria-labelledby="curriculo" className="space-y-4">
      {progressState === "error" && (
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[12px] text-amber-800">
          <span>No pudimos traer tu progreso. Tus datos siguen aquí.</span>
          <button
            type="button"
            disabled={retrying}
            onClick={async () => {
              if (retrying) return;
              setRetrying(true);
              try {
                await reloadProgress();
              } finally {
                setRetrying(false);
              }
            }}
            className="flex-none rounded-full bg-white px-3 py-1 text-[11px] font-semibold text-[#0F172A] shadow-sm disabled:opacity-50"
          >
            {retrying ? "Buscando…" : "Reintentar"}
          </button>
        </div>
      )}

      <div
        className="space-y-3"
        inert={openNode || openExam || guideNode ? true : undefined}
      >
        <h2 id="curriculo" className="sr-only">
          Mapa por nivel
        </h2>

        {/* Module switcher (Módulo 1..4 grouped cleanly for mobile & desktop) */}
        <div
          role="tablist"
          aria-label="Módulos del pensum"
          className="grid grid-cols-2 gap-1.5 rounded-2xl border border-[#E2E8F0] bg-white p-1.5 shadow-[0_4px_16px_rgba(15,23,42,0.04)] sm:grid-cols-4"
        >
          {CURRICULUM_MODULES.map((mod) => {
            const isSelected = mod.moduleNumber === selectedModule.moduleNumber;
            const modLocked = !teacherMode && activeLevel < mod.startLevel;
            return (
              <button
                key={mod.moduleNumber}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => {
                  const target =
                    activeLevel >= mod.startLevel && activeLevel <= mod.endLevel
                      ? activeLevel
                      : mod.startLevel;
                  setSelectedLevel(target);
                }}
                className={cn(
                  "flex flex-col items-start rounded-xl px-2.5 py-2 text-left transition-colors",
                  isSelected
                    ? "bg-[#0B0F19] text-white"
                    : "text-[#5B6B82] hover:bg-[#F5F7FC] hover:text-[#0F172A]",
                  modLocked && !isSelected && "opacity-70",
                )}
              >
                <span className="flex items-center gap-1 text-[11px] font-bold leading-tight sm:text-[12px]">
                  {modLocked && <Lock size={10} />}
                  Módulo {mod.moduleNumber}
                </span>
                <span
                  className={cn(
                    "mt-0.5 text-[10px] leading-tight sm:text-[11px]",
                    isSelected ? "text-white/75" : "text-[#5B6B82]",
                  )}
                >
                  {mod.subtitle}
                </span>
              </button>
            );
          })}
        </div>

        {/* Compact horizontal Level selector within the active module */}
        <div
          role="tablist"
          aria-label="Niveles del módulo"
          className="scrollbar-none flex items-center gap-2 overflow-x-auto pb-1"
        >
          {visibleTiers.map((tier) => {
            const selected = selectedLevel === tier.level;
            const locked = !teacherMode && tier.level > activeLevel;
            return (
              <button
                key={tier.level}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setSelectedLevel(tier.level)}
                className={cn(
                  "flex h-9 flex-none items-center gap-1.5 rounded-full border px-3.5 text-[12px] font-semibold transition-colors",
                  selected
                    ? "border-[#2563EB] bg-[#EAF1FF] text-[#2563EB]"
                    : "border-[#E2E8F0] bg-white text-[#5B6B82] hover:text-[#0F172A]",
                  locked && !selected && "opacity-65",
                )}
              >
                {locked && <Lock size={11} />}
                Nivel {tier.level}
              </button>
            );
          })}
        </div>

        {/* 3 white cards for the selected level: Ritmo, Melodía, Armonía */}
        <div className="space-y-2.5">
          {nodes.map((node) => {
            const branch = BRANCHES[node.branch];
            const Icon = BRANCH_ICON[node.branch];
            const done = completedIds.has(node.id);
            const needsTuning = done && staleIds.has(node.id);
            const stars = starsByNode.get(node.id) ?? 0;
            const stateLabel = needsTuning
              ? "Necesita afinación"
              : done
                ? "Afinado"
                : lockedTier
                  ? "Bloqueado"
                  : "Disponible";

            return (
              <div key={node.id} className="relative flex items-center gap-2">
                <button
                  type="button"
                  disabled={lockedTier}
                  onClick={(event) => {
                    if (lockedTier) return;
                    triggerRef.current = event.currentTarget;
                    setOpenNode(node);
                  }}
                  className={cn(
                    "flex min-w-0 flex-1 items-center gap-3.5 rounded-3xl border border-[#E2E8F0] bg-white p-4 text-left shadow-[0_10px_30px_rgba(15,23,42,0.06)] transition-transform active:scale-[0.99]",
                    lockedTier && "cursor-not-allowed opacity-60",
                  )}
                >
                  <span
                    className={cn(
                      "grid h-11 w-11 flex-none place-items-center rounded-2xl",
                      needsTuning
                        ? "bg-amber-50 text-amber-600"
                        : done
                          ? "bg-emerald-50 text-[#10B981]"
                          : lockedTier
                            ? "bg-[#F5F7FC] text-[#94A3B8]"
                            : "bg-[#EAF1FF] text-[#2563EB]",
                    )}
                  >
                    {lockedTier ? <Lock size={18} /> : <Icon size={20} />}
                  </span>

                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-display text-[15px] font-bold text-[#0F172A]">
                      {branch.label} · {node.title}
                    </span>
                    <span
                      className={cn(
                        "mt-0.5 block text-[12px] font-medium",
                        needsTuning
                          ? "text-amber-600"
                          : done
                            ? "text-[#10B981]"
                            : lockedTier
                              ? "text-[#94A3B8]"
                              : "text-[#2563EB]",
                      )}
                    >
                      {stateLabel}
                    </span>
                  </span>

                  <span className="inline-flex flex-none items-center gap-1 rounded-full bg-[#F5F7FC] px-2.5 py-1 text-[12px] font-bold tabular-nums text-[#0F172A]">
                    <Star
                      size={12}
                      className={done ? "text-amber-500" : "text-[#94A3B8]"}
                      fill={done ? "currentColor" : "none"}
                    />
                    {stars}/3
                  </span>
                </button>

                {teacherMode && (
                  <button
                    type="button"
                    onClick={(event) => {
                      guideTriggerRef.current = event.currentTarget;
                      setGuideNode(node);
                    }}
                    aria-label={`Guía Docente de Leo para ${branch.label} nivel ${node.level}: ${node.title}`}
                    title="Guía Docente de Leo"
                    className="guide-trigger grid h-10 w-10 flex-none place-items-center rounded-full"
                  >
                    <BookOpen size={15} />
                  </button>
                )}
              </div>
            );
          })}
          {levelExam && (
            <button
              type="button"
              disabled={!examUnlocked}
              onClick={(event) => {
                if (!examUnlocked) return;
                triggerRef.current = event.currentTarget;
                setOpenExam(levelExam);
              }}
              className={cn(
                "flex w-full items-center gap-3.5 rounded-3xl border p-4 text-left shadow-[0_10px_30px_rgba(15,23,42,0.06)] transition-transform active:scale-[0.99]",
                examDone
                  ? "border-amber-300 bg-gradient-to-r from-[#FFFBEB] via-[#FEF3C7]/60 to-white"
                  : examUnlocked
                    ? "border-amber-300 bg-gradient-to-r from-[#FFFBEB] to-white"
                    : "cursor-not-allowed border-[#E2E8F0] bg-white opacity-60",
              )}
            >
              <span
                className={cn(
                  "grid h-11 w-11 flex-none place-items-center rounded-2xl",
                  examDone
                    ? "bg-amber-100 text-amber-700"
                    : examUnlocked
                      ? "bg-amber-50 text-amber-600"
                      : "bg-[#F5F7FC] text-[#94A3B8]",
                )}
              >
                {examUnlocked ? <Award size={20} /> : <Lock size={18} />}
              </span>

              <span className="min-w-0 flex-1">
                <span className="block truncate font-display text-[15px] font-bold text-[#0F172A]">
                  {levelExam.title}
                </span>
                <span
                  className={cn(
                    "mt-0.5 block text-[12px] font-medium",
                    examDone
                      ? "text-[#10B981]"
                      : examUnlocked
                        ? "text-amber-700"
                        : "text-[#94A3B8]",
                  )}
                >
                  {examDone
                    ? `Aprobado · ${examAccuracy ?? 100}%`
                    : examUnlocked
                      ? `Disponible · +${levelExam.xp} XP`
                      : `Bloqueado · Completa Nivel ${levelExam.afterLevel}`}
                </span>
              </span>

              <span className="inline-flex flex-none items-center gap-1 rounded-full bg-white/90 px-2.5 py-1 text-[12px] font-bold tabular-nums text-[#0F172A] ring-1 ring-amber-200/80">
                <Star
                  size={12}
                  className={examDone ? "text-amber-500" : "text-[#94A3B8]"}
                  fill={examDone ? "currentColor" : "none"}
                />
                {examStars}/3
              </span>
            </button>
          )}
        </div>
      </div>

      <AnimatePresence>
        {guideNode && teacherMode && (
          <TeacherGuideSheet
            key={`guide-${guideNode.id}`}
            node={guideNode}
            onClose={() => setGuideNode(null)}
          />
        )}
        {openNode && (
          <LessonRunner
            key={openNode.id}
            node={openNode}
            onClose={() => setOpenNode(null)}
          />
        )}
        {openExam && (
          <ModuleExamRunner
            key={openExam.id}
            exam={openExam}
            onClose={() => setOpenExam(null)}
          />
        )}
      </AnimatePresence>
    </section>
  );
}
