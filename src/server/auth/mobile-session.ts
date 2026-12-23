import "server-only";

import { eq } from "drizzle-orm";
import { getReadyDb } from "@/server/db/client";
import { studentAccessCodes } from "@/server/db/schema";
import {
  createMobileTokenWithSecret,
  verifyMobileCodeTag,
  verifyMobileTokenClaims,
} from "./session-tokens";

const TTL_SECONDS = 30 * 24 * 60 * 60;

function secret() {
  const value = process.env.MOBILE_SESSION_SECRET?.trim();
  return value && value.length >= 32 ? value : null;
}

export function createMobileToken(studentId: string, code: string) {
  const key = secret();
  if (!key) throw new Error("MOBILE_SESSION_SECRET is missing or too short");
  return createMobileTokenWithSecret(studentId, code, key, TTL_SECONDS);
}

export async function getMobileStudentId(request: Request): Promise<string | null> {
  const key = secret();
  if (!key) return null;
  const header = request.headers.get("authorization") ?? "";
  const match = /^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/.exec(header);
  if (!match) return null;

  const claims = verifyMobileTokenClaims(match[1], key);
  if (!claims) return null;

  try {
    const db = await getReadyDb();
    const rows = await db
      .select({ code: studentAccessCodes.code })
      .from(studentAccessCodes)
      .where(eq(studentAccessCodes.studentId, claims.sub))
      .limit(1);
    const currentCode = rows[0]?.code;
    if (!currentCode) return null;
    return verifyMobileCodeTag(claims.codeTag, currentCode, key) ? claims.sub : null;
  } catch {
    return null;
  }
}

export function mobileAuthConfigured() {
  return Boolean(secret());
}
