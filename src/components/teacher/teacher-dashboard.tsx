"use client";

import { AnimatePresence, motion } from "framer-motion";
import {
  CalendarCheck,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock3,
  CloudUpload,
  KeyRound,
  LogOut,
  MoonStar,
  NotebookPen,
  Plus,
  RefreshCw,
  Save,
  Sun,
  Unlock,
  Users,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useAcademy } from "@/components/providers/academy-provider";
import { InlineNotice } from "@/components/shell/neo-toast";
import { BackupPanel } from "@/components/teacher/backup-panel";
import { BulkAttendance } from "@/components/teacher/bulk-attendance";
import { LiveClassroom } from "@/components/teacher/live-classroom";
import {
  LEVELS,
  RUBRIC_AXES,
  getLevel,
  type AttendanceMode,
  type LiveClassroomStudent,
  type RubricAxis,
  type Student,
  type TeacherDashboardData,
} from "@/lib/academy";
import { CURRICULUM_TIERS, nodesForLevel } from "@/data/curriculum";
import {
  clearTeacherMission,
  readTeacherMission,
  saveTeacherMission,
  type TeacherMission,
} from "@/lib/teacher-mission";
import { getLiveClassroomAction } from "@/server/actions/live";
import {
  completeStudentCreation,
  newLocalStudentCode,
  queueStudentCreation,
  readPendingStudentCreations,
  type PendingStudentCreation,
} from "@/lib/local-db";
import { clamp, formatShortDate } from "@/lib/utils";
import {
  addStudentAction,
  logoutTeacherAction,
  regenerateStudentCodeAction,
  saveAttendanceAction,
  saveEvaluationAction,
  unlockCurriculumLevelAction,
  updateStudentAction,
} from "@/server/actions/teacher";
import { cn } from "@/lib/utils";

type Notice = {
  tone: "success" | "error" | "warning";
  message: string;
} | null;

/** Local-only id so a pending student can render before SQLite confirms it. */
function pendingStudentId(clientId: string) {
  return `stu_local_${clientId.replace(/[^a-z0-9]/gi, "").slice(0, 16)}`;
}

function pendingToStudent(entry: PendingStudentCreation): Student {
  const parts = entry.name.trim().split(/\s+/).filter(Boolean);
  const firstName = parts[0] ?? entry.name;
  const initials =
    parts
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "AL";
  return {
    id: pendingStudentId(entry.clientId),
    name: entry.name,
    firstName,
    initials,
    avatarTone: "cyan",
    currentLevel: entry.level,
    age: entry.age,
    teacherNotes: entry.notes || null,
    streakDays: 0,
    totalMinutes: 0,
    accuracy: 0,
    weeklyMinutes: 0,
    weeklyGoalMinutes: entry.weeklyGoalMinutes,
    joinedAt: entry.createdAt.slice(0, 10),
    updatedAt: entry.createdAt,
  };
}

const AVATAR_TONE: Record<string, string> = {
  sapphire: "bg-[#2563EB] text-white",
  cyan: "bg-[#0284C7] text-white",
  slate: "bg-[#0F172A] text-white",
};

const ALL_MISSION_NODES = CURRICULUM_TIERS.flatMap((tier) =>
  nodesForLevel(tier.level),
);

function TeacherMissionCard() {
  const [mission, setMission] = useState<TeacherMission | null>(() =>
    readTeacherMission(),
  );
  const [selectedNodeId, setSelectedNodeId] = useState<string>(
    () => mission?.nodeId ?? ALL_MISSION_NODES[0]?.id ?? "",
  );
  const [note, setNote] = useState(() => mission?.note ?? "");

  const assign = () => {
    if (!selectedNodeId) return;
    const next: TeacherMission = {
      nodeId: selectedNodeId,
      studentId: "all",
      note: note.trim() || undefined,
      assignedAt: new Date().toISOString(),
    };
    saveTeacherMission(next);
    setMission(next);
  };

  const remove = () => {
    clearTeacherMission();
    setMission(null);
    setNote("");
  };

  return (
    <section className="rounded-3xl border border-[#DBEAFE] bg-gradient-to-br from-[#EAF1FF]/80 to-white p-4 shadow-[0_10px_30px_rgba(15,23,42,0.05)]">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#2563EB]">
          Misión de la semana (clase)
        </p>
        {mission && (
          <button
            type="button"
            onClick={remove}
            className="text-[11px] font-semibold text-[#5B6B82] hover:text-[#0F172A]"
          >
            Quitar
          </button>
        )}
      </div>
      <div className="mt-2.5 flex flex-col gap-2 sm:flex-row">
        <select
          value={selectedNodeId}
          onChange={(e) => setSelectedNodeId(e.target.value)}
          aria-label="Elegir lección para misión semanal"
          className="h-10 min-w-0 flex-1 rounded-2xl border border-[#E2E8F0] bg-white px-3 text-[12px] font-semibold text-[#0F172A]"
        >
          {ALL_MISSION_NODES.map((n) => (
            <option key={n.id} value={n.id}>
              Nivel {n.level} · {n.title}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={assign}
          className="h-10 flex-none rounded-full bg-[#0B0F19] px-4 text-[12px] font-semibold text-white"
        >
          {mission ? "Actualizar" : "Asignar"}
        </button>
      </div>
      <input
        type="text"
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="Nota breve opcional (ej. Para el sábado)"
        className="mt-2 h-9 w-full rounded-2xl border border-[#E2E8F0] bg-white px-3 text-[12px] text-[#0F172A] placeholder:text-[#94A3B8]"
      />
    </section>
  );
}

function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: React.ReactNode;
  hint?: string;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 flex items-center justify-between text-[11px] font-semibold text-[#5B6B82]">
        {label}
        {hint && (
          <span className="font-normal text-[#94A3B8]">{hint}</span>
        )}
      </span>
      {children}
    </label>
  );
}

function SelectShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative">
      {children}
      <ChevronDown
        size={14}
        className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#5B6B82]"
      />
    </div>
  );
}

