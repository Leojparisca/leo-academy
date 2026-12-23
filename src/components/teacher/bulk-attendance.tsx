"use client";

import { AnimatePresence, motion } from "framer-motion";
import {
  CalendarCheck,
  Check,
  MoonStar,
  Sparkles,
  Sun,
  Users,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import type { AttendanceMode, Student } from "@/lib/academy";
import {
  markAttendanceSynced,
  saveAttendanceBatchLocal,
} from "@/lib/local-db";
import { saveClassAttendanceAction } from "@/server/actions/teacher";
import { cn } from "@/lib/utils";

function todayISO() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 10);
}

type Notice = {
  tone: "success" | "error" | "warning";
  message: string;
} | null;

export function BulkAttendance({
  students,
  disabled = false,
}: {
  students: Student[];
  disabled?: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [form, setForm] = useState({
    date: todayISO(),
    mode: "normal" as AttendanceMode,
    notes: "",
  });
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState<Notice>(null);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const openModal = () => {
    setForm({ date: todayISO(), mode: "normal", notes: "" });
    setSelected(new Set(students.map((student) => student.id)));
    setResult(null);
    setOpen(true);
  };

  const toggle = (studentId: string) => {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(studentId)) next.delete(studentId);
      else next.add(studentId);
      return next;
    });
  };

  const selectedIds = students
    .filter((student) => selected.has(student.id))
    .map((student) => student.id);

  const save = async () => {
    if (saving) return;
    if (!selectedIds.length) {
      setResult({
        tone: "error",
        message: "Marca al menos un alumno presente.",
      });
      return;
    }
    setSaving(true);
    setResult(null);

    const notes = form.notes.trim() || null;
    let localSaved = 0;
    try {
      localSaved = await saveAttendanceBatchLocal({
        date: form.date,
        mode: form.mode,
        notes,
        studentIds: selectedIds,
      });
    } catch {
      // IndexedDB can be blocked in private mode; SQLite is still the source
      // of truth, so the server write continues.
    }

    const response = await saveClassAttendanceAction({
      date: form.date,
      mode: form.mode,
      notes,
      studentIds: selectedIds,
    });

    if (response.ok) {
      try {
        await markAttendanceSynced(form.date, selectedIds);
      } catch {
        /* The next class save will retry the local mirror. */
      }
      setResult({
        tone: "success",
        message: `${response.data.saved} ${
          response.data.saved === 1 ? "alumno registrado" : "alumnos registrados"
        } · ${
          response.data.mode === "unplugged" ? "Modo Sin Luz" : "Clase normal"
        }.`,
      });
      router.refresh();
    } else {
      setResult({
        tone: "warning",
        message:
          localSaved > 0
            ? `Guardado en este dispositivo (${localSaved}). ${response.error}`
            : response.error,
      });
    }
    setSaving(false);
  };

  return (
    <>
      <div className="mt-3 flex items-center gap-3 rounded-3xl border border-[#E2E8F0] bg-white p-4 shadow-[0_10px_30px_rgba(15,23,42,0.06)]">
        <span className="grid h-11 w-11 flex-none place-items-center rounded-full border border-[#DBEAFE] bg-[#EAF1FF] text-[#2563EB]">
          <Users size={19} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[14px] font-bold leading-tight text-[#0F172A]">
            Pasar Lista Grupal
          </p>
          <p className="mt-0.5 text-[12px] text-[#5B6B82]">
            Toda la clase en un toque
          </p>
        </div>
        <button
          type="button"
          onClick={openModal}
          disabled={disabled || students.length === 0}
          className="flex h-11 min-h-0 flex-none items-center gap-1.5 rounded-full bg-[#0B0F19] px-4 text-[12px] font-bold text-white transition-colors hover:bg-[#172033] disabled:opacity-50"
        >
          <CalendarCheck size={14} />
          Pasar lista
        </button>
      </div>

      {mounted &&
        createPortal(
          <AnimatePresence>
            {open && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 z-[120] flex items-end justify-center bg-[#0F172A]/40 p-0 backdrop-blur-sm sm:items-center sm:p-5"
                role="presentation"
                onPointerDown={(event) => {
                  if (event.target === event.currentTarget) setOpen(false);
                }}
              >
                <motion.div
                  initial={{ y: 40, opacity: 0, scale: 0.98 }}
                  animate={{ y: 0, opacity: 1, scale: 1 }}
                  exit={{ y: 30, opacity: 0, scale: 0.98 }}
                  transition={{ type: "spring", stiffness: 380, damping: 34 }}
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="bulk-attendance-title"
                  className="flex max-h-[92dvh] w-full max-w-[460px] flex-col overflow-hidden rounded-t-3xl border border-[#E2E8F0] bg-white shadow-[0_20px_50px_rgba(15,23,42,0.14)] sm:rounded-3xl"
                >
                  <header className="flex items-start justify-between gap-3 border-b border-[#E2E8F0] px-5 py-4">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#5B6B82]">
                        Asistencia del salón
                      </p>
                      <h2
                        id="bulk-attendance-title"
                        className="mt-1.5 font-display text-2xl font-bold leading-tight text-[#0F172A]"
                      >
                        Pasar Lista Grupal
                      </h2>
                      <p className="mt-1 text-[12px] text-[#5B6B82]">
                        {students.length} alumnos · guarda local y nube a la vez
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setOpen(false)}
                      aria-label="Cerrar pasar lista"
                      className="grid h-10 w-10 flex-none place-items-center rounded-full border border-[#E2E8F0] bg-[#F5F7FC] text-[#5B6B82] transition-colors hover:text-[#0F172A]"
                    >
                      <X size={17} />
                    </button>
                  </header>

                  <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-5 py-4">
                    <div className="grid grid-cols-2 gap-2">
                      <label className="block">
                        <span className="mb-1.5 block text-[11px] font-semibold text-[#5B6B82]">
                          Fecha
                        </span>
                        <input
                          type="date"
                          className="neu-input min-w-0 px-2.5 text-[12px]"
                          value={form.date}
                          onChange={(event) =>
                            setForm((current) => ({
                              ...current,
                              date: event.target.value,
                            }))
                          }
                          required
                        />
                      </label>
                      <div>
                        <span className="mb-1.5 block text-[11px] font-semibold text-[#5B6B82]">
                          Modalidad
                        </span>
                        <div className="grid grid-cols-2 gap-1">
                          {[
                            {
                              mode: "normal" as const,
                              icon: Sun,
                              label: "Normal",
                            },
                            {
                              mode: "unplugged" as const,
                              icon: MoonStar,
                              label: "Sin Luz",
                            },
                          ].map((option) => {
                            const active = form.mode === option.mode;
                            return (
                              <button
                                key={option.mode}
                                type="button"
                                onClick={() =>
                                  setForm((current) => ({
                                    ...current,
                                    mode: option.mode,
                                  }))
                                }
                                aria-pressed={active}
                                className={cn(
                                  "flex min-h-[38px] items-center justify-center gap-1 rounded-xl border px-1.5 text-[11px] font-semibold transition-colors",
                                  active
                                    ? "border-[#2563EB] bg-[#EAF1FF] text-[#2563EB]"
                                    : "border-[#E2E8F0] bg-[#F5F7FC] text-[#5B6B82]",
                                )}
                              >
                                <option.icon
                                  size={12}
                                  className={active ? "text-[#2563EB]" : "text-[#5B6B82]"}
                                />
                                {option.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    <label className="block">
                      <span className="mb-1.5 block text-[11px] font-semibold text-[#5B6B82]">
                        Nota del día
                      </span>
                      <input
                        className="neu-input"
                        value={form.notes}
                        onChange={(event) =>
                          setForm((current) => ({
                            ...current,
                            notes: event.target.value,
                          }))
                        }
                        placeholder="Ej. Conociendo el teclado y primeros acordes"
                        maxLength={400}
                      />
                    </label>

                    <div>
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <span className="text-[12px] font-semibold text-[#0F172A]">
                          Presentes ({selectedIds.length}/{students.length})
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              setSelected(
                                new Set(students.map((student) => student.id)),
                              )
                            }
                            className="rounded-full px-2 py-1 text-[11px] font-semibold text-[#2563EB] hover:text-[#1D4ED8]"
                          >
                            Marcar todos
                          </button>
                          <span className="text-[#CBD5E1]">·</span>
                          <button
                            type="button"
                            onClick={() => setSelected(new Set())}
                            className="rounded-full px-2 py-1 text-[11px] font-semibold text-[#5B6B82] hover:text-[#0F172A]"
                          >
                            Desmarcar
                          </button>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        {students.map((student) => {
                          const checked = selected.has(student.id);
                          return (
                            <label
                              key={student.id}
                              className={cn(
                                "flex min-h-[54px] cursor-pointer items-center gap-3 rounded-2xl border px-3 py-2 transition-colors",
                                checked
                                  ? "border-[#2563EB] bg-[#EAF1FF]"
                                  : "border-[#E2E8F0] bg-[#F5F7FC]",
                              )}
                            >
                              <input
                                type="checkbox"
                                className="sr-only"
                                checked={checked}
                                onChange={() => toggle(student.id)}
                                aria-label={`Marcar presente a ${student.name}`}
                              />
                              <span
                                aria-hidden
                                className={cn(
                                  "grid h-6 w-6 flex-none place-items-center rounded-full border transition-all",
                                  checked
                                    ? "border-[#2563EB] bg-[#2563EB] text-white"
                                    : "border-[#CBD5E1] bg-white text-transparent",
                                )}
                              >
                                <Check size={13} strokeWidth={3} />
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="block truncate text-[13px] font-semibold text-[#0F172A]">
                                  {student.name}
                                </span>
                                <span className="block text-[11px] font-medium text-[#5B6B82]">
                                  Nivel {student.currentLevel}
                                </span>
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    </div>

                    {result && (
                      <p
                        className={cn(
                          "flex items-start gap-1.5 rounded-2xl border px-3 py-2 text-[12px] leading-snug",
                          result.tone === "success"
                            ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                            : result.tone === "warning"
                              ? "border-amber-200 bg-amber-50 text-amber-800"
                              : "border-red-200 bg-red-50 text-red-700",
                        )}
                      >
                        {result.tone === "success" ? (
                          <Sparkles size={13} className="mt-0.5 flex-none" />
                        ) : null}
                        {result.message}
                      </p>
                    )}
                  </div>

                  <footer className="border-t border-[#E2E8F0] px-5 py-4">
                    <button
                      type="button"
                      onClick={() => void save()}
                      disabled={saving || selectedIds.length === 0}
                      className="neu-button neu-button--primary w-full text-[14px] disabled:opacity-50"
                    >
                      <CalendarCheck size={17} />
                      {saving
                        ? "Guardando asistencia…"
                        : "Guardar Asistencia de Clase"}
                    </button>
                  </footer>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </>
  );
}
