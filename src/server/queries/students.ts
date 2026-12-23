import "server-only";

import { and, asc, eq, gte, inArray, sql } from "drizzle-orm";
import type { Student } from "@/lib/academy";
import type { StudentProgressPackage } from "@/lib/progress-package";
import { getReadyDb, type AcademyDb } from "@/server/db/client";
import { sevenDaysAgoIso } from "@/server/db/practice";
import {
  curriculumProgress,
  lessonProgress,
  practiceSessions,
  skillScores,
  studentAccessCodes,
  students,
  xpLedger,
} from "@/server/db/schema";

export async function getWeeklyMinutesMap(
  db: AcademyDb,
  studentIds?: string[],
): Promise<Map<string, number>> {
  if (studentIds && studentIds.length === 0) return new Map();

  const sinceIso = sevenDaysAgoIso();
  const condition = studentIds
    ? studentIds.length === 1
      ? and(
          eq(practiceSessions.studentId, studentIds[0]),
          gte(practiceSessions.createdAt, sinceIso),
        )
      : and(
          inArray(practiceSessions.studentId, studentIds),
          gte(practiceSessions.createdAt, sinceIso),
        )
    : gte(practiceSessions.createdAt, sinceIso);

  const rows = await db
    .select({
      studentId: practiceSessions.studentId,
      minutes: sql<number>`coalesce(sum(${practiceSessions.minutes}), 0)`,
    })
    .from(practiceSessions)
    .where(condition)
    .groupBy(practiceSessions.studentId);

  return new Map(rows.map((row) => [row.studentId, Number(row.minutes) || 0]));
}

export function rowToStudent(
  row: typeof students.$inferSelect,
  redact = false,
  weeklyMinutesOverride?: number,
): Student {
  return {
    id: row.id,
    name: row.name,
    firstName: row.firstName,
    initials: row.initials,
    avatarTone: row.avatarTone,
    currentLevel: row.currentLevel,
    age: row.age ?? null,
    teacherNotes: redact ? null : (row.teacherNotes ?? null),
    streakDays: row.streakDays,
    totalMinutes: row.totalMinutes,
    accuracy: row.accuracy,
    weeklyMinutes: weeklyMinutesOverride ?? row.weeklyMinutes,
    weeklyGoalMinutes: row.weeklyGoalMinutes,
    joinedAt: row.joinedAt,
    updatedAt: row.updatedAt,
  };
}

export async function getStudentById(
  id: string,
  redact = true,
): Promise<Student | null> {
  try {
    const db = await getReadyDb();
    const [rows, weeklyMap] = await Promise.all([
      db.select().from(students).where(eq(students.id, id)).limit(1),
      getWeeklyMinutesMap(db, [id]),
    ]);
    const row = rows[0];
    return row ? rowToStudent(row, redact, weeklyMap.get(id) ?? 0) : null;
  } catch {
    return null;
  }
}

export async function getStudentCodes(): Promise<Record<string, string>> {
  try {
    const db = await getReadyDb();
    const rows = await db
      .select({
        studentId: studentAccessCodes.studentId,
        code: studentAccessCodes.code,
      })
      .from(studentAccessCodes)
      .orderBy(asc(studentAccessCodes.studentId));
    return Object.fromEntries(rows.map((row) => [row.studentId, row.code]));
  } catch {
    return {};
  }
}

/**
 * The whole progress package of one student, read in a single pass.
 *
 * Database errors propagate to callers so `fetchStudentProgressAction` can
 * distinguish `DB_UNAVAILABLE` from a genuinely missing student (`NOT_FOUND`).
 */
export async function getStudentProgressPackage(
  studentId: string,
): Promise<StudentProgressPackage | null> {
  const db = await getReadyDb();
  const [studentRows, lessonRows, curriculumRows, scoreRows, xpRows, weeklyMap] =
    await Promise.all([
      db.select().from(students).where(eq(students.id, studentId)).limit(1),
      db
        .select()
        .from(lessonProgress)
        .where(eq(lessonProgress.studentId, studentId)),
      db
        .select()
        .from(curriculumProgress)
        .where(eq(curriculumProgress.studentId, studentId)),
      db.select().from(skillScores).where(eq(skillScores.studentId, studentId)),
      db.select().from(xpLedger).where(eq(xpLedger.studentId, studentId)),
      getWeeklyMinutesMap(db, [studentId]),
    ]);

  const studentRow = studentRows[0];
  if (!studentRow) return null;

  return {
    student: rowToStudent(studentRow, true, weeklyMap.get(studentId) ?? 0),
    lessonProgress: lessonRows
      .map((row) => ({
        levelId: row.levelId,
        status: row.status,
        progress: row.progress,
        minutesPracticed: row.minutesPracticed,
        updatedAt: row.updatedAt,
      }))
      .sort((left, right) => left.levelId.localeCompare(right.levelId)),
    curriculumProgress: curriculumRows
      .map((row) => ({
        nodeId: row.nodeId,
        branch: row.branch,
        level: row.level,
        stars: Math.min(3, Math.max(1, row.stars)) as 1 | 2 | 3,
        accuracy: row.accuracy,
        updatedAt: row.updatedAt,
      }))
      .sort((left, right) => left.nodeId.localeCompare(right.nodeId)),
    skillScores: scoreRows
      .map((row) => ({
        clientId: row.id,
        skill: row.skill,
        score: row.score,
        source: row.source,
        createdAt: row.createdAt,
      }))
      .sort((left, right) => left.createdAt.localeCompare(right.createdAt)),
    xpLedger: xpRows
      .map((row) => ({
        clientId: row.id,
        amount: row.amount,
        source: row.source,
        detail: row.detail,
        createdAt: row.createdAt,
      }))
      .sort((left, right) => left.createdAt.localeCompare(right.createdAt)),
    readAt: new Date().toISOString(),
  };
}
