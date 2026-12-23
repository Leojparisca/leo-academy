import "server-only";

import { timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";
import {
  clearRateLimit,
  getRateLimitStatus,
  recordRateLimitFailure,
} from "./rate-limit";
import { createTeacherToken, verifyTeacherToken } from "./session-tokens";

const COOKIE_NAME = "leo_teacher";
const SESSION_TTL_MS = 8 * 60 * 60 * 1000;
const LIMIT_WINDOW_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 5;

function sessionSecret(): string | null {
  const configured = process.env.TEACHER_SESSION_SECRET?.trim();
  if (configured) return configured;
  if (process.env.NODE_ENV === "production") return null;
  return `leo-academy:teacher:${getTeacherPin()}`;
}

/**
 * The PIN is owned exclusively by the server environment. `TEACHER_PIN` takes
 * precedence, then the legacy `PROFESSOR_PIN`; the fallback only keeps local
 * development usable and is disabled in production.
 */
export function getTeacherPin(): string {
  const configured =
    process.env.TEACHER_PIN?.trim() || process.env.PROFESSOR_PIN?.trim();
  if (configured) return configured;
  return process.env.NODE_ENV === "production" ? "" : "5864";
}

export function isTeacherPinConfigured() {
  if (process.env.NODE_ENV === "production") {
    return Boolean(getTeacherPin() && sessionSecret());
  }
  return true;
}

/** Constant-time comparison against the environment PIN. */
export function pinMatches(input: string) {
  const expected = getTeacherPin();
  if (!expected) return false;
  const a = Buffer.from(input.padEnd(32, "\0"));
  const b = Buffer.from(expected.padEnd(32, "\0"));
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b) && input.length === expected.length;
}

/**
 * Validates the teacher PIN against the environment only. There is no in-app
 * rotation and no database fallback: changing the PIN means changing the env.
 */
export async function verifyTeacherPin(input: string) {
  return pinMatches(input);
}

export async function isTeacherAuthenticated() {
  const secret = sessionSecret();
  if (!secret) return false;
  const store = await cookies();
  return verifyTeacherToken(store.get(COOKIE_NAME)?.value, secret);
}

export async function createTeacherSession() {
  const secret = sessionSecret();
  if (!secret) {
    throw new Error("TEACHER_SESSION_SECRET is required in production");
  }
  const store = await cookies();
  store.set(COOKIE_NAME, createTeacherToken(secret, SESSION_TTL_MS), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_MS / 1000,
  });
}

export async function destroyTeacherSession() {
  const store = await cookies();
  store.delete(COOKIE_NAME);
}

export async function clientAddressKey() {
  const requestHeaders = await headers();
  const vercelIp = requestHeaders.get("x-vercel-forwarded-for");
  const forwarded = requestHeaders.get("x-forwarded-for");
  const ip =
    vercelIp?.split(",")[0]?.trim() ||
    forwarded?.split(",")[0]?.trim() ||
    requestHeaders.get("x-real-ip") ||
    "local";
  return ip;
}

export async function rateLimitStatus(key: string) {
  return getRateLimitStatus(`teacher:${key}`, MAX_ATTEMPTS);
}

export async function recordFailedAttempt(key: string) {
  return recordRateLimitFailure(`teacher:${key}`, LIMIT_WINDOW_MS);
}

export async function clearAttempts(key: string) {
  return clearRateLimit(`teacher:${key}`);
}
