import { createHmac, timingSafeEqual } from "node:crypto";

function safeEqual(left: string, right: string) {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}

function hmacSign(prefix: string, value: string, secret: string) {
  return createHmac("sha256", secret)
    .update(`${prefix}.${value}`)
    .digest("base64url");
}

export function computeCodeTag(code: string, secret: string) {
  return createHmac("sha256", secret)
    .update(`code.${code}`)
    .digest("base64url");
}

export function createTeacherToken(
  secret: string,
  ttlMs = 8 * 60 * 60 * 1000,
  now = Date.now(),
) {
  const expiresAt = now + ttlMs;
  return `${expiresAt}.${hmacSign("leo-teacher", String(expiresAt), secret)}`;
}

export function verifyTeacherToken(
  token: string | undefined,
  secret: string,
  now = Date.now(),
) {
  if (!token) return false;
  const [expiresRaw, signature] = token.split(".");
  if (!expiresRaw || !signature) return false;

  const expiresAt = Number(expiresRaw);
  if (!Number.isFinite(expiresAt) || expiresAt < now) return false;

  return safeEqual(signature, hmacSign("leo-teacher", expiresRaw, secret));
}

export function createStudentToken(
  studentId: string,
  code: string,
  secret: string,
  ttlMs = 30 * 24 * 60 * 60 * 1000,
  now = Date.now(),
) {
  const expiresAt = now + ttlMs;
  const codeTag = computeCodeTag(code, secret);
  const payload = `${encodeURIComponent(studentId)}.${expiresAt}.${codeTag}`;
  return `${payload}.${hmacSign("leo-student", payload, secret)}`;
}

export function readStudentToken(
  token: string | undefined,
  secret: string,
  now = Date.now(),
): { studentId: string; codeTag: string } | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 4) return null;
  const [rawId, rawExpires, codeTag, signature] = parts;
  if (!rawId || !rawExpires || !codeTag || !signature) return null;

  const expiresAt = Number(rawExpires);
  if (!Number.isFinite(expiresAt) || expiresAt < now) return null;

  const payload = `${rawId}.${rawExpires}.${codeTag}`;
  if (!safeEqual(signature, hmacSign("leo-student", payload, secret))) {
    return null;
  }

  try {
    return { studentId: decodeURIComponent(rawId), codeTag };
  } catch {
    return null;
  }
}

export function verifyStudentTokenWithCode(
  token: string | undefined,
  currentCode: string,
  secret: string,
  now = Date.now(),
): string | null {
  const parsed = readStudentToken(token, secret, now);
  if (!parsed || !currentCode) return null;
  const expectedTag = computeCodeTag(currentCode, secret);
  return safeEqual(parsed.codeTag, expectedTag) ? parsed.studentId : null;
}

export function createMobileTokenWithSecret(
  studentId: string,
  code: string,
  key: string,
  ttlSeconds = 30 * 24 * 60 * 60,
  nowSeconds = Math.floor(Date.now() / 1000),
) {
  const payload = Buffer.from(
    JSON.stringify({
      sub: studentId,
      exp: nowSeconds + ttlSeconds,
      // A code rotation revokes every token for this student without a schema change.
      codeTag: computeCodeTag(code, key),
    }),
  ).toString("base64url");
  return `${payload}.${hmacSign("leo-mobile", payload, key)}`;
}

export function verifyMobileTokenClaims(
  token: string,
  key: string,
  nowSeconds = Math.floor(Date.now() / 1000),
): { sub: string; exp: number; codeTag: string } | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, supplied] = parts;
  if (!payload || !supplied) return null;
  if (!safeEqual(supplied, hmacSign("leo-mobile", payload, key))) return null;

  try {
    const claims = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8"),
    ) as { sub?: unknown; exp?: unknown; codeTag?: unknown };
    if (
      typeof claims.sub !== "string" ||
      typeof claims.exp !== "number" ||
      claims.exp <= nowSeconds ||
      typeof claims.codeTag !== "string"
    ) {
      return null;
    }
    return { sub: claims.sub, exp: claims.exp, codeTag: claims.codeTag };
  } catch {
    return null;
  }
}

export function verifyMobileCodeTag(
  codeTag: string,
  currentCode: string,
  key: string,
) {
  if (!currentCode) return false;
  return safeEqual(codeTag, computeCodeTag(currentCode, key));
}
