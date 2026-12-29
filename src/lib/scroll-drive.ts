type ScrollPainter = (scrollY: number, dt: number, now: number) => boolean | void;

const painters = new Set<ScrollPainter>();
let frame = 0;
let lastTime = 0;
let awakeUntil = 0;
let listening = false;

function tick(now: number) {
  frame = 0;
  const dt = Math.min(0.25, Math.max(0, (now - lastTime) / 1000));
  lastTime = now;
  const y = window.scrollY;
  let keepGoing = now < awakeUntil;
  for (const painter of painters) {
    if (painter(y, dt, now)) keepGoing = true;
  }
  if (keepGoing) frame = requestAnimationFrame(tick);
}

export function wakeScrollDrive(holdMs = 140) {
  if (typeof window === "undefined") return;
  awakeUntil = Math.max(awakeUntil, performance.now() + holdMs);
  if (!frame) {
    lastTime = performance.now();
    frame = requestAnimationFrame(tick);
  }
}

export function subscribeScrollDrive(painter: ScrollPainter) {
  painters.add(painter);
  if (typeof window !== "undefined" && !listening) {
    listening = true;
    window.addEventListener("scroll", () => wakeScrollDrive(), { passive: true });
    window.addEventListener("scrollend", () => wakeScrollDrive(), { passive: true });
    window.addEventListener("resize", () => wakeScrollDrive(240), { passive: true });
  }
  wakeScrollDrive(240);
  return () => {
    painters.delete(painter);
  };
}
