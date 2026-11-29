// Tiny floating effects: dust puffs on impacts, sparks on breaks, and confetti
// on a win. Pure decoration — no rules live here.
export function createEffects() {
  const list = [];
  return { list, dust, sparks, confetti, burst, step };

  function dust(x, y, n = 6) {
    for (let i = 0; i < n; i += 1) {
      list.push({ kind: 'dust', x, y, vx: (Math.random() - 0.5) * 90, vy: -Math.random() * 60, life: 0.7, max: 0.7, size: 5 + Math.random() * 7 });
    }
  }
  function sparks(x, y, n = 10) {
    for (let i = 0; i < n; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const sp = 120 + Math.random() * 220;
      list.push({ kind: 'spark', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60, life: 0.45, max: 0.45, size: 2 + Math.random() * 3 });
    }
  }
  function confetti(x, y, n = 90) {
    const colours = ['#f2c94c', '#e5534b', '#4fc3f7', '#7ee081', '#ff9ff3'];
    for (let i = 0; i < n; i += 1) {
      list.push({ kind: 'confetti', x: x + (Math.random() - 0.5) * 260, y: y + (Math.random() - 0.5) * 60, vx: (Math.random() - 0.5) * 160, vy: 40 + Math.random() * 120, life: 2.4, max: 2.4, size: 5 + Math.random() * 5, colour: colours[i % colours.length], spin: Math.random() * 6 });
    }
  }
  function burst(x, y) {
    sparks(x, y, 26);
    dust(x, y, 12);
  }
  function step(dt) {
    for (let i = list.length - 1; i >= 0; i -= 1) {
      const p = list[i];
      p.life -= dt;
      if (p.life <= 0) { list.splice(i, 1); continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'dust') { p.vy -= 20 * dt; p.size += 12 * dt; }
      if (p.kind === 'spark') p.vy += 500 * dt;
      if (p.kind === 'confetti') { p.vy += 60 * dt; p.vx *= 0.99; }
    }
  }
}
