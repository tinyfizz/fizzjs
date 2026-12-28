// Measure callback spacing without driving the game loop a second time.
export function createFrameSampler({ warmup = 60, samples = 300 } = {}) {
  let previous;
  let frames = 0;
  const intervals = [];
  return (timestamp) => {
    const delta = timestamp - previous;
    previous = timestamp;
    if (!Number.isFinite(delta) || delta <= 0 || frames++ < warmup) return null;
    intervals.push(delta);
    if (intervals.length !== samples) return null;
    const sorted = intervals.slice().sort((a, b) => a - b);
    const at = (p) => Number(sorted[Math.ceil(samples * p) - 1].toFixed(3));
    return {
      warmup, samples, p50Ms: at(0.5), p95Ms: at(0.95), p99Ms: at(0.99),
      over33ms: intervals.filter((ms) => ms > 1000 / 30).length,
      intervals,
    };
  };
}

export function pacingStats(intervals) {
  let longestOver33msRun = 0;
  let run = 0;
  let over50ms = 0;
  for (const ms of intervals) {
    if (ms > 50) over50ms++;
    run = ms > 1000 / 30 ? run + 1 : 0;
    longestOver33msRun = Math.max(longestOver33msRun, run);
  }
  return { over50ms, longestOver33msRun };
}

export function measureFramePacing(canvas, game, locale, done) {
  let handle;
  let sample;
  function frame(timestamp) {
    const report = sample(timestamp);
    if (!report) {
      handle = requestAnimationFrame(frame);
      return;
    }
    stop();
    done({
      game, locale, userAgent: navigator.userAgent, dpr: devicePixelRatio,
      canvas: { width: canvas.width, height: canvas.height }, ...report, ...pacingStats(report.intervals),
    });
  }
  function restart() {
    cancelAnimationFrame(handle);
    sample = createFrameSampler();
    if (!document.hidden) handle = requestAnimationFrame(frame);
  }
  function stop() {
    cancelAnimationFrame(handle);
    document.removeEventListener('visibilitychange', restart);
    window.removeEventListener('resize', restart);
  }
  document.addEventListener('visibilitychange', restart);
  window.addEventListener('resize', restart);
  restart();
  return stop;
}
