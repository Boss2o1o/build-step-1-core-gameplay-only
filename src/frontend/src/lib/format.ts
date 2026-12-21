/** Small presentation helpers shared by the lobby and match screens. */

/** Short form of a principal: first 5 + "…" + last 3 characters. */
export function shortPrincipal(principal: string | null | undefined): string {
  if (!principal) return "—";
  if (principal.length <= 10) return principal;
  return `${principal.slice(0, 5)}…${principal.slice(-3)}`;
}

/**
 * Whole seconds remaining until a backend nanosecond deadline, clamped at 0.
 * `nowMs` is a millisecond clock (Date.now()).
 */
export function secondsUntil(deadlineNs: bigint, nowMs: number): number {
  const remainingMs = Number(deadlineNs / 1_000_000n) - nowMs;
  return Math.max(0, Math.ceil(remainingMs / 1000));
}

/** Two-digit countdown label, e.g. 7 → "07". */
export function formatCountdown(seconds: number): string {
  const clamped = Math.max(0, Math.floor(seconds));
  return clamped < 10 ? `0${clamped}` : `${clamped}`;
}

/** Uppercase a room code for display and comparison. */
export function normalizeRoomCode(code: string): string {
  return code.trim().toUpperCase();
}
