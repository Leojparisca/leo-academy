"use server";

import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import {
  CURRICULUM_BY_ID,
  getCurriculumOrExamMeta,
} from "@/data/curriculum";
import type { ActionResult, Student } from "@/lib/academy";
import type { StudentProgressPackage } from "@/lib/progress-package";
import { scoreRowId, xpRowId } from "@/lib/sync-keys";
import { getStudentSessionId } from "@/server/auth/student-session";
import { isTeacherAuthenticated } from "@/server/auth/teacher-session";
import { getReadyDb } from "@/server/db/client";
import { persistPractice } from "@/server/db/practice";
import {
  getStudentProgressPackage,
  getWeeklyMinutesMap,
  rowToStudent,
} from "@/server/queries/students";
import {
  curriculumProgress,
  skillScores,
  students,
  xpLedger,
} from "@/server/db/schema";

const practiceSchema = z.object({
  clientId: z.string().min(8).max(80),
  studentId: z.string().min(3).max(80),
  levelId: z.string().regex(/^level-\d{2}$/),
  minutes: z.number().int().min(1).max(180),
  skill: z.enum(["melody", "harmony", "rhythm"]),
  score: z.number().int().min(0).max(100),
  createdAt: z.string().min(10).max(40),
});

export async function fetchStudentsAction(): Promise<
  ActionResult<Student[]>
> {
  try {
    const teacher = await isTeacherAuthenticated();
    const sessionId = await getStudentSessionId();

    if (!teacher && !sessionId) {
      return {
        ok: false,
        error: "Abre tu perfil de alumno para ver tu progreso.",
        code: "UNAUTHORIZED",
      };
    }

    const db = await getReadyDb();
    const [rows, weeklyMap] = await Promise.all([
      teacher
        ? db.select().from(students)
        : db
            .select()
            .from(students)
            .where(eq(students.id, sessionId!))
            .limit(1),
      getWeeklyMinutesMap(db, teacher ? undefined : [sessionId!]),
    ]);

    const data: Student[] = rows
      .map((row) =>
        rowToStudent(row, !teacher, weeklyMap.get(row.id) ?? 0),
      )
      .sort((a, b) => a.name.localeCompare(b.name, "es"));
    return { ok: true, data };
  } catch (error) {
    console.error("[leo] No se pudieron leer los alumnos", error);
    return {
      ok: false,
      error: "No se pudo contactar con la academia.",
      code: "DB_UNAVAILABLE",
    };
  }
}

/**
 * Reads the signed-in student's whole progress package.
 *
 * There is no `studentId` argument and no teacher branch on purpose: the only
 * identity this action trusts is the HMAC cookie, so the response can never
 * describe a different student than the one holding the session.
 */
export async function fetchStudentProgressAction(): Promise<
  ActionResult<StudentProgressPackage>
> {
  const sessionId = await getStudentSessionId();
  if (!sessionId) {
    return {
      ok: false,
      error: "Abre tu perfil de alumno para ver tu progreso.",
      code: "UNAUTHORIZED",
    };
  }

  try {
    const pkg = await getStudentProgressPackage(sessionId);
    if (!pkg) {
      return {
        ok: false,
        error: "No encontramos tu perfil en la academia.",
        code: "NOT_FOUND",
      };
    }
    return { ok: true, data: pkg };
  } catch (error) {
    console.error("[leo] No se pudo leer el progreso del alumno", error);
    return {
      ok: false,
      error: "No pudimos traer tu progreso. Tus datos siguen aquí.",
      code: "DB_UNAVAILABLE",
    };
  }
}

async function canWriteStudent(studentId: string) {
  if (await isTeacherAuthenticated()) return true;
  const sessionId = await getStudentSessionId();
  return Boolean(sessionId && sessionId === studentId);
}

export async function logPracticeAction(
  input: unknown,
): Promise<ActionResult<{ minutes: number }>> {
  const parsed = practiceSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: "La práctica no tiene un formato válido.",
      code: "INVALID_INPUT",
    };
  }

  if (!(await canWriteStudent(parsed.data.studentId))) {
    return {
      ok: false,
      error: "No puedes guardar práctica de otro alumno.",
      code: "UNAUTHORIZED",
    };
  }

  try {
    const db = await getReadyDb();
    const outcome = await db.transaction((tx) =>
      persistPractice(tx, parsed.data),
    );
    if (outcome === "rejected" || outcome === "conflict") {
      // The academy does not know the student or the level. Report failure so
      // the device keeps the session in its outbox instead of losing it.
      return {
        ok: false,
        error: "La academia no reconoce a este alumno o este nivel.",
        code: "NOT_FOUND",
      };
    }
    return { ok: true, data: { minutes: parsed.data.minutes } };
  } catch (error) {
    console.error("[leo] Error al guardar práctica", error);
    return {
      ok: false,
      error: "No se pudo guardar la práctica en la academia.",
      code: "DB_ERROR",
    };
  }
}

