import "server-only";

import { and, like, lte, eq } from "drizzle-orm";
import { getReadyDb } from "@/server/db/client";
import { appSettings } from "@/server/db/schema";

export type RateLimitRecord = { count: number; resetAt: number };

const RATE_PREFIX = "rate_limit:";
const MAX_FALLBACK_ENTRIES = 20_000;

// shortcut: migrate from app_settings + process-local fallback to a dedicated
// auth_rate_limits table or Vercel WAF once traffic scales beyond classroom size.
const globalForRateLimit = globalThis as unknown as {
  __leoRateLimits?: Map<string, RateLimitRecord>;
};

const fallbackBuckets =
  globalForRateLimit.__leoRateLimits ??
  (globalForRateLimit.__leoRateLimits = new Map<string, RateLimitRecord>());

function pruneFallback(now: number) {
  for (const [key, entry] of fallbackBuckets) {
    if (entry.resetAt <= now) fallbackBuckets.delete(key);
  }
  if (fallbackBuckets.size > MAX_FALLBACK_ENTRIES) {
    fallbackBuckets.clear();
  }
}

function parseRecord(raw: string | undefined, now: number): RateLimitRecord | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<RateLimitRecord>;
    if (
      typeof parsed.count === "number" &&
      typeof parsed.resetAt === "number" &&
      parsed.resetAt > now
    ) {
      return { count: parsed.count, resetAt: parsed.resetAt };
    }
  } catch {
    // Ignore malformed legacy entries and start a fresh window.
  }
  return null;
}

export async function getRateLimitStatus(
  key: string,
  maxAttempts: number,
): Promise<{ blocked: false; remaining: number } | { blocked: true; remaining: 0; retryInSeconds: number }> {
  const now = Date.now();
  const dbKey = `${RATE_PREFIX}${key}`;

  try {
    const db = await getReadyDb();
    const rows = await db
      .select({ value: appSettings.value })
      .from(appSettings)
      .where(eq(appSettings.key, dbKey))
      .limit(1);

    const record = parseRecord(rows[0]?.value, now);
    if (!record) {
      if (rows[0]) {
        await db.delete(appSettings).where(eq(appSettings.key, dbKey));
      }
      return { blocked: false, remaining: maxAttempts };
    }

    if (record.count >= maxAttempts) {
      return {
        blocked: true,
        remaining: 0,
        retryInSeconds: Math.ceil((record.resetAt - now) / 1000),
      };
    }

    return {
      blocked: false,
      remaining: Math.max(0, maxAttempts - record.count),
    };
  } catch {
    pruneFallback(now);
    const record = fallbackBuckets.get(dbKey);
    if (!record || record.resetAt <= now) {
      fallbackBuckets.delete(dbKey);
      return { blocked: false, remaining: maxAttempts };
    }
    if (record.count >= maxAttempts) {
      return {
        blocked: true,
        remaining: 0,
        retryInSeconds: Math.ceil((record.resetAt - now) / 1000),
      };
    }
    return {
      blocked: false,
      remaining: Math.max(0, maxAttempts - record.count),
    };
  }
}

export async function recordRateLimitFailure(key: string, windowMs: number) {
  const now = Date.now();
  const dbKey = `${RATE_PREFIX}${key}`;

  try {
    const db = await getReadyDb();
    await db.transaction(async (tx) => {
      const nowIso = new Date(now).toISOString();
      await tx
        .delete(appSettings)
        .where(and(like(appSettings.key, `${RATE_PREFIX}%`), lte(appSettings.updatedAt, nowIso)));

      const rows = await tx
        .select({ value: appSettings.value })
        .from(appSettings)
        .where(eq(appSettings.key, dbKey))
        .limit(1);

      const current = parseRecord(rows[0]?.value, now);
      const next: RateLimitRecord = current
        ? { count: current.count + 1, resetAt: current.resetAt }
        : { count: 1, resetAt: now + windowMs };

      await tx
        .insert(appSettings)
        .values({
          key: dbKey,
          value: JSON.stringify(next),
          updatedAt: new Date(next.resetAt).toISOString(),
        })
        .onConflictDoUpdate({
          target: appSettings.key,
          set: {
            value: JSON.stringify(next),
            updatedAt: new Date(next.resetAt).toISOString(),
          },
        });
    });
  } catch {
    pruneFallback(now);
    const current = fallbackBuckets.get(dbKey);
    if (!current || current.resetAt <= now) {
      fallbackBuckets.set(dbKey, { count: 1, resetAt: now + windowMs });
      return;
    }
    current.count += 1;
  }
}

export async function clearRateLimit(key: string) {
  const dbKey = `${RATE_PREFIX}${key}`;
  fallbackBuckets.delete(dbKey);
  try {
    const db = await getReadyDb();
    await db.delete(appSettings).where(eq(appSettings.key, dbKey));
  } catch {
    // Fallback already cleared.
  }
}

export async function consumeRateLimit(
  keys: string[],
  maxAttempts: number,
  windowMs: number,
): Promise<boolean> {
  const now = Date.now();
  const dbKeys = keys.map((key) => `${RATE_PREFIX}${key}`);

  try {
    const db = await getReadyDb();
    return await db.transaction(async (tx) => {
      const nowIso = new Date(now).toISOString();
      await tx
        .delete(appSettings)
        .where(and(like(appSettings.key, `${RATE_PREFIX}%`), lte(appSettings.updatedAt, nowIso)));

      const records = new Map<string, RateLimitRecord>();
      for (const dbKey of dbKeys) {
        const rows = await tx
          .select({ value: appSettings.value })
          .from(appSettings)
          .where(eq(appSettings.key, dbKey))
          .limit(1);
        const current = parseRecord(rows[0]?.value, now);
        if (current && current.count >= maxAttempts) {
          return false;
        }
        records.set(
          dbKey,
          current
            ? { count: current.count + 1, resetAt: current.resetAt }
            : { count: 1, resetAt: now + windowMs },
        );
      }

      for (const [dbKey, next] of records) {
        await tx
          .insert(appSettings)
          .values({
            key: dbKey,
            value: JSON.stringify(next),
            updatedAt: new Date(next.resetAt).toISOString(),
          })
          .onConflictDoUpdate({
            target: appSettings.key,
            set: {
              value: JSON.stringify(next),
              updatedAt: new Date(next.resetAt).toISOString(),
            },
          });
      }
      return true;
    });
  } catch {
    pruneFallback(now);
    if (dbKeys.some((dbKey) => (fallbackBuckets.get(dbKey)?.count ?? 0) >= maxAttempts)) {
      return false;
    }
    for (const dbKey of dbKeys) {
      const old = fallbackBuckets.get(dbKey);
      fallbackBuckets.set(dbKey, {
        count: (old?.count ?? 0) + 1,
        resetAt: old?.resetAt ?? now + windowMs,
      });
    }
    return true;
  }
}
