import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { createClient } from "@libsql/client";

import {
  CURRICULUM_NODES,
  MODULE_EXAMS,
  getCurriculumOrExamMeta,
  unlockedLevel,
} from "../src/data/curriculum.ts";
import { nameMatchesStudent } from "../src/lib/student-match.ts";
import {
  countRejections,
  curriculumProgressKey,
  emptyRejections,
  lessonProgressKey,
  practiceSessionKey,
  scoreRowId,
  skillScoreKey,
  xpKey,
  xpRowId,
} from "../src/lib/sync-keys.ts";
import {
  createMobileTokenWithSecret,
  createStudentToken,
  createTeacherToken,
  verifyMobileCodeTag,
  verifyMobileTokenClaims,
  verifyStudentTokenWithCode,
  verifyTeacherToken,
} from "../src/server/auth/session-tokens.ts";

test("sync-keys produce canonical, timestamp-independent ids", () => {
  const clientId = "evt-abc-123456";
  assert.equal(scoreRowId(clientId), "score_evt-abc-123456");
  assert.equal(xpRowId(clientId), "xp_evt-abc-123456");
  assert.equal(practiceSessionKey({ clientId }), clientId);

  assert.equal(
    lessonProgressKey({ studentId: "stu_1", levelId: "level-02" }),
    "stu_1|level-02",
  );
  assert.equal(
    curriculumProgressKey({ studentId: "stu_1", nodeId: "cur-ritmo-1" }),
    "stu_1|cur-ritmo-1",
  );
  assert.equal(
    skillScoreKey({
      clientId,
      studentId: "stu_1",
      skill: "melody",
      score: 90,
      createdAt: "2026-01-01T00:00:00.000Z",
    }),
    clientId,
  );
  assert.equal(
    xpKey({
      clientId,
      studentId: "stu_1",
      source: "lesson",
      amount: 50,
      detail: "Ritmo",
      createdAt: "2026-01-01T00:00:00.000Z",
    }),
    clientId,
  );

  const rejections = emptyRejections();
  rejections.practiceSessions.push(clientId);
  rejections.xpLedger.push("xp-1");
  assert.equal(countRejections(rejections), 2);
});

test("student, mobile, and teacher session tokens verify and revoke on code rotation", () => {
  const studentSecret = "test-student-secret-at-least-32-chars";
  const mobileSecret = "test-mobile-secret-at-least-32-chars!";
  const teacherSecret = "test-teacher-secret-at-least-32-chars";
  const now = 1_700_000_000_000;

  // Student web session token + code rotation revocation
  const studentToken = createStudentToken("stu_ana", "ABCD", studentSecret, 60_000, now);
  assert.equal(
    verifyStudentTokenWithCode(studentToken, "ABCD", studentSecret, now + 1000),
    "stu_ana",
  );
  assert.equal(
    verifyStudentTokenWithCode(studentToken, "WXYZ", studentSecret, now + 1000),
    null,
  );
  assert.equal(
    verifyStudentTokenWithCode(studentToken, "ABCD", studentSecret, now + 120_000),
    null,
  );
  assert.equal(
    verifyStudentTokenWithCode(`${studentToken}tamper`, "ABCD", studentSecret, now + 1000),
    null,
  );

  // Mobile bearer token + code rotation revocation
  const nowSec = Math.floor(now / 1000);
  const mobileToken = createMobileTokenWithSecret("stu_ana", "ABCD", mobileSecret, 3600, nowSec);
  const claims = verifyMobileTokenClaims(mobileToken, mobileSecret, nowSec + 10);
  assert.ok(claims);
  assert.equal(claims.sub, "stu_ana");
  assert.equal(verifyMobileCodeTag(claims.codeTag, "ABCD", mobileSecret), true);
  assert.equal(verifyMobileCodeTag(claims.codeTag, "WXYZ", mobileSecret), false);
  assert.equal(verifyMobileTokenClaims(mobileToken, mobileSecret, nowSec + 7200), null);

  // Teacher session token
  const teacherToken = createTeacherToken(teacherSecret, 60_000, now);
  assert.equal(verifyTeacherToken(teacherToken, teacherSecret, now + 1000), true);
  assert.equal(verifyTeacherToken(teacherToken, teacherSecret, now + 120_000), false);
  assert.equal(verifyTeacherToken(`${teacherToken}x`, teacherSecret, now + 1000), false);
});

test("nameMatchesStudent normalizes accents, whitespace, and prefixes", () => {
  const student = { name: "José María Pérez", firstName: "José" };
  assert.equal(nameMatchesStudent("jose", student), true);
  assert.equal(nameMatchesStudent("  JOSÉ   maría ", student), true);
  assert.equal(nameMatchesStudent("Jose Maria Perez", student), true);
  assert.equal(nameMatchesStudent("María", student), false);
  assert.equal(nameMatchesStudent("   ", student), false);
});

