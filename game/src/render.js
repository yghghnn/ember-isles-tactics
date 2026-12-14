// Canvas rendering for Ember Isles Tactics: code-drawn terrain and units,
// movement and attack highlights, path previews, telegraphs, particles
// and floating combat text. No image files: every pixel is drawn here.

import { BOARD, CLASSES } from './config.js';
import { key } from './pathfind.js';
import { activeUnit } from './state.js';

const TILE = BOARD.tile;

function tileCenter(x, y) {
  return { cx: x * TILE + TILE / 2, cy: y * TILE + TILE / 2 };
}

function drawTerrainTile(ctx, terrainId, x, y, time) {
  const px = x * TILE;
  const py = y * TILE;
  const checker = (x + y) % 2 === 0;
  const bases = {
    plain: checker ? '#3d4a3a' : '#37452f',
    forest: checker ? '#2c4630' : '#27402b',
    hill: checker ? '#5a4a38' : '#53432f',
    water: checker ? '#1f4d6b' : '#1b4563',
    vent: '#3a2a28',
    fort: checker ? '#4a4a55' : '#42424d',
  };
  ctx.fillStyle = bases[terrainId] || bases.plain;
  ctx.fillRect(px, py, TILE, TILE);
  ctx.strokeStyle = 'rgba(0,0,0,0.28)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
  const { cx, cy } = tileCenter(x, y);
  if (terrainId === 'forest') {
    [[-13, 6, 15], [11, 9, 18], [0, -7, 13]].forEach(([ox, oy, size]) => {
      ctx.fillStyle = '#5d4037';
      ctx.fillRect(cx + ox - 2, cy + oy + size * 0.35, 4, 7);
      ctx.fillStyle = '#2e7d32';
      ctx.beginPath();
      ctx.moveTo(cx + ox, cy + oy - size);
      ctx.lineTo(cx + ox - size * 0.62, cy + oy + size * 0.5);
      ctx.lineTo(cx + ox + size * 0.62, cy + oy + size * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#43a047';
      ctx.beginPath();
      ctx.moveTo(cx + ox, cy + oy - size);
      ctx.lineTo(cx + ox - size * 0.34, cy + oy + size * 0.1);
      ctx.lineTo(cx + ox + size * 0.34, cy + oy + size * 0.1);
      ctx.closePath();
      ctx.fill();
    });
  } else if (terrainId === 'hill') {
    ctx.fillStyle = '#6d5a41';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 9, 21, 12, 0, Math.PI, 0);
    ctx.fill();
    ctx.strokeStyle = '#c9a86a';
    ctx.lineWidth = 2.5;
    [-8, 0].forEach((oy) => {
      ctx.beginPath();
      ctx.moveTo(cx - 9, cy + oy + 4);
      ctx.lineTo(cx, cy + oy - 4);
      ctx.lineTo(cx + 9, cy + oy + 4);
      ctx.stroke();
    });
  } else if (terrainId === 'water') {
    ctx.strokeStyle = 'rgba(144,202,249,0.75)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 2; i += 1) {
      const wy = cy - 8 + i * 15 + Math.sin(time / 480 + x + i) * 2;
      ctx.beginPath();
      ctx.moveTo(px + 8, wy);
      ctx.quadraticCurveTo(cx - 6, wy - 5, cx, wy);
      ctx.quadraticCurveTo(cx + 8, wy + 5, px + TILE - 8, wy);
      ctx.stroke();
    }
  } else if (terrainId === 'vent') {
    ctx.fillStyle = '#241a18';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 4, 19, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    const pulse = 0.65 + Math.sin(time / 240 + x * 1.7 + y) * 0.3;
    ctx.fillStyle = `rgba(255,${Math.round(110 + pulse * 60)},40,${0.75 + pulse * 0.25})`;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 4, 10 * pulse + 4, 6 * pulse + 3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd54f';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 4, 4, 2.4, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (terrainId === 'fort') {
    ctx.fillStyle = '#6b6b78';
    ctx.fillRect(cx - 15, cy - 4, 30, 16);
    ctx.fillStyle = '#83838f';
    ctx.fillRect(cx - 15, cy - 10, 7, 7);
    ctx.fillRect(cx - 3.5, cy - 10, 7, 7);
    ctx.fillRect(cx + 8, cy - 10, 7, 7);
    ctx.fillStyle = '#ffd54f';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 22);
    ctx.lineTo(cx + 11, cy - 18);
    ctx.lineTo(cx, cy - 14);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#3a3a44';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 22);
    ctx.lineTo(cx, cy - 8);
    ctx.stroke();
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    const seed = (x * 31 + y * 17) % 5;
    ctx.fillRect(px + 8 + seed * 4, py + 10 + seed * 3, 3, 3);
    ctx.fillRect(px + TILE - 14 - seed * 2, py + TILE - 12, 3, 3);
  }
}