function RubricSlider({
  axis,
  value,
  onChange,
  disabled,
}: {
  axis: RubricAxis;
  value: number;
  onChange: (value: number) => void;
  disabled?: boolean;
}) {
  const meta = RUBRIC_AXES.find((item) => item.key === axis);
  if (!meta) return null;

  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <span className="text-[12px] font-semibold text-[#0F172A]">
          {meta.label}
        </span>
        <span className="font-display text-[13px] font-bold tabular-nums text-[#2563EB]">
          {value}
        </span>
      </div>
      <input
        type="range"
        min={0}
        max={100}
        step={5}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(Number(event.target.value))}
        className="rubric-range"
        aria-label={`${meta.label}: ${value} de 100`}
        style={
          {
            "--axis-color": meta.color,
            "--axis-glow": meta.glow,
          } as React.CSSProperties
        }
      />
    </div>
  );
}

type ProfileDraft = {
  name: string;
  age: string;
  level: number;
  weeklyGoalMinutes: number;
  notes: string;
};

function toDraft(student: Student): ProfileDraft {
  return {
    name: student.name,
    age: student.age == null ? "" : String(student.age),
    level: student.currentLevel,
    weeklyGoalMinutes: student.weeklyGoalMinutes,
    notes: student.teacherNotes ?? "",
  };
}

function draftAge(value: string): number | null {
  if (!value.trim()) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.round(parsed) : null;
}

