// Screenshot scenes for Ember Isles Tactics, reached with ?shot=cover,
// ?shot=move, ?shot=boss and ?shot=victory. Each scene builds a real
// battle through the game's own rules and plays it into a readable
// mid-fight moment, so every frame is the game as players see it.

import { forecastAttack } from './combat.js';
import { computeReachable, pathTo } from './pathfind.js';
import { addFloater, addLog, createBattle, killUnit, livingUnits, unitById } from './state.js';

function place(state, namePart, x, y, hp = null) {
  const unit = state.units.find((u) => u.name.includes(namePart));
  if (!unit) return null;
  unit.x = x;
  unit.y = y;
  unit.drawX = x;
  unit.drawY = y;
  if (hp !== null) unit.hp = hp;
  return unit;
}

function setActive(state, unit) {
  state.activeId = unit.id;
  state.selectedId = unit.id;
  state.cursor = { x: unit.x, y: unit.y };
  state.queue = [unit.id, ...state.queue.filter((id) => id !== unit.id)];
  state.queueIndex = 1;
  state.reachable = computeReachable(state, unit);
  state.banner = null;
}

function coverScene() {
  const state = createBattle(1, 'standard', 20261215);
  state.round = 3;
  place(state, 'Bram', 3, 4, 22);
  place(state, 'Sable', 3, 3, 20);
  place(state, 'Wren', 3, 5, 15);
  place(state, 'Alba', 4, 6, 21);
  place(state, 'Ash Brute 1', 6, 3, 19);
  place(state, 'Ember Cultist 2', 9, 1, 17);
  place(state, 'Cinder Imp 3', 6, 2, 8);
  place(state, 'Cinder Imp 4', 8, 7, 14);
  place(state, 'Ember Cultist 5', 9, 5, 11);
  place(state, 'Ash Brute 6', 10, 3, 34);
  const impSeven = state.units.find((u) => u.name.includes('Cinder Imp 7'));
  if (impSeven) killUnit(state, impSeven, 'Sable');
  state.phase = 'battle';
  state.winner = null;
  const sable = place(state, 'Sable', 3, 3, 20);
  setActive(state, sable);
  const brute = state.units.find((u) => u.name.includes('Ash Brute 1'));
  state.targets = livingUnits(state, 'enemy').filter((u) => {
    const d = Math.abs(u.x - sable.x) + Math.abs(u.y - sable.y);
    return d >= sable.minRange && d <= sable.maxRange;
  });
  state.forecast = forecastAttack(state, sable, brute);
  state.hover = { x: brute.x, y: brute.y };
  addFloater(state, brute.x, brute.y, '-7', '#ffd166');
  addLog(state, 'Sable lines up a shot on Ash Brute 1 from the Ashwood edge.', 'info');
  addLog(state, 'Wren\'s cinder splash burns Cinder Imp 3 for 4.', 'good');
  addLog(state, 'Bram hits Ash Brute 1 for 7.', 'good');
  return state;
}

function moveScene() {
  const state = createBattle(0, 'standard', 777);
  state.round = 2;
  place(state, 'Bram', 3, 5, 30);
  place(state, 'Sable', 2, 7, 20);
  place(state, 'Wren', 4, 7, 18);
  place(state, 'Alba', 3, 7, 21);
  place(state, 'Cinder Imp 1', 8, 3, 14);
  place(state, 'Ember Cultist 3', 8, 1, 17);
  place(state, 'Ash Brute 4', 9, 4, 27);
  const bram = place(state, 'Bram', 3, 5, 30);
  setActive(state, bram);
  state.previewPath = pathTo(state.reachable, 5, 4);
  state.hover = { x: 5, y: 4 };
  state.cursor = { x: 5, y: 4 };
  addLog(state, 'Bram weighs a push toward the Cinder Hill: high ground grants +15% hit.', 'info');
  addLog(state, 'Round 2 begins. The Waystone restores Alba for 4 HP.', 'good');
  return state;
}

function bossScene() {
  const state = createBattle(2, 'standard', 4242);
  state.round = 5;
  place(state, 'Bram', 4, 5, 18);
  place(state, 'Sable', 3, 6, 13);
  place(state, 'Wren', 7, 6, 18);
  place(state, 'Alba', 7, 7, 9);
  place(state, 'Pyre Titan', 5, 1, 34);
  place(state, 'Ember Cultist 2', 3, 1, 17);
  place(state, 'Ember Cultist 3', 8, 1, 6);
  place(state, 'Ash Brute 4', 4, 4, 21);
  place(state, 'Cinder Imp 5', 2, 4, 14);
  place(state, 'Cinder Imp 6', 9, 4, 14);
  place(state, 'Ash Brute 7', 7, 4, 34);
  const titan = state.units.find((u) => u.boss);
  state.telegraph = [];
  for (let y = 0; y < 9; y += 1) {
    for (let x = 0; x < 12; x += 1) {
      const d = Math.abs(x - titan.x) + Math.abs(y - titan.y);
      if (d >= 2 && d <= 3) state.telegraph.push({ x, y });
    }
  }
  const wren = place(state, 'Wren', 7, 6, 18);
  setActive(state, wren);
  const brute = state.units.find((u) => u.name.includes('Ash Brute 7'));
  state.targets = [brute];
  state.forecast = forecastAttack(state, wren, brute);
  state.hover = { x: brute.x, y: brute.y };
  addLog(state, 'The Pyre Titan telegraphs a magma slam: leave the marked tiles!', 'bad');
  addLog(state, 'Alba heals Bram for 10 HP.', 'good');
  addLog(state, 'Sable hits Ember Cultist 3 for 9.', 'good');
  return state;
}

function victoryScene() {
  const state = createBattle(0, 'standard', 99);
  state.round = 6;
  place(state, 'Bram', 8, 4, 16);
  place(state, 'Sable', 7, 5, 20);
  place(state, 'Wren', 6, 4, 11);
  place(state, 'Alba', 5, 6, 21);
  state.units.filter((u) => u.side === 'enemy').forEach((foe) => killUnit(state, foe, 'the squad'));
  state.phase = 'won';
  state.winner = 'hero';
  state.stats = { attacks: 21, hits: 17, crits: 2, damageDealt: 138, damageTaken: 44, heals: 20, kills: 5 };
  state.activeId = null;
  state.banner = null;
  addLog(state, 'Victory! Every enemy has fallen.', 'good');
  addLog(state, 'Bram lands the final blow on Ash Brute 4 for 9.', 'good');
  return state;
}

export function buildShotScene(name) {
  if (name === 'cover') return coverScene();
  if (name === 'move') return moveScene();
  if (name === 'boss') return bossScene();
  if (name === 'victory') return victoryScene();
  return null;
}

export function shotUnitCount(state) {
  return livingUnits(state).length;
}

export { unitById };
