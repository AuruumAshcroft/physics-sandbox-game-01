// Everything drawn on the canvas: the sky, hills and ground, every part with its
// own material, the toolbar and HUD, ghost previews, effects, and the screens
// (title, paused, win). The world owns the rules; this file only paints them.
import { FIELD, MODES, PALETTE, PARTS } from './config.js';
import { actionLayout, modeTabLayout, toolbarLayout } from './input.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';

const CLOUDS = [
  { x: 180, y: 90, s: 1.2 }, { x: 520, y: 60, s: 0.9 }, { x: 900, y: 110, s: 1.4 },
  { x: 1150, y: 70, s: 0.8 }, { x: 700, y: 150, s: 0.7 },
];

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = FIELD.width * dpr;
  canvas.height = FIELD.height * dpr;
  ctx.scale(dpr, dpr);
  return { draw, resize };

  function resize() {
    const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
    canvas.style.width = `${FIELD.width * scale}px`;
    canvas.style.height = `${FIELD.height * scale}px`;
  }

  function draw(world, input, effects, screen, best) {
    ctx.save();
    if (world.shake > 0) ctx.translate((Math.random() - 0.5) * world.shake, (Math.random() - 0.5) * world.shake);
    drawSky(world);
    drawGround(world);
    drawBodies(world);
    drawEffects(effects);
    if (input.ghost) drawGhost(input.ghost);
    drawFlag(world);
    drawToolbar(world, input);
    drawTopBar(world, input, best);
    if (screen === SCREEN_TITLE) drawTitle();
    else if (screen === SCREEN_PAUSED) drawPaused();
    if (world.won) drawWin(world);
    ctx.restore();
  }

  function drawSky(world) {
    const g = ctx.createLinearGradient(0, 0, 0, FIELD.groundY);
    g.addColorStop(0, PALETTE.skyTop);
    g.addColorStop(0.6, PALETTE.skyMid);
    g.addColorStop(1, PALETTE.skyBot);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, FIELD.width, FIELD.groundY + 2);
    // Sun.
    ctx.fillStyle = '#fff3b0';
    ctx.beginPath(); ctx.arc(1120, 90, 44, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffdf6b';
    ctx.beginPath(); ctx.arc(1120, 90, 34, 0, Math.PI * 2); ctx.fill();
    // Clouds drift slowly with world time.
    ctx.fillStyle = '#ffffffcc';
    for (const c of CLOUDS) {
      const x = ((c.x + world.time * 6) % (FIELD.width + 200)) - 100;
      ctx.beginPath();
      ctx.ellipse(x, c.y, 46 * c.s, 16 * c.s, 0, 0, Math.PI * 2);
      ctx.ellipse(x + 30 * c.s, c.y + 6, 34 * c.s, 13 * c.s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Hills.
    ctx.fillStyle = PALETTE.hillFar;
    ctx.beginPath();
    ctx.moveTo(0, FIELD.groundY);
    ctx.quadraticCurveTo(320, 480, 640, FIELD.groundY);
    ctx.quadraticCurveTo(980, 520, 1280, FIELD.groundY);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = PALETTE.hillNear;
    ctx.beginPath();
    ctx.moveTo(0, FIELD.groundY);
    ctx.quadraticCurveTo(220, 560, 480, FIELD.groundY);
    ctx.quadraticCurveTo(900, 580, 1280, FIELD.groundY);
    ctx.closePath(); ctx.fill();
  }

  function drawGround(world) {
    // Dirt body.
    ctx.fillStyle = PALETTE.ground;
    ctx.fillRect(0, FIELD.groundY, FIELD.width, FIELD.toolbarY - FIELD.groundY);
    ctx.fillStyle = PALETTE.groundDark;
    for (let x = 20; x < FIELD.width; x += 46) {
      ctx.fillRect(x, FIELD.groundY + 34, 18, 5);
      ctx.fillRect(x + 22, FIELD.groundY + 52, 12, 4);
    }
    // Grass strip.
    ctx.fillStyle = PALETTE.groundTop;
    ctx.fillRect(0, FIELD.groundY, FIELD.width, 10);
    ctx.fillStyle = '#5d9c42';
    for (let x = 8; x < FIELD.width; x += 26) {
      ctx.beginPath();
      ctx.moveTo(x, FIELD.groundY + 10); ctx.lineTo(x + 5, FIELD.groundY - 4); ctx.lineTo(x + 10, FIELD.groundY + 10);
      ctx.closePath(); ctx.fill();
    }
    // The pit in bridge mode.
    if (world.mode === 'bridge') {
      ctx.fillStyle = '#1c2733';
      ctx.fillRect(560, FIELD.groundY, 180, FIELD.toolbarY - FIELD.groundY);
      ctx.fillStyle = '#31465c';
      ctx.fillRect(560, FIELD.groundY, 180, 8);
      ctx.fillStyle = '#e8f4ff';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('THE GAP', 650, FIELD.groundY + 46);
    }
  }

  function bodyAngle(body) {
    const a = body.particles[0];
    const b = body.particles[1];
    return Math.atan2(b.y - a.y, b.x - a.x);
  }
  function centroid(body) {
    let x = 0;
    let y = 0;
    for (const p of body.particles) { x += p.x; y += p.y; }
    return { x: x / body.particles.length, y: y / body.particles.length };
  }

  function drawBodies(world) {
    for (const body of world.engine.bodies) {
      if (body.dead) continue;
      if (body.kind === 'beam') drawBeam(body);
      else if (body.kind === 'plank') drawBox(body, PALETTE.wood, PALETTE.woodDark, true);
      else if (body.kind === 'crate') drawBox(body, PALETTE.crate, PALETTE.crateDark, false);
      else if (body.kind === 'stone') drawBox(body, '#9aa3ad', '#6f7883', false);
      else if (body.kind === 'ball') drawBall(body, PALETTE.ball);
      else if (body.kind === 'wreckball') drawWreckBall(body);
      else if (body.kind === 'runner') drawBall(body, '#58c96b');
      else if (body.kind === 'wheel') drawWheel(body);
      else if (body.kind === 'rope') drawRope(body);
      else if (body.kind === 'bomb') drawBomb(body);
      else if (body.kind === 'crown') drawCrown(body);
    }
  }

  function drawBeam(body) {
    const a = body.particles[0];
    const b = body.particles[1];
    ctx.strokeStyle = PALETTE.woodDark;
    ctx.lineWidth = 13;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    ctx.strokeStyle = PALETTE.wood;
    ctx.lineWidth = 9;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    ctx.strokeStyle = PALETTE.woodLight;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(a.x, a.y - 2); ctx.lineTo(b.x, b.y - 2); ctx.stroke();
    // Bolts at the ends.
    ctx.fillStyle = PALETTE.metalDark;
    for (const p of [a, b]) { ctx.beginPath(); ctx.arc(p.x, p.y, 4, 0, Math.PI * 2); ctx.fill(); }
  }

  function drawBox(body, fill, dark, plank) {
    const c = centroid(body);
    const angle = bodyAngle(body);
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(angle);
    ctx.fillStyle = fill;
    ctx.fillRect(-body.w / 2, -body.h / 2, body.w, body.h);
    ctx.strokeStyle = dark;
    ctx.lineWidth = 3;
    ctx.strokeRect(-body.w / 2, -body.h / 2, body.w, body.h);
    if (plank) {
      ctx.strokeStyle = dark;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-body.w / 2 + 6, 0); ctx.lineTo(body.w / 2 - 6, 0); ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(-body.w / 2, -body.h / 2); ctx.lineTo(body.w / 2, body.h / 2);
      ctx.moveTo(body.w / 2, -body.h / 2); ctx.lineTo(-body.w / 2, body.h / 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawBall(body, colour) {
    const p = body.particles[0];
    drawShadow(p.x, p.r);
    const g = ctx.createRadialGradient(p.x - 6, p.y - 7, 2, p.x, p.y, p.r);
    g.addColorStop(0, '#ffffff88');
    g.addColorStop(0.25, colour);
    g.addColorStop(1, '#00000055');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#00000044';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  function drawShadow(x, r) {
    const ground = FIELD.groundY;
    ctx.fillStyle = '#00000022';
    ctx.beginPath();
    ctx.ellipse(x, ground + 4, r * 0.9, 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawWreckBall(body) {
    const p = body.particles[0];
    drawShadow(p.x, p.r);
    ctx.fillStyle = '#3a4150';
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = PALETTE.metalLight;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r - 5, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = PALETTE.metalLight;
    ctx.beginPath(); ctx.arc(p.x - 7, p.y - 7, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('!', p.x, p.y + 5);
  }

  function drawWheel(body) {
    const p = body.particles[0];
    body.spin = (body.spin || 0) + (p.x - p.px) * 0.02;
    drawShadow(p.x, p.r);
    ctx.fillStyle = PALETTE.wheel;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = PALETTE.metalLight;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r - 4, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = PALETTE.metalLight;
    ctx.lineWidth = 3;
    for (let i = 0; i < 4; i += 1) {
      const a = body.spin + (i * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x + Math.cos(a) * (p.r - 5), p.y + Math.sin(a) * (p.r - 5));
      ctx.stroke();
    }
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath(); ctx.arc(p.x, p.y, 5, 0, Math.PI * 2); ctx.fill();
  }

  function drawRope(body) {
    ctx.strokeStyle = PALETTE.rope;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    body.particles.forEach((p, i) => { if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); });
    ctx.stroke();
  }

  function drawBomb(body) {
    const p = body.particles[0];
    drawShadow(p.x, p.r);
    const blink = body.fuse < 0.4 && Math.floor(body.fuse * 12) % 2 === 0;
    ctx.fillStyle = blink ? '#ff5a4e' : PALETTE.bomb;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffd23e';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(p.x + 8, p.y - p.r + 2); ctx.quadraticCurveTo(p.x + 18, p.y - p.r - 10, p.x + 12, p.y - p.r - 14); ctx.stroke();
    ctx.fillStyle = '#ffe27a';
    ctx.beginPath(); ctx.arc(p.x + 12, p.y - p.r - 15, 3 + Math.random() * 2, 0, Math.PI * 2); ctx.fill();
  }

  function drawCrown(body) {
    const p = body.particles[0];
    drawShadow(p.x, p.r);
    const g = ctx.createRadialGradient(p.x - 6, p.y - 7, 2, p.x, p.y, p.r);
    g.addColorStop(0, '#fff6c0');
    g.addColorStop(0.4, PALETTE.gold);
    g.addColorStop(1, PALETTE.goldDark);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = PALETTE.goldDark;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#fff8d0';
    drawStar(p.x, p.y, 5, 10, 4);
  }

  function drawStar(x, y, spikes, outer, inner) {
    ctx.beginPath();
    for (let i = 0; i < spikes * 2; i += 1) {
      const r = i % 2 === 0 ? outer : inner;
      const a = (i * Math.PI) / spikes - Math.PI / 2;
      const px = x + Math.cos(a) * r;
      const py = y + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill();
  }

  function drawEffects(effects) {
    for (const p of effects.list) {
      const a = Math.max(0, p.life / p.max);
      if (p.kind === 'dust') {
        ctx.fillStyle = `rgba(210,190,160,${0.5 * a})`;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
      } else if (p.kind === 'spark') {
        ctx.fillStyle = `rgba(255,210,62,${a})`;
        ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      } else if (p.kind === 'confetti') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.spin * (p.max - p.life));
        ctx.globalAlpha = a;
        ctx.fillStyle = p.colour;
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        ctx.restore();
      }
    }
  }

  function drawGhost(ghost) {
    ctx.save();
    ctx.globalAlpha = 0.65;
    if (ghost.part === 'beam' || ghost.part === 'rope') {
      ctx.strokeStyle = ghost.valid ? PALETTE.accent : PALETTE.bad;
      ctx.lineWidth = ghost.part === 'beam' ? 9 : 3;
      ctx.setLineDash([8, 6]);
      ctx.beginPath(); ctx.moveTo(ghost.x, ghost.y); ctx.lineTo(ghost.x2, ghost.y2); ctx.stroke();
      ctx.setLineDash([]);
      if (ghost.valid) {
        ctx.fillStyle = PALETTE.text;
        ctx.font = 'bold 12px system-ui, sans-serif';
        ctx.textAlign = 'center';
        const len = Math.round(Math.hypot(ghost.x2 - ghost.x, ghost.y2 - ghost.y));
        ctx.fillText(`${len}px`, (ghost.x + ghost.x2) / 2, (ghost.y + ghost.y2) / 2 - 12);
      }
    }
    ctx.restore();
  }

  function drawFlag(world) {
    if (world.mode !== 'bridge') return;
    ctx.strokeStyle = '#5a6678';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(1150, FIELD.groundY - 16); ctx.lineTo(1150, FIELD.groundY - 120); ctx.stroke();
    ctx.fillStyle = '#58c96b';
    ctx.beginPath();
    ctx.moveTo(1150, FIELD.groundY - 120);
    ctx.lineTo(1192, FIELD.groundY - 106);
    ctx.lineTo(1150, FIELD.groundY - 92);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('GOAL', 1150, FIELD.groundY - 132);
  }

  function drawToolbar(world, input) {
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(0, FIELD.toolbarY, FIELD.width, FIELD.height - FIELD.toolbarY);
    ctx.fillStyle = PALETTE.panelEdge;
    ctx.fillRect(0, FIELD.toolbarY, FIELD.width, 1);
    const { parts, tools } = toolbarLayout();
    for (const b of parts) drawPartButton(b, input.selected === b.id, input.tool === null);
    for (const b of tools) drawToolButton(b, input.tool === b.id);
    for (const b of actionLayout(world.mode)) drawActionButton(b, world, input);
    // Budget + hint line above the toolbar.
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    const def = PARTS.find((p) => p.id === input.selected);
    ctx.fillText(world.message, 12, FIELD.toolbarY - 8);
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.accent;
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText(`⚙ BOLTS ${world.budget}`, FIELD.width - 12, FIELD.toolbarY - 8);
    if (def) {
      ctx.textAlign = 'center';
      ctx.fillStyle = PALETTE.muted;
      ctx.font = '12px system-ui, sans-serif';
      ctx.fillText(def.hint, FIELD.width / 2, FIELD.toolbarY - 8);
    }
  }

  function drawPartButton(b, selected, toolsOff) {
    ctx.fillStyle = selected ? '#3a4a63' : '#2c3340';
    roundRect(b.x, b.y, b.w, b.h, 8);
    ctx.fill();
    ctx.strokeStyle = selected ? PALETTE.accent : PALETTE.panelEdge;
    ctx.lineWidth = selected ? 2 : 1;
    roundRect(b.x, b.y, b.w, b.h, 8);
    ctx.stroke();
    // Mini icon of the part.
    const cx = b.x + b.w / 2;
    const cy = b.y + 20;
    ctx.save();
    if (b.id === 'beam') {
      ctx.strokeStyle = PALETTE.wood; ctx.lineWidth = 8; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(cx - 24, cy + 8); ctx.lineTo(cx + 24, cy - 8); ctx.stroke();
    } else if (b.id === 'plank') {
      ctx.fillStyle = PALETTE.wood; ctx.fillRect(cx - 26, cy - 5, 52, 10);
    } else if (b.id === 'ball') {
      ctx.fillStyle = PALETTE.ball; ctx.beginPath(); ctx.arc(cx, cy, 11, 0, Math.PI * 2); ctx.fill();
    } else if (b.id === 'wheel') {
      ctx.fillStyle = PALETTE.wheel; ctx.beginPath(); ctx.arc(cx, cy, 12, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = PALETTE.gold; ctx.beginPath(); ctx.arc(cx, cy, 4, 0, Math.PI * 2); ctx.fill();
    } else if (b.id === 'crate') {
      ctx.fillStyle = PALETTE.crate; ctx.fillRect(cx - 11, cy - 11, 22, 22);
      ctx.strokeStyle = PALETTE.crateDark; ctx.strokeRect(cx - 11, cy - 11, 22, 22);
    } else if (b.id === 'rope') {
      ctx.strokeStyle = PALETTE.rope; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(cx - 24, cy - 8);
      ctx.quadraticCurveTo(cx, cy + 12, cx + 24, cy - 8); ctx.stroke();
    } else if (b.id === 'bomb') {
      ctx.fillStyle = PALETTE.bomb; ctx.beginPath(); ctx.arc(cx, cy, 11, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffe27a'; ctx.beginPath(); ctx.arc(cx + 8, cy - 10, 3, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${b.name} · ${b.cost}`, cx, b.y + b.h - 8);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '10px system-ui, sans-serif';
    ctx.fillText(`[${b.key}]`, cx, b.y + 12);
  }

  function drawToolButton(b, selected) {
    ctx.fillStyle = selected ? '#3a4a63' : '#2c3340';
    roundRect(b.x, b.y, b.w, b.h, 8);
    ctx.fill();
    ctx.strokeStyle = selected ? PALETTE.accent : PALETTE.panelEdge;
    ctx.lineWidth = selected ? 2 : 1;
    roundRect(b.x, b.y, b.w, b.h, 8);
    ctx.stroke();
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(b.id === 'grab' ? '✋ Grab' : '⌫ Erase', b.x + b.w / 2, b.y + 24);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '10px system-ui, sans-serif';
    ctx.fillText(`[${b.key}]`, b.x + b.w / 2, b.y + 40);
  }

  function drawActionButton(b, world, input) {
    ctx.fillStyle = b.id === 'roll' || b.id === 'quake' ? '#2f6b33' : '#2c3340';
    if (b.id === 'wreck') ctx.fillStyle = '#6b2f2f';
    roundRect(b.x, b.y, b.w, b.h, 8);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    roundRect(b.x, b.y, b.w, b.h, 8);
    ctx.stroke();
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(b.id === 'sound' ? (input.muted ? '🔇' : '🔊') : b.name, b.x + b.w / 2, b.y + 34);
  }

  function drawTopBar(world, input, best) {
    // Mode tabs.
    for (const tab of modeTabLayout()) {
      const active = world.mode === tab.id;
      ctx.fillStyle = active ? '#3a4a63ee' : '#20242cee';
      roundRect(tab.x, tab.y, tab.w, tab.h, 8);
      ctx.fill();
      ctx.strokeStyle = active ? PALETTE.accent : PALETTE.panelEdge;
      ctx.lineWidth = active ? 2 : 1;
      roundRect(tab.x, tab.y, tab.w, tab.h, 8);
      ctx.stroke();
      ctx.fillStyle = active ? PALETTE.text : PALETTE.muted;
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(tab.name, tab.x + tab.w / 2, tab.y + 22);
    }
    // Title + score, right side, on a dark pill so it reads against the sky.
    ctx.fillStyle = '#20242ccc';
    roundRect(FIELD.width - 268, 8, 256, 50, 10);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('TUMBLEWORKS', FIELD.width - 12, 32);
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(`SCORE ${world.score}   BEST ${best}`, FIELD.width - 12, 52);
    // Goal line under the tabs.
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.accent;
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText(`★ ${MODES[world.mode].goal}`, 12, 66);
  }

  function drawTitle() {
    ctx.fillStyle = '#10141bdd';
    ctx.fillRect(0, 0, FIELD.width, FIELD.toolbarY);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('TUMBLEWORKS', FIELD.width / 2, 250);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillText('A physics sandbox: build it, break it, beat it.', FIELD.width / 2, 296);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText('Pick a part below, drag to build — beams, balls, wheels, ropes and bombs.', FIELD.width / 2, 330);
    ctx.fillText('Topple the crown · Bridge the gap · Free build', FIELD.width / 2, 356);
    ctx.fillStyle = PALETTE.accent;
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('Click anywhere to start', FIELD.width / 2, 420);
  }

  function drawPaused() {
    ctx.fillStyle = '#10141baa';
    ctx.fillRect(0, 0, FIELD.width, FIELD.toolbarY);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 40px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', FIELD.width / 2, 300);
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('Space to resume · R to restart this challenge', FIELD.width / 2, 336);
  }

  function drawWin(world) {
    ctx.save();
    ctx.fillStyle = '#10141b99';
    ctx.fillRect(0, 150, FIELD.width, 110);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(world.winText, FIELD.width / 2, 200);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText('Press R to play again, or switch challenge above.', FIELD.width / 2, 236);
    ctx.restore();
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
}
