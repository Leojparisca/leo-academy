import "server-only";

import { eq, sql } from "drizzle-orm";
import { scoreRowId } from "@/lib/sync-keys";
import type { Tx } from "@/server/db/helpers";
import {
  lessonProgress,
  levels,
  practiceSessions,
  skillScores,
  students,
} from "@/server/db/schema";

export type PracticeRecordInput = {
  clientId: string;
  studentId: string;
  levelId: string;
  minutes: number;
  skill: "melody" | "harmony" | "rhythm";
  score: number;
  createdAt: string;
};

export function sevenDaysAgoIso(nowMs = Date.now()) {
  return new Date(nowMs - 7 * 24 * 60 * 60 * 1000).toISOString();
}

/**
 * Writes one practice session against an open transaction. Idempotent: the
 * client id is the primary key, so a retried Server Action or mobile sync
 * never double-counts minutes.
 */
export async function persistPractice(
  tx: Tx,
  input: PracticeRecordInput,
  source: "live" | "offline" = "live",
): Promise<"stored" | "duplicate" | "conflict" | "rejected"> {
  const studentRows = await tx
    .select({ id: students.id })
    .from(students)
    .where(eq(students.id, input.studentId))
    .limit(1);
  const levelRows = await tx
    .select({ id: levels.id })
    .from(levels)
    .where(eq(levels.id, input.levelId))
    .limit(1);

  if (!studentRows[0] || !levelRows[0]) return "rejected";

  const sessionId = `sess_${input.clientId}`;
  const priorSession = await tx
    .select({ studentId: practiceSessions.studentId })
    .from(practiceSessions)
    .where(eq(practiceSessions.id, sessionId))
    .limit(1);
  if (priorSession[0] && priorSession[0].studentId !== input.studentId) {
    return "conflict";
  }

  const scoreId = scoreRowId(input.clientId);
  const priorScore = await tx
    .select({ studentId: skillScores.studentId })
    .from(skillScores)
    .where(eq(skillScores.id, scoreId))
    .limit(1);
  if (priorScore[0] && priorScore[0].studentId !== input.studentId) {
    return "conflict";
  }

  const inserted = await tx
    .insert(practiceSessions)
    .values({
      id: sessionId,
      studentId: input.studentId,
      levelId: input.levelId,
      skill: input.skill,
      minutes: input.minutes,
      score: input.score,
      source,
      createdAt: input.createdAt,
    })
    .onConflictDoNothing();

  if (inserted.rowsAffected === 0) return "duplicate";

  const weekAgoIso = sevenDaysAgoIso();

  await tx
    .update(students)
    .set({
      totalMinutes: sql`${students.totalMinutes} + ${input.minutes}`,
      weeklyMinutes: sql`coalesce((select sum(${practiceSessions.minutes}) from ${practiceSessions} where ${practiceSessions.studentId} = ${input.studentId} and ${practiceSessions.createdAt} >= ${weekAgoIso}), 0)`,
      accuracy: sql`cast(round((${students.accuracy} * 4.0 + ${input.score}) / 5.0) as integer)`,
      updatedAt: input.createdAt,
    })
    .where(eq(students.id, input.studentId));

  await tx
    .insert(skillScores)
    .values({
      id: scoreId,
      studentId: input.studentId,
      skill: input.skill,
      score: input.score,
      source: "lesson",
      createdAt: input.createdAt,
      syncedFrom: source,
    })
    .onConflictDoNothing();

  await tx
    .insert(lessonProgress)
    .values({
      id: `progress_${input.studentId}_${input.levelId}`,
      studentId: input.studentId,
      levelId: input.levelId,
      status: "current",
      progress: 6,
      bestScore: input.score,
      minutesPracticed: input.minutes,
      lastPracticedAt: input.createdAt,
      updatedAt: input.createdAt,
    })
    .onConflictDoUpdate({
      target: [lessonProgress.studentId, lessonProgress.levelId],
      set: {
        progress: sql`min(100, ${lessonProgress.progress} + 6)`,
        minutesPracticed: sql`${lessonProgress.minutesPracticed} + ${input.minutes}`,
        bestScore: sql`max(${lessonProgress.bestScore}, ${input.score})`,
        lastPracticedAt: input.createdAt,
        updatedAt: input.createdAt,
      },
    });

  return "stored";
}
