/** Slows down anyone hammering a form. Kept in memory, which is enough for one small server. */
export function createLimiter({ tries, everyone, minutes }: { tries: number; everyone: number; minutes: number }) {
  const seen = new Map<string, number[]>();
  const span = minutes * 60_000;
  const over = (who: string, most: number, now: number) => {
    const recent = (seen.get(who) ?? []).filter((at) => now - at < span);
    recent.push(now);
    seen.set(who, recent);
    return recent.length > most;
  };
  return (request: Request, now = Date.now()) => {
    if (seen.size > 5000) seen.clear();
    const who = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
    // The second limit still holds if someone fakes their address.
    const [mine, all] = [over(who, tries, now), over("everyone", everyone, now)];
    return mine || all;
  };
}
