/**
 * Lightweight local storage helper for "Misión de la Semana" assigned by the
 * teacher. Kept client-side so it works 100% offline with zero DB migrations.
 */

export type TeacherMission = {
  nodeId: string;
  studentId: string | "all";
  note?: string;
  assignedAt: string;
};

const KEY = "leo.teacherMission.v1";
const EVENT = "leo-teacher-mission-changed";

export function readTeacherMission(studentId?: string): TeacherMission | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as TeacherMission;
    if (!parsed?.nodeId) return null;
    if (
      parsed.studentId === "all" ||
      (studentId && parsed.studentId === studentId)
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveTeacherMission(mission: TeacherMission) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(KEY, JSON.stringify(mission));
    window.dispatchEvent(new Event(EVENT));
  } catch {
    /* private mode */
  }
}

export function clearTeacherMission() {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(KEY);
    window.dispatchEvent(new Event(EVENT));
  } catch {
    /* private mode */
  }
}

export function subscribeTeacherMission(listener: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(EVENT, listener);
  window.addEventListener("storage", listener);
  return () => {
    window.removeEventListener(EVENT, listener);
    window.removeEventListener("storage", listener);
  };
}
