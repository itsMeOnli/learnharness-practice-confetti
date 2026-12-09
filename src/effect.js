// The celebration itself: confetti on a plugin-owned full-window canvas, or a
// soft edge glow when the learner prefers reduced motion. No sound.
import confetti from 'canvas-confetti';

export const MULTIPLIER = Object.freeze({ low: 0.5, normal: 1, high: 1.6 });

// Bright, varied colours that read on light and dark themes alike.
const COLOURS = ['#ff3b5c', '#ff8a00', '#ffd400', '#22d36b', '#1fb8ff', '#4f6bff', '#a25bff', '#ff5ccf'];

/** Raycast-style: two corner cannons angled up and inward, then a smaller second wave. */
export function bursts(intensity = 'normal') {
  const m = MULTIPLIER[intensity] ?? 1;
  const n = count => Math.max(1, Math.round(count * m));
  const base = { spread: 55, colors: COLOURS, ticks: 260, gravity: 1, decay: 0.92, scalar: 1, shapes: ['square', 'circle'] };
  const left = { origin: { x: 0, y: 1 }, angle: 60 };
  const right = { origin: { x: 1, y: 1 }, angle: 120 };
  return [
    { delay: 0, options: { ...base, ...left, particleCount: n(100), startVelocity: 62 } },
    { delay: 0, options: { ...base, ...right, particleCount: n(100), startVelocity: 62 } },
    { delay: 150, options: { ...base, ...left, particleCount: n(45), startVelocity: 50, spread: 70 } },
    { delay: 150, options: { ...base, ...right, particleCount: n(45), startVelocity: 50, spread: 70 } },
  ];
}

export function prefersReducedMotion() {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** One celebrator per activation. dispose() removes everything it added. */
export function createCelebrator() {
  let active = null; // { canvas, shoot, timers, done }
  let glow = null;
  const timers = new Set();
  const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); return t; };

  function ensureCanvas() {
    if (active) return active;
    const canvas = document.createElement('canvas');
    canvas.className = 'pc-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    document.body.append(canvas);
    // useWorker off: no blob worker, and the canvas stays ours to remove.
    active = { canvas, shoot: confetti.create(canvas, { resize: true, useWorker: false }), pending: 0, removal: null };
    return active;
  }

  function release(target) {
    if (active !== target || target.pending > 0) return;
    clearTimeout(target.removal);
    timers.delete(target.removal);
    target.shoot.reset();
    target.canvas.remove();
    active = null;
  }

  function fireConfetti(intensity) {
    const target = ensureCanvas();
    clearTimeout(target.removal);
    timers.delete(target.removal);
    for (const { delay, options } of bursts(intensity)) {
      target.pending += 1;
      later(() => {
        if (active !== target) return;
        Promise.resolve(target.shoot(options)).finally(() => { target.pending -= 1; release(target); });
      }, delay);
    }
    // Safety net: the canvas goes away even if a burst promise never settles.
    target.removal = later(() => { target.pending = 0; release(target); }, 6000);
  }

  function fireGlow() {
    glow?.remove();
    const el = document.createElement('div');
    el.className = 'pc-glow';
    el.setAttribute('aria-hidden', 'true');
    document.body.append(el);
    glow = el;
    later(() => { el.remove(); if (glow === el) glow = null; }, 1400);
  }

  return {
    fire(intensity = 'normal') {
      if (prefersReducedMotion()) fireGlow(); else fireConfetti(intensity);
    },
    dispose() {
      for (const t of timers) clearTimeout(t);
      timers.clear();
      if (active) { active.shoot.reset(); active.canvas.remove(); active = null; }
      glow?.remove();
      glow = null;
    },
  };
}
