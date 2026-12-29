/** Formats whole seconds as mm:ss, clamping negative and fractional input. */
export function formatClock(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  return String(Math.floor(safe / 60)).padStart(2, "0") + ":" + String(safe % 60).padStart(2, "0");
}
