// Combat resolution for Ember Isles Tactics: hit forecasts with named
// modifiers, damage rolls, counters, splash fire, healing and the
// Pyre Titan's telegraphed slam. Every miss explains itself in the log.

import { CRIT_CHANCE, CRIT_MULTIPLIER, TITAN_SLAM_DAMAGE } from './config.js';
import { addFloater, addLog, burst, checkBattleEnd, killUnit, terrainAt } from './state.js';
import { inRange, splashTiles } from './pathfind.js';

export function hitChance(state, attacker, defender, fromX = attacker.x, fromY = attacker.y) {
  const reasons = [];
  let chance = attacker.hit;
  const attackerTerrain = terrainAt(state, fromX, fromY);
  const defenderTerrain = terrainAt(state, defender.x, defender.y);
  if (attackerTerrain && attackerTerrain.hitBonus) {
    chance += attackerTerrain.hitBonus;
    reasons.push(`high ground +${attackerTerrain.hitBonus}%`);
  }
  if (defenderTerrain && defenderTerrain.cover) {
    chance -= defenderTerrain.cover;
    reasons.push(`${defenderTerrain.name} cover -${defenderTerrain.cover}%`);
  }
  return { chance: Math.max(5, Math.min(99, chance)), reasons };
}

export function damageRange(attacker, defender) {
  const base = Math.max(1, attacker.power - defender.armor);
  return { min: base, max: base + 3 };
}

export function forecastAttack(state, attacker, defender, fromX = attacker.x, fromY = attacker.y) {
  const hit = hitChance(state, attacker, defender, fromX, fromY);
  const damage = damageRange(attacker, defender);
  let counter = null;
  if (defender.alive && inRange(defender, defender.x, defender.y, { x: fromX, y: fromY })) {
    const counterHit = hitChance(state, defender, attacker, defender.x, defender.y);
    const counterDamage = damageRange(defender, attacker);
    counter = { chance: counterHit.chance, min: counterDamage.min, max: counterDamage.max, reasons: counterHit.reasons };
  }
  return {
    attackerId: attacker.id, defenderId: defender.id,
    chance: hit.chance, reasons: hit.reasons,
    min: damage.min, max: damage.max,
    lethal: damage.min >= defender.hp, counter,
    splash: attacker.splash,
  };
}

export function forecastHeal(healer, ally) {
  const amount = Math.min(healer.healPower, ally.maxHp - ally.hp);
  return { healerId: healer.id, allyId: ally.id, amount, full: amount <= 0 };
}

function applyDamage(state, target, amount, sourceName) {
  target.hp -= amount;
  target.flash = performance.now();
  addFloater(state, target.x, target.y, `-${amount}`, target.side === 'hero' ? '#ff7b6b' : '#ffd166');
  burst(state, target.x, target.y, '#ffb35c', 10);
  if (target.side === 'enemy') state.stats.damageDealt += amount;
  else state.stats.damageTaken += amount;
  if (target.hp <= 0) killUnit(state, target, sourceName);
}

function rollStrike(state, attacker, defender, fromX, fromY, isCounter) {
  const forecast = forecastAttack(state, attacker, defender, fromX, fromY);
  if (attacker.side === 'hero') state.stats.attacks += 1;
  const roll = state.rng.range(0, 100);
  if (roll >= forecast.chance) {
    const why = forecast.reasons.length > 0 ? ` (${forecast.reasons.join(', ')})` : '';
    addFloater(state, defender.x, defender.y, 'MISS', '#cfd8dc');
    addLog(state, `${attacker.name} ${isCounter ? 'counters and misses' : 'misses'} ${defender.name}${why}.`, 'info');
    return { hit: false, forecast };
  }
  if (attacker.side === 'hero') state.stats.hits += 1;
  const crit = state.rng.chance(CRIT_CHANCE);
  let damage = state.rng.int(forecast.min, forecast.max);
  if (crit) {
    damage = Math.round(damage * CRIT_MULTIPLIER);
    if (attacker.side === 'hero') state.stats.crits += 1;
    state.shake = 6;
    addFloater(state, defender.x, defender.y, 'CRIT!', '#ffe082');
  }
  addLog(state, `${attacker.name} hits ${defender.name} for ${damage}${crit ? ' (critical)' : ''}.`, attacker.side === 'hero' ? 'good' : 'bad');
  applyDamage(state, defender, damage, attacker.name);
  if (attacker.splash && defender.alive !== undefined) {
    splashTiles(defender.x, defender.y).forEach((tile) => {
      const splashed = state.units.find((u) => u.alive && u.x === tile.x && u.y === tile.y && u.side !== attacker.side);
      if (splashed) {
        const splashDamage = Math.max(1, Math.floor(damage / 2));
        addLog(state, `Cinder splash burns ${splashed.name} for ${splashDamage}.`, attacker.side === 'hero' ? 'good' : 'bad');
        applyDamage(state, splashed, splashDamage, `${attacker.name}'s splash`);
      }
    });
  }
  return { hit: true, damage, crit, forecast };
}

export function resolveAttack(state, attacker, defender, fromX = attacker.x, fromY = attacker.y) {
  const result = rollStrike(state, attacker, defender, fromX, fromY, false);
  if (defender.alive && inRange(defender, defender.x, defender.y, { x: fromX, y: fromY })) {
    rollStrike(state, defender, attacker, defender.x, defender.y, true);
  }
  checkBattleEnd(state);
  return result;
}

export function resolveHeal(state, healer, ally) {
  const forecast = forecastHeal(healer, ally);
  if (forecast.amount <= 0) {
    addLog(state, `${ally.name} is already at full health.`, 'info');
    return forecast;
  }
  ally.hp += forecast.amount;
  state.stats.heals += forecast.amount;
  addFloater(state, ally.x, ally.y, `+${forecast.amount}`, '#9be15d');
  burst(state, ally.x, ally.y, '#b9f6ca', 12);
  addLog(state, `${healer.name} heals ${ally.name} for ${forecast.amount} HP.`, 'good');
  return forecast;
}

export function titanSlamTiles(state, titan) {
  const tiles = [];
  for (let y = 0; y < 9; y += 1) {
    for (let x = 0; x < 12; x += 1) {
      const distance = Math.abs(x - titan.x) + Math.abs(y - titan.y);
      if (distance >= 2 && distance <= 3) tiles.push({ x, y });
    }
  }
  return tiles;
}

export function resolveTitanSlam(state, titan) {
  const tiles = titanSlamTiles(state, titan);
  state.shake = 10;
  addLog(state, 'The Pyre Titan slams the ground. Magma erupts!', 'bad');
  tiles.forEach((tile) => burst(state, tile.x, tile.y, '#ff7043', 6));
  state.units.filter((u) => u.alive && u.side === 'hero').forEach((hero) => {
    if (tiles.some((t) => t.x === hero.x && t.y === hero.y)) {
      applyDamage(state, hero, TITAN_SLAM_DAMAGE, 'the magma slam');
    }
  });
  state.telegraph = [];
  checkBattleEnd(state);
}
