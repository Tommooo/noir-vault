/**
 * Counting without following anyone. Each step is one anonymous line in the server's log: no cookie, no ID,
 * no IP address, nothing kept on the visitor's device.
 */
export const STEPS = ["view", "wall", "size", "buy", "paid"] as const;
export type Step = (typeof STEPS)[number];
export const SPEEDS = ["LCP", "INP", "CLS"] as const;

const BOT = /bot|crawl|spider|slurp|preview|headless|lighthouse|monitor|curl|wget|python/i;
const SOURCE = /^[a-z0-9-]{1,24}$/;

/** Turns whatever arrived into one safe line, or nothing. */
export function stepLine(body: unknown, agent: string) {
  if (!body || typeof body !== "object" || !agent || BOT.test(agent)) return null;
  const { step, size, from, speed, value } = body as Record<string, unknown>;
  const device = /iphone|android.+mobile/i.test(agent) ? "phone" : /ipad|android/i.test(agent) ? "tablet" : "computer";
  if (typeof speed === "string" && (SPEEDS as readonly string[]).includes(speed)) {
    if (typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > 120_000) return null;
    return { nv: "speed", speed, value: speed === "CLS" ? Math.round(value * 1000) / 1000 : Math.round(value), device };
  }
  if (typeof step !== "string" || !(STEPS as readonly string[]).includes(step)) return null;
  return {
    nv: "step",
    step,
    device,
    ...(size === "a4" || size === "50x70" ? { size } : {}),
    ...(typeof from === "string" && SOURCE.test(from) ? { from } : {}),
  };
}

const sent = new Set<string>();
let source: string | undefined;

/** Which advert or link this visit came from, if the address said. Forgotten when the page closes. */
export function visitSource() {
  source ??= new URLSearchParams(window.location.search).get("from")?.toLowerCase() ?? "";
  return SOURCE.test(source) ? source : undefined;
}

export const cleanSource = (value: unknown) => (typeof value === "string" && SOURCE.test(value) ? value : undefined);

function post(body: Record<string, unknown>) {
  try {
    if ((navigator as { globalPrivacyControl?: boolean }).globalPrivacyControl) return;
    navigator.sendBeacon("/api/step", JSON.stringify(body));
  } catch {
    // Counting must never get in the way of shopping.
  }
}

/** Notes a step once per visit to the page. Adverts link to `/?from=tiktok`, so sales can be traced to the advert. */
export function noteStep(step: Step, size?: string) {
  if (sent.has(step)) return;
  sent.add(step);
  post({ step, size, from: visitSource() });
}

export function noteSpeed(metric: { name: string; value: number }) {
  if ((SPEEDS as readonly string[]).includes(metric.name)) post({ speed: metric.name, value: metric.value });
}
