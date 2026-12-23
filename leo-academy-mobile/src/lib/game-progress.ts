import { savePracticeEvent, syncNow } from "./sync-engine";

export async function saveGameResult(input: { gameId: string; level: number; score: number; xp: number; clientId: string }) {
  const now = new Date().toISOString();
  const boundedLevel = Math.max(1, Math.min(3, Math.floor(input.level)));
  await savePracticeEvent({ type: "practice", clientId: `${input.clientId}-practice`, levelId: `level-${String(boundedLevel).padStart(2, "0")}`, minutes: 2, skill: input.gameId === "caza-intervalos" ? "melody" : "harmony", score: input.score, createdAt: now });
  await savePracticeEvent({ type: "xp", clientId: `${input.clientId}-xp`, amount: input.xp, source: "game", detail: `${input.gameId} · nivel ${boundedLevel}`, createdAt: now });
  void syncNow();
}
