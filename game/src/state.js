// Battle state for Ember Isles Tactics: units, the initiative queue,
// round flow, win and lose checks, and the combat log.

import { BOARD, CLASSES, DIFFICULTY, HEROES, MAPS, TERRAIN, TERRAIN_GLYPH } from './config.js';
import { makeRng } from './rng.js';

let unitSerial = 0;

export function makeUnit(classId, side, name, x, y, difficulty) {
  const base = CLASSES[classId];
  unitSerial += 1;
  const hpScale = side === 'enemy' ? difficulty.enemyHp : 1;
  const powerScale = side === 'enemy' ? difficulty.enemyPower : 1;
  const maxHp = Math.round(base.hp * hpScale);
  return {
    id: `u${unitSerial}`,
    classId, side, name,
    x, y, hp: maxHp, maxHp,
    move: base.move, speed: base.speed,
    power: Math.round(base.power * powerScale),
    armor: base.armor, hit: base.hit,
    minRange: base.minRange, maxRange: base.maxRange,
    healPower: base.healPower ? base.healPower + difficulty.heroHealBonus : 0,
    splash: Boolean(base.splash), boss: Boolean(base.boss),
    alive: true, acted: false, moved: false, activations: 0,
    drawX: x, drawY: y, flash: 0, bobPhase: unitSerial * 0.7,
  };
}

export function terrainAt(state, x, y) {
  if (x < 0 || y < 0 || x >= BOARD.cols || y >= BOARD.rows) return null;
  return TERRAIN[state.grid[y][x]];
}

export function unitAt(state, x, y) {
  return state.units.find((u) => u.alive && u.x === x && u.y === y) || null;
}

export function livingUnits(state, side) {
  return state.units.filter((u) => u.alive && (side === undefined || u.side === side));
}

export function buildQueue(state) {
  const order = livingUnits(state).slice();
  order.sort((a, b) => (b.speed - a.speed) || (a.side === b.side ? 0 : a.side === 'hero' ? -1 : 1) || a.id.localeCompare(b.id));
  return order.map((u) => u.id);
}

export function createBattle(mapIndex, difficultyId, seed) {
  const map = MAPS[mapIndex];
  const difficulty = DIFFICULTY[difficultyId];
  const grid = map.rows.map((row) => row.split('').map((glyph) => TERRAIN_GLYPH[glyph] || 'plain'));
  const units = [];
  HEROES.forEach((hero, index) => {
    const [x, y] = map.heroes[index];
    units.push(makeUnit(hero.classId, 'hero', hero.name, x, y, difficulty));
  });
  map.enemies.forEach((foe, index) => {
    const label = foe.classId === 'titan' ? 'Pyre Titan' : `${CLASSES[foe.classId].name} ${index + 1}`;
    units.push(makeUnit(foe.classId, 'enemy', label, foe.at[0], foe.at[1], difficulty));
  });
  const state = {
    mapIndex, map, difficultyId, difficulty, grid, units,
    rng: makeRng(seed), seed,
    round: 1, queue: [], queueIndex: 0, activeId: null,
    phase: 'battle', winner: null,
    selectedId: null, hover: null, cursor: { x: 0, y: 0 },
    reachable: new Map(), previewPath: [], targets: [],
    forecast: null, telegraph: [], log: [],
    stats: { attacks: 0, hits: 0, crits: 0, damageDealt: 0, damageTaken: 0, heals: 0, kills: 0 },
    floaters: [], particles: [], shake: 0, banner: null, bannerUntil: 0,
    animating: false, enemyTimer: 0, message: '',
  };
  state.queue = buildQueue(state);
  addLog(state, `${map.name}: ${map.objective}`);
  return state;
}

export function activeUnit(state) {
  return state.units.find((u) => u.id === state.activeId) || null;
}

export function unitById(state, id) {
  return state.units.find((u) => u.id === id) || null;
}

export function addLog(state, text, kind = 'info') {
  state.log.unshift({ text, kind });
  if (state.log.length > 40) state.log.length = 40;
}

export function addFloater(state, x, y, text, color) {
  state.floaters.push({ x, y, text, color, born: performance.now(), life: 1100 });
}

export function burst(state, x, y, color, count = 14) {
  for (let i = 0; i < count; i += 1) {
    const angle = state.rng.range(0, Math.PI * 2);
    const speed = state.rng.range(0.6, 2.6);
    state.particles.push({
      x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 0.7,
      life: state.rng.range(260, 640), born: performance.now(), color, size: state.rng.range(2, 4.5),
    });
  }
}

export function checkBattleEnd(state) {
  if (state.phase !== 'battle') return state.winner;
  const heroes = livingUnits(state, 'hero').length;
  const enemies = livingUnits(state, 'enemy').length;
  if (enemies === 0) {
    state.phase = 'won';
    state.winner = 'hero';
    addLog(state, 'Victory! Every enemy has fallen.', 'good');
  } else if (heroes === 0) {
    state.phase = 'lost';
    state.winner = 'enemy';
    addLog(state, 'Defeat. The squad has fallen.', 'bad');
  }
  return state.winner;
}

export function startRound(state) {
  state.units.forEach((u) => { u.acted = false; u.moved = false; });
  livingUnits(state).forEach((u) => {
    const terrain = terrainAt(state, u.x, u.y);
    if (terrain && terrain.heal && u.hp < u.maxHp) {
      const healed = Math.min(terrain.heal, u.maxHp - u.hp);
      u.hp += healed;
      addFloater(state, u.x, u.y, `+${healed}`, '#9be15d');
      addLog(state, `${u.name} rests on the Waystone and recovers ${healed} HP.`, 'good');
    }
  });
  state.queue = buildQueue(state);
  state.queueIndex = 0;
  showBanner(state, `Round ${state.round}`);
}

export function showBanner(state, text) {
  state.banner = text;
  state.bannerUntil = performance.now() + 1400;
}

export function nextActivation(state) {
  if (checkBattleEnd(state)) return null;
  while (state.queueIndex < state.queue.length) {
    const unit = unitById(state, state.queue[state.queueIndex]);
    state.queueIndex += 1;
    if (unit && unit.alive && !unit.acted) {
      state.activeId = unit.id;
      state.selectedId = unit.side === 'hero' ? unit.id : null;
      state.cursor = { x: unit.x, y: unit.y };
      unit.activations += 1;
      return unit;
    }
  }
  state.round += 1;
  startRound(state);
  return nextActivation(state);
}

export function endActivation(state, unit) {
  const terrain = terrainAt(state, unit.x, unit.y);
  if (unit.alive && terrain && terrain.hazard) {
    unit.hp -= terrain.hazard;
    addFloater(state, unit.x, unit.y, `-${terrain.hazard}`, '#ff8a5c');
    addLog(state, `${unit.name} ends on an Ember Vent and takes ${terrain.hazard} damage.`, 'bad');
    if (unit.hp <= 0) killUnit(state, unit, 'the vent');
  }
  unit.acted = true;
  state.forecast = null;
  state.targets = [];
  state.previewPath = [];
  checkBattleEnd(state);
}

export function killUnit(state, unit, cause) {
  if (!unit.alive) return;
  unit.alive = false;
  unit.hp = 0;
  burst(state, unit.x, unit.y, unit.side === 'hero' ? '#ffd166' : '#ff6b4a', 22);
  addLog(state, `${unit.name} falls to ${cause}.`, unit.side === 'hero' ? 'bad' : 'good');
  if (unit.side === 'enemy') state.stats.kills += 1;
  checkBattleEnd(state);
}
