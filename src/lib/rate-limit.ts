const MOST_REMEMBERED = 5000;

/** The visitor's address as our host reports it. Anything the visitor can type into a header themselves comes last. */
function addressOf(request: Request) {
  // Render sits behind Cloudflare, which always overwrites this one.
  const fromHost = request.headers.get("cf-connecting-ip")?.trim();
  if (fromHost) return fromHost;
  // Each proxy adds to the end, so only the last entry was written by a machine we trust.
  return request.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() || "unknown";
}

/**
 * Slows down anyone hammering a form. Kept in memory, which is enough for one small server.
 * `about` is whatever they are asking about, such as an email, so many addresses can't share out the guessing.
 */
export function createLimiter({ tries, everyone, minutes }: { tries: number; everyone: number; minutes: number }) {
  const seen = new Map<string, number[]>();
  let all: number[] = [];
  const span = minutes * 60_000;

  const makeRoom = (now: number) => {
    for (const [key, times] of seen) if (now - times[times.length - 1] >= span) seen.delete(key);
    // Still full: forget the longest-held ones, never everyone at once.
    for (const key of seen.keys()) {
      if (seen.size < MOST_REMEMBERED) break;
      seen.delete(key);
    }
  };

  return (request: Request, about = "", now = Date.now()) => {
    const recent = (times: number[]) => times.filter((at) => now - at < span);
    const keys = [`from ${addressOf(request)}`, ...(about ? [`about ${about}`] : [])];
    // Refused tries are not counted, so one person can't use up the shared limit for everybody else.
    if (keys.some((key) => recent(seen.get(key) ?? []).length >= tries)) return true;
    all = recent(all);
    if (all.length >= everyone) return true;
    all.push(now);
    if (seen.size >= MOST_REMEMBERED) makeRoom(now);
    for (const key of keys) seen.set(key, [...recent(seen.get(key) ?? []), now]);
    return false;
  };
}