function drawWeapon(ctx, classId, cx, cy, scale) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.lineWidth = 2.4;
  if (classId === 'warden') {
    ctx.strokeStyle = '#eceff1';
    ctx.beginPath(); ctx.moveTo(10, 2); ctx.lineTo(19, -13); ctx.stroke();
    ctx.strokeStyle = '#ffb300';
    ctx.beginPath(); ctx.moveTo(7, -1); ctx.lineTo(13, 5); ctx.stroke();
    ctx.fillStyle = '#90a4ae';
    ctx.beginPath(); ctx.arc(-11, 2, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffb300';
    ctx.beginPath(); ctx.arc(-11, 2, 3, 0, Math.PI * 2); ctx.fill();
  } else if (classId === 'archer') {
    ctx.strokeStyle = '#a1887f';
    ctx.beginPath(); ctx.arc(11, -3, 11, -1.2, 1.2); ctx.stroke();
    ctx.strokeStyle = '#eceff1'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(14.5, -13); ctx.lineTo(14.5, 7); ctx.stroke();
    ctx.strokeStyle = '#d7ccc8'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(4, -3); ctx.lineTo(17, -3); ctx.stroke();
  } else if (classId === 'pyromancer' || classId === 'cultist') {
    ctx.strokeStyle = '#6d4c41';
    ctx.beginPath(); ctx.moveTo(11, 8); ctx.lineTo(15, -12); ctx.stroke();
    ctx.fillStyle = classId === 'pyromancer' ? '#ff7043' : '#ba68c8';
    ctx.beginPath(); ctx.arc(15.5, -14, 4.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffe082';
    ctx.beginPath(); ctx.arc(15.5, -14, 2, 0, Math.PI * 2); ctx.fill();
  } else if (classId === 'cleric') {
    ctx.strokeStyle = '#8d6e63';
    ctx.beginPath(); ctx.moveTo(10, 6); ctx.lineTo(15, -6); ctx.stroke();
    ctx.fillStyle = '#ffe082';
    ctx.beginPath(); ctx.arc(16, -9, 5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fff8e1'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(16, -16); ctx.lineTo(16, -2); ctx.moveTo(11, -9); ctx.lineTo(21, -9); ctx.stroke();
  } else if (classId === 'imp') {
    ctx.strokeStyle = '#ffccbc';
    [-6, 0, 6].forEach((oy) => {
      ctx.beginPath(); ctx.moveTo(10, oy); ctx.lineTo(18, oy - 3); ctx.stroke();
    });
    ctx.fillStyle = '#ff8a65';
    ctx.beginPath(); ctx.moveTo(-7, -16); ctx.lineTo(-11, -23); ctx.lineTo(-3, -19); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(7, -16); ctx.lineTo(11, -23); ctx.lineTo(3, -19); ctx.closePath(); ctx.fill();
  } else if (classId === 'brute' || classId === 'titan') {
    ctx.strokeStyle = '#5d4037';
    ctx.beginPath(); ctx.moveTo(11, 8); ctx.lineTo(17, -8); ctx.stroke();
    ctx.fillStyle = classId === 'titan' ? '#ff5722' : '#78909c';
    ctx.fillRect(11, -16, 13, 10);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(13, -14, 4, 3);
  }
  ctx.restore();
}

function drawUnit(ctx, unit, time, isActive) {
  const cls = CLASSES[unit.classId];
  const scale = unit.boss ? 1.45 : 1;
  const bob = Math.sin(time / 420 + unit.bobPhase) * 1.6;
  const { cx, cy } = tileCenter(unit.drawX, unit.drawY);
  ctx.save();
  if (unit.acted && !isActive) ctx.globalAlpha = 0.55;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 17 * scale, 15 * scale, 5.5 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = unit.side === 'hero' ? '#4dd0e1' : '#ef5350';
  ctx.lineWidth = isActive ? 3.5 : 2.2;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 16 * scale, 16 * scale, 6.5 * scale, 0, 0, Math.PI * 2);
  ctx.stroke();
  const bodyY = cy + bob;
  ctx.fillStyle = cls.color;
  ctx.beginPath();
  ctx.moveTo(cx - 10 * scale, bodyY + 15 * scale);
  ctx.lineTo(cx - 7 * scale, bodyY - 4 * scale);
  ctx.lineTo(cx + 7 * scale, bodyY - 4 * scale);
  ctx.lineTo(cx + 10 * scale, bodyY + 15 * scale);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = cls.dark;
  ctx.fillRect(cx - 8 * scale, bodyY + 7 * scale, 16 * scale, 3.4 * scale);
  ctx.fillStyle = '#ffdfc4';
  ctx.beginPath();
  ctx.arc(cx, bodyY - 11 * scale, 7.2 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = cls.dark;
  ctx.beginPath();
  ctx.arc(cx, bodyY - 13.5 * scale, 7.2 * scale, Math.PI * 1.05, Math.PI * 1.95);
  ctx.fill();
  ctx.fillStyle = '#263238';
  ctx.beginPath(); ctx.arc(cx - 2.4 * scale, bodyY - 11 * scale, 1.1 * scale, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + 2.4 * scale, bodyY - 11 * scale, 1.1 * scale, 0, Math.PI * 2); ctx.fill();
  drawWeapon(ctx, unit.classId, cx, bodyY, scale);
  if (performance.now() - unit.flash < 160) {
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath();
    ctx.arc(cx, bodyY, 17 * scale, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  const barW = 38 * scale;
  const barX = cx - barW / 2;
  const barY = cy - 30 * scale + bob;
  ctx.fillStyle = 'rgba(10,14,18,0.85)';
  ctx.fillRect(barX - 1, barY - 1, barW + 2, 7);
  const ratio = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = ratio > 0.5 ? '#7ed957' : ratio > 0.25 ? '#ffc93c' : '#ff5252';
  ctx.fillRect(barX, barY, barW * ratio, 5);
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold ${unit.boss ? 11 : 9}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(`${unit.hp}`, cx, barY - 3);
  if (isActive) {
    const pulse = 0.6 + Math.sin(time / 180) * 0.4;
    ctx.strokeStyle = `rgba(255,235,59,${pulse})`;
    ctx.lineWidth = 3;
    ctx.strokeRect(unit.x * TILE + 2, unit.y * TILE + 2, TILE - 4, TILE - 4);
  }
}

function drawHighlights(ctx, state, time) {
  const active = activeUnit(state);
  if (state.telegraph.length > 0) {
    state.telegraph.forEach(({ x, y }) => {
      ctx.fillStyle = `rgba(255,87,34,${0.32 + Math.sin(time / 160) * 0.12})`;
      ctx.fillRect(x * TILE + 2, y * TILE + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = '#ff7043';
      ctx.lineWidth = 2;
      ctx.strokeRect(x * TILE + 3, y * TILE + 3, TILE - 6, TILE - 6);
      ctx.fillStyle = '#ffccbc';
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('!', x * TILE + TILE / 2, y * TILE + TILE / 2 + 5);
    });
  }
  if (active && active.side === 'hero' && !active.moved && state.phase === 'battle') {
    state.reachable.forEach((tile) => {
      if (tile.x === active.x && tile.y === active.y) return;
      ctx.fillStyle = 'rgba(66,165,245,0.30)';
      ctx.fillRect(tile.x * TILE + 2, tile.y * TILE + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = 'rgba(144,202,249,0.8)';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(tile.x * TILE + 2.5, tile.y * TILE + 2.5, TILE - 5, TILE - 5);
    });
  }
  state.targets.forEach((target) => {
    const foe = target.side === 'enemy';
    ctx.strokeStyle = foe ? '#ff5252' : '#69f0ae';
    ctx.lineWidth = 3;
    const px = target.x * TILE;
    const py = target.y * TILE;
    const c = 11;
    ctx.beginPath();
    ctx.moveTo(px + 3, py + 3 + c); ctx.lineTo(px + 3, py + 3); ctx.lineTo(px + 3 + c, py + 3);
    ctx.moveTo(px + TILE - 3 - c, py + 3); ctx.lineTo(px + TILE - 3, py + 3); ctx.lineTo(px + TILE - 3, py + 3 + c);
    ctx.moveTo(px + TILE - 3, py + TILE - 3 - c); ctx.lineTo(px + TILE - 3, py + TILE - 3); ctx.lineTo(px + TILE - 3 - c, py + TILE - 3);
    ctx.moveTo(px + 3 + c, py + TILE - 3); ctx.lineTo(px + 3, py + TILE - 3); ctx.lineTo(px + 3, py + TILE - 3 - c);
    ctx.stroke();
  });
  if (state.previewPath.length > 1) {
    ctx.strokeStyle = '#ffee58';
    ctx.lineWidth = 3.4;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    state.previewPath.forEach((step, index) => {
      const { cx, cy } = tileCenter(step.x, step.y);
      if (index === 0) ctx.moveTo(cx, cy);
      else ctx.lineTo(cx, cy);
    });
    ctx.stroke();
    ctx.setLineDash([]);
    const last = state.previewPath[state.previewPath.length - 1];
    const record = state.reachable.get(key(last.x, last.y));
    if (record) {
      const { cx, cy } = tileCenter(last.x, last.y);
      ctx.fillStyle = 'rgba(10,14,18,0.88)';
      ctx.beginPath();
      ctx.arc(cx + 17, cy - 17, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffee58';
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${record.cost}`, cx + 17, cy - 13);
    }
  }
  if (state.hover) {
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2;
    ctx.strokeRect(state.hover.x * TILE + 1.5, state.hover.y * TILE + 1.5, TILE - 3, TILE - 3);
  }
  if (state.cursor) {
    const px = state.cursor.x * TILE;
    const py = state.cursor.y * TILE;
    ctx.strokeStyle = '#ffee58';
    ctx.lineWidth = 2.4;
    const c = 9;
    ctx.beginPath();
    ctx.moveTo(px + 1, py + 1 + c); ctx.lineTo(px + 1, py + 1); ctx.lineTo(px + 1 + c, py + 1);
    ctx.moveTo(px + TILE - 1 - c, py + 1); ctx.lineTo(px + TILE - 1, py + 1); ctx.lineTo(px + TILE - 1, py + 1 + c);
    ctx.moveTo(px + TILE - 1, py + TILE - 1 - c); ctx.lineTo(px + TILE - 1, py + TILE - 1); ctx.lineTo(px + TILE - 1 - c, py + TILE - 1);
    ctx.moveTo(px + 1 + c, py + TILE - 1); ctx.lineTo(px + 1, py + TILE - 1); ctx.lineTo(px + 1, py + TILE - 1 - c);
    ctx.stroke();
  }
}

export function drawBattle(ctx, state, time) {
  ctx.save();
  if (state.shake > 0) {
    ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
    state.shake *= 0.86;
    if (state.shake < 0.3) state.shake = 0;
  }
  for (let y = 0; y < BOARD.rows; y += 1) {
    for (let x = 0; x < BOARD.cols; x += 1) {
      drawTerrainTile(ctx, state.grid[y][x], x, y, time);
    }
  }
  drawHighlights(ctx, state, time);
  const sorted = state.units.filter((u) => u.alive).slice().sort((a, b) => a.drawY - b.drawY);
  sorted.forEach((unit) => drawUnit(ctx, unit, time, unit.id === state.activeId));
  const now = performance.now();
  state.particles = state.particles.filter((p) => now - p.born < p.life);
  state.particles.forEach((p) => {
    const age = (now - p.born) / 1000;
    const { cx, cy } = tileCenter(p.x, p.y);
    ctx.globalAlpha = Math.max(0, 1 - (now - p.born) / p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(cx + p.vx * age * 46, cy + p.vy * age * 46 + age * age * 60, p.size, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.globalAlpha = 1;
  state.floaters = state.floaters.filter((f) => now - f.born < f.life);
  state.floaters.forEach((f) => {
    const age = (now - f.born) / f.life;
    const { cx, cy } = tileCenter(f.x, f.y);
    ctx.globalAlpha = 1 - age * age;
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(10,14,18,0.9)';
    ctx.strokeText(f.text, cx, cy - 34 - age * 26);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, cx, cy - 34 - age * 26);
  });
  ctx.globalAlpha = 1;
  ctx.restore();
  if (state.banner && now < state.bannerUntil) {
    const remain = (state.bannerUntil - now) / 1400;
    ctx.save();
    ctx.globalAlpha = Math.min(1, remain * 2.4);
    ctx.fillStyle = 'rgba(10,14,18,0.72)';
    ctx.fillRect(0, BOARD.rows * TILE / 2 - 34, BOARD.cols * TILE, 68);
    ctx.fillStyle = '#ffd54f';
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(state.banner, BOARD.cols * TILE / 2, BOARD.rows * TILE / 2 + 12);
    ctx.restore();
  }
}

export function classGlyph(classId) {
  return { warden: 'W', archer: 'A', pyromancer: 'P', cleric: 'C', imp: 'i', brute: 'B', cultist: 'E', titan: 'T' }[classId] || '?';
}