export async function syncPracticeSessionsAction(
  items: unknown,
): Promise<
  ActionResult<{ synced: number; rejected: number; rejectedClientIds: string[] }>
> {
  const parsed = z.array(practiceSchema).max(50).safeParse(items);
  if (!parsed.success) {
    return {
      ok: false,
      error: "La cola offline contiene datos inválidos.",
      code: "INVALID_QUEUE",
    };
  }

  const teacher = await isTeacherAuthenticated();
  if (!teacher) {
    const sessionId = await getStudentSessionId();
    const foreign = parsed.data.some(
      (item) => !sessionId || item.studentId !== sessionId,
    );
    if (foreign) {
      return {
        ok: false,
        error: "La cola contiene práctica de otro alumno.",
        code: "UNAUTHORIZED",
      };
    }
  }

  try {
    const db = await getReadyDb();
    const counts = await db.transaction(async (tx) => {
      let synced = 0;
      let rejected = 0;
      const rejectedClientIds: string[] = [];
      for (const item of parsed.data) {
        const outcome = await persistPractice(tx, item, "offline");
        if (outcome === "rejected" || outcome === "conflict") {
          rejected += 1;
          rejectedClientIds.push(item.clientId);
        } else {
          synced += 1;
        }
      }
      return { synced, rejected, rejectedClientIds };
    });

    return { ok: true, data: counts };
  } catch (error) {
    console.error("[leo] Error al sincronizar la cola offline", error);
    return {
      ok: false,
      error: "No se pudo sincronizar. La cola sigue a salvo.",
      code: "SYNC_ERROR",
    };
  }
}

const curriculumSyncSchema = z.object({
  clientId: z.string().min(8).max(80),
  studentId: z.string().min(3).max(80),
  nodeId: z
    .string()
    .regex(/^(cur-(ritmo|melodia|armonia)-\d{1,2}|exam-mod-\d{1,2})$/),
  stars: z.number().int().min(1).max(3),
  accuracy: z.number().int().min(0).max(100),
  xp: z.number().int().min(0).max(10_000),
  createdAt: z.string().min(8).max(40),
});

export async function syncCurriculumResultAction(
  input: unknown,
): Promise<ActionResult<{ nodeId: string }>> {
  const parsed = curriculumSyncSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: "El resultado de la lección no tiene un formato válido.",
      code: "INVALID_INPUT",
    };
  }

  const data = parsed.data;
  if (!(await canWriteStudent(data.studentId))) {
    return {
      ok: false,
      error: "No puedes guardar progreso de otro alumno.",
      code: "UNAUTHORIZED",
    };
  }

  const node = getCurriculumOrExamMeta(data.nodeId);
  if (!node) {
    return {
      ok: false,
      error: "Lección no reconocida.",
      code: "NOT_FOUND",
    };
  }

  const skill =
    node.branch === "ritmo"
      ? ("rhythm" as const)
      : node.branch === "melodia"
        ? ("melody" as const)
        : ("harmony" as const);

  try {
    const db = await getReadyDb();
    const saved = await db.transaction(async (tx) => {
      const studentRows = await tx
        .select({ id: students.id })
        .from(students)
        .where(eq(students.id, data.studentId))
        .limit(1);
      if (!studentRows[0]) return false;

      await tx
        .insert(curriculumProgress)
        .values({
          id: `curriculum_${data.studentId}_${node.id}`,
          studentId: data.studentId,
          nodeId: node.id,
          branch: node.branch,
          level: node.level,
          stars: data.stars,
          accuracy: data.accuracy,
          createdAt: data.createdAt,
          updatedAt: data.createdAt,
        })
        .onConflictDoUpdate({
          target: [curriculumProgress.studentId, curriculumProgress.nodeId],
          set: {
            stars: sql`max(${curriculumProgress.stars}, ${data.stars})`,
            accuracy: sql`max(${curriculumProgress.accuracy}, ${data.accuracy})`,
            updatedAt: sql`max(${curriculumProgress.updatedAt}, ${data.createdAt})`,
          },
        });

      await tx
        .insert(xpLedger)
        .values({
          id: xpRowId(data.clientId),
          studentId: data.studentId,
          amount: data.xp,
          source: "lesson",
          detail: node.title,
          createdAt: data.createdAt,
          syncedFrom: "device",
        })
        .onConflictDoNothing();

      await tx
        .insert(skillScores)
        .values({
          id: scoreRowId(data.clientId),
          studentId: data.studentId,
          skill,
          score: data.accuracy,
          source: "lesson",
          createdAt: data.createdAt,
          syncedFrom: "offline",
        })
        .onConflictDoNothing();

      return true;
    });

    if (!saved) {
      return {
        ok: false,
        error: "Alumno no encontrado en la academia.",
        code: "NOT_FOUND",
      };
    }

    return { ok: true, data: { nodeId: node.id } };
  } catch (error) {
    console.error("[leo] Error al sincronizar lección", error);
    return {
      ok: false,
      error: "No se pudo sincronizar la lección.",
      code: "DB_ERROR",
    };
  }
}
