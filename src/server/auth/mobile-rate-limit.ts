import "server-only";

import { consumeRateLimit } from "./rate-limit";

const WINDOW_MS = 15 * 60 * 1000;
const MAX_PER_KEY = 10;

export async function allowMobileRedeem(ip: string, code: string) {
  return consumeRateLimit(
    [`mobile:ip:${ip}`, `mobile:code:${code}`],
    MAX_PER_KEY,
    WINDOW_MS,
  );
}

export async function allowStudentLogin(ip: string, code: string) {
  return consumeRateLimit(
    [`student:ip:${ip}`, `student:code:${code}`],
    MAX_PER_KEY,
    WINDOW_MS,
  );
}
