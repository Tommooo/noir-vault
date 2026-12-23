// Run from Safari Web Inspector on the storefront. This only scrolls the page and logs local timings.
(async () => {
  if (!document.querySelector('[data-testid="hero-print"]') || document.querySelector("dialog[open]")) {
    throw new Error("Open the storefront and close any dialogs first.");
  }
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  const opening = document.getElementById("vault-opening");
  if (!opening) throw new Error("Open the v9 storefront first.");
  await document.fonts.ready;
  scrollTo({ top: 0, behavior: "instant" });
  await wait(2100);

  const results = [];
  const screenInfo = {
    width: innerWidth, height: innerHeight, dpr: devicePixelRatio,
    reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches,
    horizontalOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
  };
  const hero = opening.offsetHeight;
  const bottom = document.documentElement.scrollHeight - innerHeight;
  for (const [phase, from, to, ms] of [
    ["Open vault", 0, hero, 1200],
    ["Shop down", hero, bottom, 3300],
    ["Shop up", bottom, hero, 3300],
    ["Close vault", hero, 0, 1200],
  ]) {
    const interval = [];
    let start, last;
    await new Promise((resolve, reject) => {
      function frame(t) {
        if (document.hidden) return reject(new Error("Keep the storefront in the foreground."));
        start ??= t;
        if (last !== undefined) interval.push(t - last);
        last = t;
        const fraction = Math.min(1, (t - start) / ms);
        scrollTo({ top: from + (to - from) * fraction, behavior: "instant" });
        if (fraction === 1) resolve();
        else requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
    });
    interval.sort((a, b) => a - b);
    results.push({
      phase,
      fps: Number((1000 * interval.length / (last - start)).toFixed(2)),
      p95ms: Number(interval[Math.ceil(interval.length * 0.95) - 1].toFixed(2)),
      worstMs: Number(interval[interval.length - 1].toFixed(2)),
      over22ms: interval.filter(delta => delta > 22).length,
    });
    await wait(900);
  }
  console.log(screenInfo);
  console.table(results);
  return { screenInfo, results };
})()
