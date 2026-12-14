// Enemy AI for Ember Isles Tactics. Each foe scores every tile it can
// reach against every hero it could strike from there, weighing expected
// damage, kills, cover, high ground and vent danger, then takes the best.

import { TITAN_SLAM_EVERY } from './config.js';
import { forecastAttack } from './combat.js';
import { computeReachable, inRange, key } from './pathfind.js';
import { livingUnits, terrainAt } from './state.js';

function tileBonus(state, unit, x, y) {
  const terrain = terrainAt(state, x, y);
  let bonus = 0;
  if (terrain.cover) bonus += terrain.cover * 0.08;
  if (terrain.hitBonus) bonus += terrain.hitBonus * 0.08;
  if (terrain.hazard) bonus -= 3.5;
  if (terrain.heal) bonus += 0.6;
  const heroes = livingUnits(state, 'hero');
  const nearest = Math.min(...heroes.map((h) => Math.abs(h.x - x) + Math.abs(h.y - y)));
  bonus -= nearest * 0.12;
  return bonus;
}

function scoreAttack(state, unit, hero, fromX, fromY) {
  const forecast = forecastAttack(state, unit, hero, fromX, fromY);
  const expected = ((forecast.min + forecast.max) / 2) * (forecast.chance / 100);
  let score = expected;
  if (forecast.min >= hero.hp) score += 14;
  else if (forecast.max >= hero.hp) score += 7;
  score += (1 - hero.hp / hero.maxHp) * 3;
  if (hero.classId === 'cleric') score += 1.6;
  if (forecast.counter) {
    const counterExpected = ((forecast.counter.min + forecast.counter.max) / 2) * (forecast.counter.chance / 100);
    score -= counterExpected * 0.55;
    if (forecast.counter.min >= unit.hp) score -= 6;
  }
  if (unit.splash) score += 1.2;
  return score;
}

export function planEnemyActivation(state, unit) {
  if (unit.boss && unit.activations % TITAN_SLAM_EVERY === 0) {
    return { kind: 'slam-telegraph' };
  }
  const reachable = computeReachable(state, unit);
  const heroes = livingUnits(state, 'hero');
  let best = null;
  reachable.forEach((tile) => {
    const bonus = tileBonus(state, unit, tile.x, tile.y);
    heroes.forEach((hero) => {
      if (!inRange(unit, tile.x, tile.y, hero)) return;
      const score = scoreAttack(state, unit, hero, tile.x, tile.y) + bonus;
      if (!best || score > best.score) {
        best = { kind: 'attack', moveTo: { x: tile.x, y: tile.y }, targetId: hero.id, score };
      }
    });
    if (!best || bonus - tile.cost * 0.05 > best.score) {
      const drift = { kind: 'move', moveTo: { x: tile.x, y: tile.y }, targetId: null, score: bonus - tile.cost * 0.05 };
      if (!best || drift.score > best.score) best = drift;
    }
  });
  if (!best) return { kind: 'wait' };
  if (best.kind === 'move' && best.moveTo.x === unit.x && best.moveTo.y === unit.y) return { kind: 'wait' };
  return best;
}

export function planHeroAutoplay(state, unit) {
  const reachable = computeReachable(state, unit);
  const enemies = livingUnits(state, 'enemy');
  if (unit.healPower > 0) {
    const wounded = livingUnits(state, 'hero').filter((h) => h.hp < h.maxHp - 3);
    let healPlan = null;
    reachable.forEach((tile) => {
      wounded.forEach((ally) => {
        const distance = Math.abs(tile.x - ally.x) + Math.abs(tile.y - ally.y);
        if (distance >= 1 && distance <= 2) {
          const score = (ally.maxHp - ally.hp) + tileBonus(state, unit, tile.x, tile.y);
          if (!healPlan || score > healPlan.score) healPlan = { kind: 'heal', moveTo: { x: tile.x, y: tile.y }, targetId: ally.id, score };
        }
      });
    });
    if (healPlan) return healPlan;
  }
  let best = null;
  reachable.forEach((tile) => {
    const bonus = tileBonus(state, unit, tile.x, tile.y);
    enemies.forEach((foe) => {
      if (!inRange(unit, tile.x, tile.y, foe)) return;
      const forecast = forecastAttack(state, unit, foe, tile.x, tile.y);
      const expected = ((forecast.min + forecast.max) / 2) * (forecast.chance / 100);
      let score = expected + bonus;
      if (forecast.min >= foe.hp) score += 12;
      if (forecast.counter) score -= ((forecast.counter.min + forecast.counter.max) / 2) * (forecast.counter.chance / 100) * 0.4;
      if (!best || score > best.score) best = { kind: 'attack', moveTo: { x: tile.x, y: tile.y }, targetId: foe.id, score };
    });
  });
  if (best) return best;
  let drift = null;
  reachable.forEach((tile) => {
    const nearest = Math.min(...enemies.map((e) => Math.abs(e.x - tile.x) + Math.abs(e.y - tile.y)));
    const score = -nearest + tileBonus(state, unit, tile.x, tile.y);
    if (!drift || score > drift.score) drift = { kind: 'move', moveTo: { x: tile.x, y: tile.y }, targetId: null, score };
  });
  return drift || { kind: 'wait' };
}

export function reachableKeySet(reachable) {
  return new Set(reachable.keys());
}

export { key };
