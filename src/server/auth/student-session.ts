import "server-only";

import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { getReadyDb } from "@/server/db/client";
import { studentAccessCodes } from "@/server/db/schema";
import {
  createStudentToken,
  readStudentToken,
  verifyStudentTokenWithCode,
} from "./session-tokens";

const COOKIE_NAME = "leo_student";
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * Stable across serverless instances. In production `STUDENT_SESSION_SECRET`
 * must be configured explicitly; local development falls back deterministically.
 */
function studentSecret(): string | null {
  const configured = process.env.STUDENT_SESSION_SECRET?.trim();
  if (configured) return configured;
  if (process.env.NODE_ENV === "production") return null;
  return (
    process.env.TEACHER_SESSION_SECRET?.trim()
      ? `${process.env.TEACHER_SESSION_SECRET.trim()}.student`
      : `leo-academy:student:${process.env.TEACHER_PIN?.trim() ?? process.env.PROFESSOR_PIN?.trim() ?? "5864"}`
  );
}

export async function getStudentSessionId(): Promise<string | null> {
  const secret = studentSecret();
  if (!secret) return null;

  const store = await cookies();
  const token = store.get(COOKIE_NAME)?.value;
  const parsed = readStudentToken(token, secret);
  if (!parsed) return null;

  try {
    const db = await getReadyDb();
    const rows = await db
      .select({ code: studentAccessCodes.code })
      .from(studentAccessCodes)
      .where(eq(studentAccessCodes.studentId, parsed.studentId))
      .limit(1);
    const currentCode = rows[0]?.code;
    if (!currentCode) return null;
    return verifyStudentTokenWithCode(token, currentCode, secret);
  } catch {
    return null;
  }
}

export async function createStudentSession(studentId: string, code: string) {
  const secret = studentSecret();
  if (!secret) {
    throw new Error("STUDENT_SESSION_SECRET is required in production");
  }
  const store = await cookies();
  store.set(COOKIE_NAME, createStudentToken(studentId, code, secret, SESSION_TTL_MS), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_MS / 1000,
  });
}

export async function destroyStudentSession() {
  const store = await cookies();
  store.delete(COOKIE_NAME);
}

export async function isStudentSessionFor(studentId: string) {
  const sessionId = await getStudentSessionId();
  return Boolean(sessionId && sessionId === studentId);
}