export function TeacherDashboard({ data }: { data: TeacherDashboardData }) {
  const router = useRouter();
  const { backupState, backupToServer } = useAcademy();
  const disabled = data.source === "unavailable";
  const firstStudent = data.students[0];

  const [tab, setTab] = useState<"alumnos" | "envivo" | "asistencia">("alumnos");
  const [evalOpen, setEvalOpen] = useState(false);
  const [showBackupDetail, setShowBackupDetail] = useState(false);
  const [liveCount, setLiveCount] = useState(0);
  const [mounted, setMounted] = useState(false);

  const initialScores = useMemo<Record<RubricAxis, number>>(() => {
    if (!firstStudent) {
      return { melody: 0, harmony: 0, rhythm: 0, posture: 0 };
    }
    const radar = data.radar[firstStudent.id];
    const latest = data.evaluations.find(
      (evaluation) => evaluation.studentId === firstStudent.id,
    );
    return {
      melody: radar?.melody || latest?.melody || 0,
      harmony: radar?.harmony || latest?.harmony || 0,
      rhythm: radar?.rhythm || latest?.rhythm || 0,
      posture: latest?.posture || 0,
    };
  }, [data, firstStudent]);

  const [studentId, setStudentId] = useState(firstStudent?.id ?? "");
  const [levelId, setLevelId] = useState(
    firstStudent ? getLevel(firstStudent.currentLevel).id : "level-01",
  );
  const [scores, setScores] =
    useState<Record<RubricAxis, number>>(initialScores);
  const [feedback, setFeedback] = useState("");
  const [homework, setHomework] = useState("");
  const [unlockNext, setUnlockNext] = useState(true);
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState<Notice>(null);

  const [showAdd, setShowAdd] = useState(false);
  const [newStudent, setNewStudent] = useState({
    name: "",
    age: "",
    level: 1,
    weeklyGoalMinutes: 90,
    notes: "",
  });
  const [adding, setAdding] = useState(false);
  const [addResult, setAddResult] = useState<Notice>(null);
  const [pendingStudents, setPendingStudents] = useState<
    PendingStudentCreation[]
  >([]);
  const [retryingStudents, setRetryingStudents] = useState(false);
  const attemptedSync = useRef(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [profile, setProfile] = useState<ProfileDraft | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileResult, setProfileResult] = useState<Notice>(null);

  const [unlockBusy, setUnlockBusy] = useState<number | null>(null);
  const [unlockNotice, setUnlockNotice] = useState<Notice>(null);

  const [attendanceForm, setAttendanceForm] = useState({
    studentId: firstStudent?.id ?? "",
    date: "",
    mode: "normal" as AttendanceMode,
    notes: "",
  });
  const [savingAttendance, setSavingAttendance] = useState(false);
  const [attendanceResult, setAttendanceResult] = useState<Notice>(null);

  const [codeBusy, setCodeBusy] = useState<string | null>(null);
  const [codeResult, setCodeResult] = useState<Notice>(null);

  useEffect(() => {
    const today = new Date();
    const local = new Date(today.getTime() - today.getTimezoneOffset() * 60_000)
      .toISOString()
      .slice(0, 10);
    setAttendanceForm((current) =>
      current.date ? current : { ...current, date: local },
    );
  }, []);

  /**
   * Replays one Dexie-outbox row against the Server Action. The client id makes
   * the call idempotent, so a retry after a timeout returns the same student.
   */
  const syncPendingStudent = useCallback(
    async (entry: PendingStudentCreation) => {
      try {
        const response = await addStudentAction({
          name: entry.name,
          age: entry.age,
          level: entry.level,
          weeklyGoalMinutes: entry.weeklyGoalMinutes,
          notes: entry.notes,
          clientId: entry.clientId,
          preferredCode: entry.code,
        });

        if (response.ok) {
          await completeStudentCreation(entry.clientId);
          setPendingStudents((current) =>
            current.filter((item) => item.clientId !== entry.clientId),
          );
          setAddResult({
            tone: "success",
            message: `Alumno creado con éxito · código ${response.data.code}. Guardado en SQLite.`,
          });
          router.refresh();
          return true;
        }

        setAddResult((current) =>
          current?.tone === "error"
            ? current
            : {
                tone: "warning",
                message:
                  `Alumno creado con éxito · código ${entry.code}. ` +
                  "Guardado en este dispositivo; SQLite aún no responde, pero se reintentará al recargar o al pulsar Reintentar.",
              },
        );
        return false;
      } catch {
        setAddResult((current) =>
          current?.tone === "error"
            ? current
            : {
                tone: "warning",
                message:
                  `Alumno creado con éxito · código ${entry.code}. ` +
                  "Guardado en este dispositivo; la sincronización falló por red, pero nada se ha perdido.",
              },
        );
        return false;
      }
    },
    [router],
  );

  const flushPendingStudents = useCallback(
    async (entries: PendingStudentCreation[]) => {
      if (!entries.length) return;
      setRetryingStudents(true);
      for (const entry of entries) {
        const ok = await syncPendingStudent(entry);
        if (!ok) break;
      }
      setRetryingStudents(false);
    },
    [syncPendingStudent],
  );

  // Restore students created while SQLite was down (Dexie outbox).
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const pending = await readPendingStudentCreations();
        if (!cancelled) setPendingStudents(pending);
      } catch {
        // IndexedDB disabled: the form surfaces an explicit error if it cannot
        // persist the student locally.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // One automatic retry per mount, and only when the server is reachable.
  useEffect(() => {
    if (attemptedSync.current || !pendingStudents.length) return;
    if (data.source !== "sqlite") return;
    if (typeof navigator !== "undefined" && !navigator.onLine) return;
    attemptedSync.current = true;
    void flushPendingStudents(pendingStudents);
  }, [data.source, flushPendingStudents, pendingStudents]);

  const selectedStudent = useMemo(
    () => data.students.find((student) => student.id === studentId),
    [data.students, studentId],
  );

  const pendingById = useMemo(
    () =>
      new Map(
        pendingStudents.map((entry) => [
          pendingStudentId(entry.clientId),
          entry,
        ]),
      ),
    [pendingStudents],
  );

  /** SQLite students first, then local-only students still waiting to sync. */
  const visibleStudents = useMemo(
    () => [
      ...data.students,
      ...pendingStudents.map(pendingToStudent),
    ],
    [data.students, pendingStudents],
  );

  const syncScoresToStudent = (id: string) => {
    const radar = data.radar[id];
    const latest = data.evaluations.find(
      (evaluation) => evaluation.studentId === id,
    );
    setScores({
      melody: radar?.melody || latest?.melody || 0,
      harmony: radar?.harmony || latest?.harmony || 0,
      rhythm: radar?.rhythm || latest?.rhythm || 0,
      posture: latest?.posture || 0,
    });
  };

  const handleStudentChange = (id: string) => {
    setStudentId(id);
    const student = data.students.find((item) => item.id === id);
    if (student) setLevelId(getLevel(student.currentLevel).id);
    syncScoresToStudent(id);
  };

  const liveRadar = {
    melody: scores.melody,
    harmony: scores.harmony,
    rhythm: scores.rhythm,
  };

  const submitEvaluation = async (event: React.FormEvent) => {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setResult(null);

    const response = await saveEvaluationAction({
      studentId,
      levelId,
      melody: scores.melody,
      harmony: scores.harmony,
      rhythm: scores.rhythm,
      posture: scores.posture,
      feedback,
      homework,
      unlockNext,
    });

    if (response.ok) {
      setResult({
        tone: "success",
        message: unlockNext
          ? "Evaluación guardada. El siguiente nivel queda desbloqueado."
          : "Evaluación guardada en la academia.",
      });
      setFeedback("");
      setHomework("");
      router.refresh();
    } else {
      setResult({ tone: "error", message: response.error });
    }
    setSaving(false);
  };

  const submitStudent = async (event: React.FormEvent) => {
    event.preventDefault();
    if (adding) return;

    // Validate here (the form is `noValidate`) so a native bubble can never
    // swallow the submit and the reason is always visible in red.
    const name = newStudent.name.trim();
    if (name.length < 2) {
      setAddResult({
        tone: "error",
        message: "Escribe el nombre completo del alumno (mínimo 2 caracteres).",
      });
      return;
    }
    const age = draftAge(newStudent.age);
    if (age != null && (age < 3 || age > 99)) {
      setAddResult({
        tone: "error",
        message: "La edad debe estar entre 3 y 99 años.",
      });
      return;
    }
    const weeklyGoalMinutes = clamp(
      Math.round(newStudent.weeklyGoalMinutes || 90),
      30,
      600,
    );

    setAdding(true);
    setAddResult(null);

    const entry: PendingStudentCreation = {
      queueId: -1,
      clientId: crypto.randomUUID(),
      code: newLocalStudentCode(),
      name,
      age,
      level: newStudent.level,
      weeklyGoalMinutes,
      notes: newStudent.notes.trim(),
      createdAt: new Date().toISOString(),
    };

    // 1) Dexie first: the teacher gets the code instantly and nothing freezes.
    try {
      const stored = await queueStudentCreation(entry);
      setPendingStudents((current) => [stored, ...current]);
      setNewStudent({
        name: "",
        age: "",
        level: 1,
        weeklyGoalMinutes: 90,
        notes: "",
      });
      setShowAdd(false);
      setAddResult({
        tone: "success",
        message: `Alumno creado con éxito · código ${entry.code}. Guardado en este dispositivo; sincronizando con SQLite…`,
      });
    } catch {
      setAddResult({
        tone: "error",
        message:
          "No se pudo guardar el alumno en este dispositivo. Revisa el almacenamiento del navegador e inténtalo de nuevo.",
      });
      setAdding(false);
      return;
    }
    setAdding(false);

    // 2) Server in the background: on success the provisional row is replaced
    // by the authoritative one; on failure it stays queued for a retry.
    void syncPendingStudent(entry);
  };

  const openProfile = (student: Student) => {
    setEditingId(student.id);
    setProfile(toDraft(student));
    setProfileResult(null);
    setUnlockNotice(null);
  };

  const submitProfile = async (event: React.FormEvent, id: string) => {
    event.preventDefault();
    if (savingProfile || !profile) return;
    setSavingProfile(true);
    setProfileResult(null);

    const response = await updateStudentAction({
      studentId: id,
      name: profile.name,
      age: draftAge(profile.age),
      level: profile.level,
      weeklyGoalMinutes: profile.weeklyGoalMinutes,
      notes: profile.notes,
    });

    if (response.ok) {
      setProfileResult({
        tone: "success",
        message: "Perfil actualizado en SQLite.",
      });
      router.refresh();
    } else {
      setProfileResult({ tone: "error", message: response.error });
    }
    setSavingProfile(false);
  };

  const unlockLevel = async (id: string, level: number) => {
    if (unlockBusy) return;
    setUnlockBusy(level);
    setUnlockNotice(null);
    const response = await unlockCurriculumLevelAction({
      studentId: id,
      level,
    });
    if (response.ok) {
      setUnlockNotice({
        tone: "success",
        message: `Nivel ${level} desbloqueado para el alumno.`,
      });
      router.refresh();
    } else {
      setUnlockNotice({ tone: "error", message: response.error });
    }
    setUnlockBusy(null);
  };

  const submitAttendance = async (event: React.FormEvent) => {
    event.preventDefault();
    if (savingAttendance) return;
    setSavingAttendance(true);
    setAttendanceResult(null);

    const response = await saveAttendanceAction({
      studentId: attendanceForm.studentId,
      date: attendanceForm.date,
      mode: attendanceForm.mode,
      notes: attendanceForm.notes,
    });

    if (response.ok) {
      setAttendanceResult({
        tone: "success",
        message:
          response.data.mode === "unplugged"
            ? "Clase en Modo Sin Luz registrada."
            : "Asistencia registrada.",
      });
      setAttendanceForm((current) => ({ ...current, notes: "" }));
      router.refresh();
    } else {
      setAttendanceResult({ tone: "error", message: response.error });
    }
    setSavingAttendance(false);
  };

  useEffect(() => {
    setMounted(true);
    let active = true;
    const pollLiveCount = async () => {
      try {
        const res = await getLiveClassroomAction();
        if (active && res.ok) setLiveCount(res.data.activeCount);
      } catch {
        // Ignore transient polling failures
      }
    };
    void pollLiveCount();
    const timer = window.setInterval(pollLiveCount, 5000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  const logout = async () => {
    setLoggingOut(true);
    await logoutTeacherAction();
    router.refresh();
    setLoggingOut(false);
  };

  const openQuickEval = (targetId: string) => {
    handleStudentChange(targetId);
    setResult(null);
    setEvalOpen(true);
  };

  const gradeFromLive = (card: LiveClassroomStudent) => {
    setStudentId(card.studentId);
    setLevelId(card.levelId);
    const latest = data.evaluations.find(
      (evaluation) => evaluation.studentId === card.studentId,
    );
    setScores({
      melody: card.melody,
      harmony: card.harmony,
      rhythm: card.rhythm,
      posture: latest?.posture ?? 0,
    });
    setResult(null);
    setEvalOpen(true);
  };

  const regenerateCode = async (id: string) => {
    if (codeBusy) return;
    setCodeBusy(id);
    setCodeResult(null);
    const response = await regenerateStudentCodeAction({ studentId: id });
    if (response.ok) {
      setCodeResult({
        tone: "success",
        message: `Nuevo código de acceso: ${response.data.code}`,
      });
      router.refresh();
    } else {
      setCodeResult({ tone: "error", message: response.error });
    }
    setCodeBusy(null);
  };

  const backupLabel =
    backupState === "synced"
      ? "Respaldo sincronizado"
      : backupState === "syncing"
        ? "Sincronizando respaldo…"
        : backupState === "error"
          ? "Respaldo pendiente"
          : "Respaldo en este dispositivo";

  return (
    <div className="space-y-5">
      {/* Header */}
      <header className="flex items-center justify-between gap-3">
        <h1 className="font-display text-[26px] font-bold leading-tight tracking-[-0.02em] text-[#0F172A]">
          Panel del Profesor
        </h1>
        <button
          type="button"
          onClick={() => void logout()}
          disabled={loggingOut}
          className="inline-flex h-9 flex-none items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-white px-3.5 text-[12px] font-semibold text-[#5B6B82] transition-colors hover:text-[#0F172A] disabled:opacity-50"
        >
          <LogOut size={13} />
          {loggingOut ? "Saliendo…" : "Salir"}
        </button>
      </header>

      {/* Capsule tab selector */}
      <div
        className="grid grid-cols-3 gap-1 rounded-full border border-[#E2E8F0] bg-white p-1 shadow-[0_4px_16px_rgba(15,23,42,0.04)]"
        role="tablist"
        aria-label="Secciones del panel"
      >
        {[
          { id: "alumnos" as const, label: "Alumnos" },
          { id: "envivo" as const, label: "En vivo" },
          { id: "asistencia" as const, label: "Asistencia" },
        ].map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(item.id)}
              className={cn(
                "min-h-[40px] rounded-full text-[13px] font-semibold transition-colors",
                active
                  ? "bg-[#0B0F19] text-white"
                  : "text-[#5B6B82] hover:text-[#0F172A]",
              )}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {data.source === "unavailable" && (
        <InlineNotice tone="warning">
          SQLite no responde ahora mismo. La evaluación queda en pausa, pero
          puedes seguir añadiendo alumnos en este dispositivo.
        </InlineNotice>
      )}

      {tab === "alumnos" && (
        <div className="space-y-4">
          <TeacherMissionCard />
          {/* 2 compact metric cards */}
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-3xl border border-[#E2E8F0] bg-white p-4 shadow-[0_10px_30px_rgba(15,23,42,0.06)]">
              <div className="flex items-center gap-2 text-[#5B6B82]">
                <Users size={15} className="text-[#2563EB]" />
                <span className="text-[12px] font-medium">alumnos</span>
              </div>
              <p className="mt-2 font-display text-[28px] font-bold leading-none tabular-nums text-[#0F172A]">
                {visibleStudents.length}
              </p>
            </div>
            <div className="rounded-3xl border border-[#E2E8F0] bg-white p-4 shadow-[0_10px_30px_rgba(15,23,42,0.06)]">
              <div className="flex items-center gap-2 text-[#5B6B82]">
                <span className="h-2 w-2 rounded-full bg-[#10B981]" />
                <span className="text-[12px] font-medium">en vivo ahora</span>
              </div>
              <p className="mt-2 font-display text-[28px] font-bold leading-none tabular-nums text-[#0F172A]">
                {liveCount}
              </p>
            </div>
          </div>

          {/* Clickable backup status row */}
          <div className="rounded-3xl border border-[#E2E8F0] bg-white p-3.5 shadow-[0_10px_30px_rgba(15,23,42,0.06)]">
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setShowBackupDetail((value) => !value)}
                className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
              >
                <span
                  className={cn(
                    "grid h-9 w-9 flex-none place-items-center rounded-full",
                    backupState === "synced"
                      ? "bg-emerald-50 text-[#10B981]"
                      : "bg-[#EAF1FF] text-[#2563EB]",
                  )}
                >
                  {backupState === "synced" ? (
                    <CheckCircle2 size={16} />
                  ) : (
                    <CloudUpload size={16} />
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-semibold text-[#0F172A]">
                    {backupLabel}
                  </span>
                  <span className="block text-[11px] text-[#5B6B82]">
                    Toca para ver detalles y exportar
                  </span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => void backupToServer()}
                disabled={backupState === "syncing"}
                className="flex-none rounded-full bg-[#EAF1FF] px-3.5 py-1.5 text-[12px] font-semibold text-[#2563EB] transition-colors hover:bg-[#DBEAFE] disabled:opacity-50"
              >
                {backupState === "syncing" ? "Sincronizando…" : "Sincronizar"}
              </button>
            </div>
            {showBackupDetail && (
              <div className="mt-3 border-t border-[#E2E8F0] pt-3">
                <BackupPanel />
              </div>
            )}
          </div>

          {/* Student list header + discrete "+ Nuevo" button */}
          <div className="flex items-center justify-between pt-1">
            <h2 className="font-display text-[17px] font-bold text-[#0F172A]">
              Alumnos
            </h2>
            <button
              type="button"
              onClick={() => {
                setShowAdd((value) => !value);
                setAddResult(null);
              }}
              aria-expanded={showAdd}
              className="inline-flex h-8 items-center gap-1 rounded-full border border-[#E2E8F0] bg-white px-3 text-[12px] font-semibold text-[#2563EB] shadow-sm transition-colors hover:bg-[#EAF1FF]"
            >
              <Plus size={13} />
              {showAdd ? "Cerrar" : "Nuevo"}
            </button>
          </div>

          <AnimatePresence>
            {showAdd && (
              <motion.form
                id="nuevo-alumno"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                onSubmit={submitStudent}
                noValidate
                className="overflow-hidden"
              >
                <div className="neu-card space-y-3 p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-[12px] font-bold text-[#0F172A]">
                      Nuevo alumno
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowAdd(false)}
                      aria-label="Cerrar formulario"
                      className="grid h-7 w-7 place-items-center rounded-full text-[#5B6B82] hover:bg-[#F5F7FC]"
                    >
                      <X size={14} />
                    </button>
                  </div>

                  <Field label="Nombre completo">
                    <input
                      className="neu-input"
                      value={newStudent.name}
                      onChange={(event) =>
                        setNewStudent((current) => ({
                          ...current,
                          name: event.target.value,
                        }))
                      }
                      placeholder="Nombre y apellidos"
                      minLength={2}
                      maxLength={80}
                      required
                    />
                  </Field>

                  <div className="grid grid-cols-3 gap-2">
                    <Field label="Edad" hint="años">
                      <input
                        className="neu-input"
                        type="number"
                        inputMode="numeric"
                        min={3}
                        max={99}
                        value={newStudent.age}
                        onChange={(event) =>
                          setNewStudent((current) => ({
                            ...current,
                            age: event.target.value,
                          }))
                        }
                        placeholder="—"
                      />
                    </Field>
                    <Field label="Nivel">
                      <SelectShell>
                        <select
                          className="neu-input appearance-none pr-8"
                          value={newStudent.level}
                          onChange={(event) =>
                            setNewStudent((current) => ({
                              ...current,
                              level: Number(event.target.value),
                            }))
                          }
                        >
                          {LEVELS.map((level) => (
                            <option key={level.id} value={level.ordinal}>
                              {String(level.ordinal).padStart(2, "0")}
                            </option>
                          ))}
                        </select>
                      </SelectShell>
                    </Field>
                    <Field label="Meta" hint="min">
                      <input
                        className="neu-input"
                        type="number"
                        min={30}
                        max={600}
                        step={15}
                        value={newStudent.weeklyGoalMinutes}
                        onChange={(event) =>
                          setNewStudent((current) => ({
                            ...current,
                            weeklyGoalMinutes: Number(event.target.value),
                          }))
                        }
                      />
                    </Field>
                  </div>

                  <Field label="Notas privadas" hint="solo profesor">
                    <textarea
                      className="neu-input min-h-[64px] resize-none leading-relaxed"
                      value={newStudent.notes}
                      onChange={(event) =>
                        setNewStudent((current) => ({
                          ...current,
                          notes: event.target.value,
                        }))
                      }
                      placeholder="Cómo aprende, qué le motiva…"
                      maxLength={800}
                    />
                  </Field>

                  <button
                    type="submit"
                    disabled={adding}
                    className="neu-button neu-button--primary w-full disabled:opacity-50"
                  >
                    {adding ? "Guardando…" : "Añadir alumno"}
                  </button>
                </div>
              </motion.form>
            )}
          </AnimatePresence>

          {addResult && (
            <InlineNotice
              tone={
                addResult.tone === "success"
                  ? "info"
                  : addResult.tone === "warning"
                    ? "warning"
                    : "error"
              }
            >
              <div className="flex items-center justify-between gap-2">
                <span>{addResult.message}</span>
                {pendingStudents.length > 0 && addResult.tone !== "error" && (
                  <button
                    type="button"
                    onClick={() => void flushPendingStudents(pendingStudents)}
                    disabled={retryingStudents}
                    className="rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0F172A] shadow-sm"
                  >
                    {retryingStudents ? "Reintentando…" : "Reintentar"}
                  </button>
                )}
              </div>
            </InlineNotice>
          )}

          {visibleStudents.length === 0 && (
            <p className="rounded-3xl border border-[#E2E8F0] bg-white p-5 text-center text-[13px] text-[#5B6B82]">
              Todavía no hay alumnos. Pulsa «+ Nuevo» para registrar el primero.
            </p>
          )}

          {/* Clean Student List */}
          <div className="space-y-2.5">
            {visibleStudents.map((student) => {
              const pending = pendingById.get(student.id);
              const open = editingId === student.id;
              const code = pending
                ? pending.code
                : (data.studentCodes[student.id] ?? "—");

              return (
                <article
                  key={student.id}
                  className={cn(
                    "overflow-hidden rounded-3xl border bg-white shadow-[0_10px_30px_rgba(15,23,42,0.06)] transition-colors",
                    open ? "border-[#2563EB]" : "border-[#E2E8F0]",
                  )}
                >
                  <div className="flex items-center gap-3 px-4 py-3.5">
                    <span
                      className={cn(
                        "grid h-11 w-11 flex-none place-items-center rounded-full text-[13px] font-bold",
                        AVATAR_TONE[student.avatarTone] ?? AVATAR_TONE.sapphire,
                      )}
                    >
                      {student.initials}
                    </span>

                    <div className="min-w-0 flex-1">
                      <p className="truncate font-display text-[15px] font-bold text-[#0F172A]">
                        {student.name}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-2">
                        <span className="text-[12px] font-medium text-[#5B6B82]">
                          Nivel {student.currentLevel}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#EAF1FF] px-2.5 py-0.5 text-[11px] font-bold tracking-[0.06em] text-[#2563EB]">
                          <KeyRound size={10} />
                          {code}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-none items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openQuickEval(student.id)}
                        disabled={Boolean(pending) || disabled}
                        className="rounded-full bg-[#0B0F19] px-3.5 py-2 text-[12px] font-semibold text-white transition-colors hover:bg-[#172033] disabled:opacity-40"
                      >
                        Evaluar
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          open ? setEditingId(null) : openProfile(student)
                        }
                        disabled={Boolean(pending)}
                        aria-expanded={open}
                        aria-label={`Editar perfil de ${student.name}`}
                        className={cn(
                          "grid h-9 w-9 place-items-center rounded-full border transition-colors disabled:opacity-40",
                          open
                            ? "border-[#2563EB] bg-[#EAF1FF] text-[#2563EB]"
                            : "border-[#E2E8F0] bg-[#F5F7FC] text-[#5B6B82] hover:text-[#0F172A]",
                        )}
                      >
                        <NotebookPen size={14} />
                      </button>
                    </div>
                  </div>

                  <AnimatePresence initial={false}>
                    {open && profile && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        className="overflow-hidden border-t border-[#E2E8F0]"
                      >
                        <div className="space-y-4 bg-[#F5F7FC] p-4">
                          <form
                            onSubmit={(event) => {
                              void submitProfile(event, student.id);
                            }}
                            className="space-y-3"
                          >
                            <div className="grid grid-cols-[1fr_76px] gap-2">
                              <Field label="Nombre">
                                <input
                                  className="neu-input"
                                  value={profile.name}
                                  onChange={(event) =>
                                    setProfile((current) =>
                                      current
                                        ? { ...current, name: event.target.value }
                                        : current,
                                    )
                                  }
                                  minLength={2}
                                  maxLength={80}
                                  required
                                />
                              </Field>
                              <Field label="Edad">
                                <input
                                  className="neu-input"
                                  type="number"
                                  inputMode="numeric"
                                  min={3}
                                  max={99}
                                  value={profile.age}
                                  onChange={(event) =>
                                    setProfile((current) =>
                                      current
                                        ? { ...current, age: event.target.value }
                                        : current,
                                    )
                                  }
                                  placeholder="—"
                                />
                              </Field>
                            </div>

                            <div className="grid grid-cols-2 gap-2">
                              <Field label="Nivel">
                                <SelectShell>
                                  <select
                                    className="neu-input appearance-none pr-8"
                                    value={profile.level}
                                    onChange={(event) =>
                                      setProfile((current) =>
                                        current
                                          ? {
                                              ...current,
                                              level: Number(event.target.value),
                                            }
                                          : current,
                                      )
                                    }
                                  >
                                    {LEVELS.map((level) => (
                                      <option key={level.id} value={level.ordinal}>
                                        {String(level.ordinal).padStart(2, "0")} ·{" "}
                                        {level.title}
                                      </option>
                                    ))}
                                  </select>
                                </SelectShell>
                              </Field>
                              <Field label="Meta semanal" hint="min">
                                <input
                                  className="neu-input"
                                  type="number"
                                  min={30}
                                  max={600}
                                  step={15}
                                  value={profile.weeklyGoalMinutes}
                                  onChange={(event) =>
                                    setProfile((current) =>
                                      current
                                        ? {
                                            ...current,
                                            weeklyGoalMinutes: Number(
                                              event.target.value,
                                            ),
                                          }
                                        : current,
                                    )
                                  }
                                />
                              </Field>
                            </div>

                            <Field label="Notas privadas" hint="solo profesor">
                              <textarea
                                className="neu-input min-h-[64px] resize-none leading-relaxed"
                                value={profile.notes}
                                onChange={(event) =>
                                  setProfile((current) =>
                                    current
                                      ? { ...current, notes: event.target.value }
                                      : current,
                                  )
                                }
                                placeholder="Diagnóstico, motivación…"
                                maxLength={800}
                              />
                            </Field>

                            {profileResult && (
                              <p
                                className={cn(
                                  "text-[12px] font-medium",
                                  profileResult.tone === "success"
                                    ? "text-[#10B981]"
                                    : "text-red-600",
                                )}
                              >
                                {profileResult.message}
                              </p>
                            )}

                            <button
                              type="submit"
                              disabled={savingProfile || disabled}
                              className="neu-button w-full disabled:opacity-50"
                            >
                              <Save size={14} />
                              {savingProfile ? "Guardando…" : "Guardar perfil"}
                            </button>
                          </form>

                          <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#E2E8F0] bg-white p-3">
                            <div>
                              <p className="text-[11px] font-semibold text-[#5B6B82]">
                                Código de acceso
                              </p>
                              <p className="font-display text-[16px] font-bold tracking-[0.14em] text-[#0F172A]">
                                {data.studentCodes[student.id] ?? "—"}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => void regenerateCode(student.id)}
                              disabled={codeBusy !== null || disabled}
                              className="neu-button min-h-[38px] px-3 text-[12px] disabled:opacity-50"
                            >
                              <RefreshCw
                                size={12}
                                className={
                                  codeBusy === student.id ? "animate-spin" : undefined
                                }
                              />
                              Nuevo código
                            </button>
                          </div>

                          {codeResult && (
                            <p
                              className={cn(
                                "text-[12px] font-medium",
                                codeResult.tone === "success"
                                  ? "text-[#10B981]"
                                  : "text-red-600",
                              )}
                            >
                              {codeResult.message}
                            </p>
                          )}

                          <div>
                            <p className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold text-[#5B6B82]">
                              <Unlock size={12} />
                              Desbloquear nivel
                            </p>
                            <div className="grid grid-cols-4 gap-1.5">
                              {LEVELS.map((level) => {
                                const unlocked =
                                  level.ordinal <= student.currentLevel;
                                return (
                                  <button
                                    key={level.id}
                                    type="button"
                                    onClick={() =>
                                      void unlockLevel(student.id, level.ordinal)
                                    }
                                    disabled={
                                      disabled || unlocked || unlockBusy !== null
                                    }
                                    className={cn(
                                      "rounded-xl border py-1.5 text-[12px] font-semibold tabular-nums transition-colors",
                                      unlocked
                                        ? "border-[#DBEAFE] bg-[#EAF1FF] text-[#2563EB]"
                                        : "border-[#E2E8F0] bg-white text-[#5B6B82] hover:text-[#0F172A]",
                                    )}
                                  >
                                    N{level.ordinal}
                                  </button>
                                );
                              })}
                            </div>
                            {unlockNotice && (
                              <p className="mt-1.5 text-[12px] font-medium text-[#10B981]">
                                {unlockNotice.message}
                              </p>
                            )}
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {tab === "envivo" && <LiveClassroom onGrade={gradeFromLive} />}

      {tab === "asistencia" && (
        <div className="space-y-4">
          <BulkAttendance students={data.students} disabled={disabled} />

          <form
            onSubmit={submitAttendance}
            className="neu-card space-y-3 p-4"
          >
            <h2 className="font-display text-[16px] font-bold text-[#0F172A]">
              Asistencia individual
            </h2>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Alumno">
                <SelectShell>
                  <select
                    className="neu-input appearance-none pr-8"
                    value={attendanceForm.studentId}
                    onChange={(event) =>
                      setAttendanceForm((current) => ({
                        ...current,
                        studentId: event.target.value,
                      }))
                    }
                    disabled={disabled}
                    required
                  >
                    {data.students.map((student) => (
                      <option key={student.id} value={student.id}>
                        {student.name}
                      </option>
                    ))}
                  </select>
                </SelectShell>
              </Field>
              <Field label="Fecha">
                <input
                  type="date"
                  className="neu-input min-w-0 px-3 text-[13px]"
                  value={attendanceForm.date}
                  onChange={(event) =>
                    setAttendanceForm((current) => ({
                      ...current,
                      date: event.target.value,
                    }))
                  }
                  disabled={disabled}
                  required
                />
              </Field>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {[
                {
                  mode: "normal" as const,
                  icon: Sun,
                  label: "Clase normal",
                },
                {
                  mode: "unplugged" as const,
                  icon: MoonStar,
                  label: "Modo Sin Luz",
                },
              ].map((option) => {
                const active = attendanceForm.mode === option.mode;
                return (
                  <button
                    key={option.mode}
                    type="button"
                    onClick={() =>
                      setAttendanceForm((current) => ({
                        ...current,
                        mode: option.mode,
                      }))
                    }
                    disabled={disabled}
                    aria-pressed={active}
                    className={cn(
                      "flex items-center justify-center gap-2 rounded-2xl border py-2.5 text-[12px] font-semibold transition-colors",
                      active
                        ? "border-[#2563EB] bg-[#EAF1FF] text-[#2563EB]"
                        : "border-[#E2E8F0] bg-[#F5F7FC] text-[#5B6B82]",
                    )}
                  >
                    <option.icon size={14} />
                    {option.label}
                  </button>
                );
              })}
            </div>

            <Field label="Nota" hint="opcional">
              <input
                className="neu-input"
                value={attendanceForm.notes}
                onChange={(event) =>
                  setAttendanceForm((current) => ({
                    ...current,
                    notes: event.target.value,
                  }))
                }
                placeholder="Ej. Síncopa sin teclado"
                maxLength={400}
                disabled={disabled}
              />
            </Field>

            {attendanceResult && (
              <p
                className={cn(
                  "text-[12px] font-medium",
                  attendanceResult.tone === "success"
                    ? "text-[#10B981]"
                    : "text-red-600",
                )}
              >
                {attendanceResult.message}
              </p>
            )}

            <button
              type="submit"
              disabled={savingAttendance || disabled}
              className="neu-button neu-button--primary w-full disabled:opacity-50"
            >
              <CalendarCheck size={15} />
              {savingAttendance ? "Registrando…" : "Registrar asistencia"}
            </button>
          </form>

          {data.attendance.length > 0 && (
            <div className="neu-card divide-y divide-[#E2E8F0] overflow-hidden px-4">
              {data.attendance.slice(0, 8).map((record) => {
                const student = data.students.find(
                  (item) => item.id === record.studentId,
                );
                const unplugged = record.mode === "unplugged";
                return (
                  <div key={record.id} className="flex items-center gap-3 py-3">
                    <span
                      className={cn(
                        "grid h-8 w-8 flex-none place-items-center rounded-full",
                        unplugged
                          ? "bg-amber-50 text-amber-600"
                          : "bg-[#EAF1FF] text-[#2563EB]",
                      )}
                    >
                      {unplugged ? <MoonStar size={14} /> : <Sun size={14} />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-semibold text-[#0F172A]">
                        {student?.name ?? "Alumno"}
                      </p>
                      {record.notes && (
                        <p className="truncate text-[11px] text-[#5B6B82]">
                          {record.notes}
                        </p>
                      )}
                    </div>
                    <span className="flex-none text-[11px] font-medium text-[#5B6B82]">
                      {formatShortDate(record.date)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Quick Evaluation Bottom Sheet / Modal */}
      {evalOpen &&
        mounted &&
        createPortal(
          <div
            className="fixed inset-0 z-[90] flex items-end justify-center bg-[#0F172A]/40 p-0 backdrop-blur-sm sm:items-center sm:p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Evaluación rápida"
          >
            <motion.form
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              onSubmit={submitEvaluation}
              className="max-h-[90dvh] w-full max-w-[480px] space-y-4 overflow-y-auto rounded-t-3xl border border-[#E2E8F0] bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] shadow-[0_-10px_40px_rgba(15,23,42,0.16)] sm:rounded-3xl"
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#2563EB]">
                    Evaluación rápida
                  </p>
                  <h2 className="font-display text-[20px] font-bold text-[#0F172A]">
                    {selectedStudent?.name ?? "Alumno"}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setEvalOpen(false)}
                  aria-label="Cerrar evaluación"
                  className="grid h-9 w-9 place-items-center rounded-full bg-[#F5F7FC] text-[#5B6B82] hover:text-[#0F172A]"
                >
                  <X size={16} />
                </button>
              </div>

              <Field label="Nivel evaluado">
                <SelectShell>
                  <select
                    className="neu-input appearance-none pr-8"
                    value={levelId}
                    onChange={(event) => setLevelId(event.target.value)}
                    disabled={disabled}
                    required
                  >
                    {LEVELS.map((level) => (
                      <option key={level.id} value={level.id}>
                        {String(level.ordinal).padStart(2, "0")} · {level.title}
                      </option>
                    ))}
                  </select>
                </SelectShell>
              </Field>

              <div className="space-y-3">
                {(["rhythm", "melody", "harmony", "posture"] as RubricAxis[]).map(
                  (axis) => (
                    <RubricSlider
                      key={axis}
                      axis={axis}
                      value={scores[axis]}
                      onChange={(value) =>
                        setScores((current) => ({ ...current, [axis]: value }))
                      }
                      disabled={disabled}
                    />
                  ),
                )}
              </div>

              <Field label="Comentario" hint={`${feedback.length}/600`}>
                <textarea
                  className="neu-input min-h-[76px] resize-none leading-relaxed"
                  value={feedback}
                  onChange={(event) => setFeedback(event.target.value)}
                  placeholder="Qué escuchaste, qué mejorar…"
                  maxLength={600}
                  minLength={8}
                  required
                  disabled={disabled}
                />
              </Field>

              <button
                type="button"
                role="switch"
                aria-checked={unlockNext}
                onClick={() => setUnlockNext((value) => !value)}
                disabled={disabled}
                className="flex w-full items-center justify-between gap-3 rounded-2xl border border-[#E2E8F0] bg-[#F5F7FC] px-3.5 py-3 text-left"
              >
                <span className="text-[13px] font-semibold text-[#0F172A]">
                  Desbloquear siguiente nivel
                </span>
                <span
                  className={cn(
                    "relative h-6 w-11 flex-none rounded-full transition-colors",
                    unlockNext ? "bg-[#2563EB]" : "bg-[#CBD5E1]",
                  )}
                >
                  <span
                    className={cn(
                      "absolute top-[3px] h-4 w-4 rounded-full bg-white shadow transition-all",
                      unlockNext ? "left-[24px]" : "left-[3px]",
                    )}
                  />
                </span>
              </button>

              {result && (
                <InlineNotice
                  tone={result.tone === "success" ? "info" : "error"}
                >
                  {result.message}
                </InlineNotice>
              )}

              <button
                type="submit"
                disabled={saving || disabled}
                className="neu-button neu-button--primary w-full disabled:opacity-50"
              >
                <Save size={15} />
                {saving ? "Guardando…" : "Guardar evaluación"}
              </button>
            </motion.form>
          </div>,
          document.body,
        )}
    </div>
  );
}