test("sync persistence schema enforces idempotency and 7-day rolling weeklyMinutes", async () => {
  const client = createClient({ url: ":memory:" });
  const drizzleDir = path.resolve(process.cwd(), "drizzle");
  const migrationFiles = fs
    .readdirSync(drizzleDir)
    .filter((name) => name.endsWith(".sql"))
    .sort();

  for (const file of migrationFiles) {
    const sqlText = fs.readFileSync(path.join(drizzleDir, file), "utf8");
    for (const statement of sqlText.split("--> statement-breakpoint")) {
      const trimmed = statement.trim();
      if (trimmed) await client.execute(trimmed);
    }
  }

  const now = new Date();
  const nowIso = now.toISOString();
  const tenDaysAgoIso = new Date(now.getTime() - 10 * 24 * 60 * 60 * 1000).toISOString();
  const sevenDaysAgoIso = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();

  await client.execute({
    sql: "INSERT INTO students(id,name,first_name,initials,joined_at,updated_at) VALUES(?,?,?,?,?,?)",
    args: ["stu_1", "Ana Sol", "Ana", "AS", "2026-01-01", nowIso],
  });
  await client.execute({
    sql: "INSERT INTO levels(id,ordinal,title,subtitle,focus,minutes,xp,created_at) VALUES(?,?,?,?,?,?,?,?)",
    args: ["level-01", 1, "Pulso", "Base", "rhythm", 5, 25, nowIso],
  });

  const cidRecent = "client-recent-001";
  const cidOld = "client-old-001";

  // Insert a recent session twice with the same clientId -> second is ignored by PK.
  for (let attempt = 0; attempt < 2; attempt += 1) {
    await client.execute({
      sql: "INSERT OR IGNORE INTO practice_sessions(id,student_id,level_id,skill,minutes,score,source,created_at) VALUES(?,?,?,?,?,?,?,?)",
      args: [`sess_${cidRecent}`, "stu_1", "level-01", "rhythm", 4, 90, "offline", nowIso],
    });
    await client.execute({
      sql: "INSERT OR IGNORE INTO skill_scores(id,student_id,skill,score,source,created_at,synced_from) VALUES(?,?,?,?,?,?,?)",
      args: [scoreRowId(cidRecent), "stu_1", "rhythm", 90, "lesson", nowIso, "offline"],
    });
    await client.execute({
      sql: "INSERT OR IGNORE INTO xp_ledger(id,student_id,amount,source,detail,created_at,synced_from) VALUES(?,?,?,?,?,?,?)",
      args: [xpRowId(cidRecent), "stu_1", 50, "lesson", "Pulso", nowIso, "device"],
    });
  }

  // Insert an older (>7d) session.
  await client.execute({
    sql: "INSERT OR IGNORE INTO practice_sessions(id,student_id,level_id,skill,minutes,score,source,created_at) VALUES(?,?,?,?,?,?,?,?)",
    args: [`sess_${cidOld}`, "stu_1", "level-01", "rhythm", 12, 80, "live", tenDaysAgoIso],
  });

  const sessionCount = await client.execute("SELECT count(*) AS c FROM practice_sessions");
  const scoreCount = await client.execute("SELECT count(*) AS c FROM skill_scores");
  const xpCount = await client.execute("SELECT count(*) AS c FROM xp_ledger");
  const weeklyResult = await client.execute({
    sql: "SELECT coalesce(sum(minutes), 0) AS weekly FROM practice_sessions WHERE student_id = ? AND created_at >= ?",
    args: ["stu_1", sevenDaysAgoIso],
  });

  assert.equal(Number(sessionCount.rows[0].c), 2);
  assert.equal(Number(scoreCount.rows[0].c), 1);
  assert.equal(Number(xpCount.rows[0].c), 1);
  assert.equal(Number(weeklyResult.rows[0].weekly), 4);

  client.close();
});

test("curriculum keeps L1-15 intact, adds L16-20 + exam-mod-4, and gates L6/L11/L16 on exams", () => {
  assert.equal(CURRICULUM_NODES.length, 60);
  assert.equal(MODULE_EXAMS.length, 4);
  assert.ok(getCurriculumOrExamMeta("exam-mod-1"));
  assert.ok(getCurriculumOrExamMeta("exam-mod-2"));
  assert.ok(getCurriculumOrExamMeta("exam-mod-3"));
  assert.ok(getCurriculumOrExamMeta("exam-mod-4"));
  assert.ok(getCurriculumOrExamMeta("cur-melodia-9"));
  assert.ok(getCurriculumOrExamMeta("cur-armonia-15"));
  assert.ok(getCurriculumOrExamMeta("cur-armonia-20"));

  const l1to5 = CURRICULUM_NODES.filter((n) => n.level <= 5).map((n) => n.id);
  assert.equal(unlockedLevel(l1to5), 5);
  assert.equal(unlockedLevel([...l1to5, "exam-mod-1"]), 6);

  const l1to10 = CURRICULUM_NODES.filter((n) => n.level <= 10).map((n) => n.id);
  assert.equal(unlockedLevel([...l1to10, "exam-mod-1"]), 10);
  assert.equal(unlockedLevel([...l1to10, "exam-mod-1", "exam-mod-2"]), 11);

  const l1to15 = CURRICULUM_NODES.filter((n) => n.level <= 15).map((n) => n.id);
  assert.equal(unlockedLevel([...l1to15, "exam-mod-1", "exam-mod-2"]), 15);
  assert.equal(
    unlockedLevel([...l1to15, "exam-mod-1", "exam-mod-2", "exam-mod-3"]),
    16,
  );
});
