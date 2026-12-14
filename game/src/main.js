// Ember Isles Tactics: battle controller. Owns the screen flow, the
// activation state machine (move, preview, confirm, strike), enemy
// turn timing, HUD updates, and the headless self-test.

import { BOARD, CLASSES, DIFFICULTY, MAPS } from './config.js';
import { forecastAttack, forecastHeal, resolveAttack, resolveHeal, resolveTitanSlam, titanSlamTiles } from './combat.js';
import { planEnemyActivation, planHeroAutoplay } from './ai.js';
import { attachInput } from './input.js';
import { computeReachable, inRange, key, pathTo } from './pathfind.js';
import { classGlyph, drawBattle } from './render.js';
import { buildShotScene } from './shots.js';
import {
  activeUnit, addLog, checkBattleEnd, createBattle, endActivation,
  livingUnits, nextActivation, showBanner, terrainAt, unitAt, unitById,
} from './state.js';
import { ensureAudio, isMuted, setMuted, sfx, startAmbient } from './audio.js';

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const testMode = params.get('test') === '1';

let battle = null;
let mode = 'title';
let pendingStrike = null;
let moveAnim = null;
let enemyStep = null;
let selectedDifficulty = 'standard';
let selectedMap = 0;
let unlockedMaps = loadProgress();
let hudDirty = true;
let framesRendered = 0;

function loadProgress() {
  try {
    const saved = JSON.parse(window.localStorage.getItem('ember-isles-progress') || 'null');
    if (saved && Number.isInteger(saved.unlocked)) return Math.max(1, Math.min(MAPS.length, saved.unlocked));
  } catch (err) {
    // Storage unavailable (private mode); campaign still plays.
  }
  return 1;
}

function saveProgress() {
  try {
    window.localStorage.setItem('ember-isles-progress', JSON.stringify({ unlocked: unlockedMaps }));
  } catch (err) {
    // Non-fatal: progress simply will not persist.
  }
}

function targetsFrom(unit, fromX, fromY) {
  const foes = livingUnits(battle, 'enemy').filter((foe) => inRange(unit, fromX, fromY, foe));
  let allies = [];
  if (unit.healPower > 0) {
    allies = livingUnits(battle, 'hero').filter((ally) => {
      if (ally.hp >= ally.maxHp) return false;
      const distance = Math.abs(fromX - ally.x) + Math.abs(fromY - ally.y);
      return ally.id === unit.id || (distance >= 1 && distance <= 2);
    });
  }
  return [...foes, ...allies];
}

function refreshTargets() {
  const unit = activeUnit(battle);
  if (!unit || unit.side !== 'hero') {
    battle.targets = [];
    return;
  }
  battle.targets = targetsFrom(unit, unit.x, unit.y);
}

function setHint(text) {
  document.getElementById('hint-line').textContent = text;
  document.getElementById('status').textContent = text;
}

function startBattle(mapIndex, difficultyId) {
  ensureAudio();
  startAmbient();
  battle = createBattle(mapIndex, difficultyId, 1000 + mapIndex * 77 + Date.now() % 997);
  mode = 'move';
  pendingStrike = null;
  moveAnim = null;
  enemyStep = null;
  document.getElementById('title-overlay').classList.add('hidden');
  document.getElementById('end-overlay').classList.add('hidden');
  document.getElementById('objective').textContent = `${battle.map.name} — ${battle.map.objective}`;
  showBanner(battle, battle.map.name);
  sfx.turn();
  beginActivation();
  hudDirty = true;
}

function beginActivation() {
  if (!battle || battle.phase !== 'battle') return;
  const unit = nextActivation(battle);
  pendingStrike = null;
  battle.forecast = null;
  battle.previewPath = [];
  if (!unit) {
    finishBattle();
    return;
  }
  if (unit.side === 'hero') {
    mode = 'move';
    battle.reachable = computeReachable(battle, unit);
    refreshTargets();
    setHint(`${unit.name} to act: click a blue tile to move, a marked foe to strike, or press E to wait.`);
    sfx.select();
  } else {
    mode = 'enemy';
    battle.reachable = new Map();
    battle.targets = [];
    setHint(`${unit.name} is moving...`);
    enemyStep = { unitId: unit.id, stage: 'think', at: performance.now() + 520, plan: null };
  }
  hudDirty = true;
}

function finishActivation(unit) {
  endActivation(battle, unit);
  hudDirty = true;
  if (battle.phase !== 'battle') {
    finishBattle();
    return;
  }
  beginActivation();
}

function finishBattle() {
  mode = 'ended';
  enemyStep = null;
  const won = battle.winner === 'hero';
  if (won) {
    sfx.victory();
    if (battle.mapIndex + 1 < MAPS.length) {
      unlockedMaps = Math.max(unlockedMaps, battle.mapIndex + 2);
      saveProgress();
    }
  } else {
    sfx.defeat();
  }
  const stats = battle.stats;
  const accuracy = stats.attacks > 0 ? Math.round((stats.hits / stats.attacks) * 100) : 0;
  document.getElementById('end-title').textContent = won
    ? (battle.mapIndex === MAPS.length - 1 ? 'Campaign Complete!' : 'Victory!')
    : 'Defeat';
  document.getElementById('end-summary').textContent = won
    ? (battle.mapIndex === MAPS.length - 1
      ? 'The Pyre Titan crumbles to ash. The Ember Isles are free — thank you for playing!'
      : `${battle.map.name} is clear. The next isle burns ahead.`)
    : 'The squad has fallen. Regroup, use cover and high ground, and try again.';
  document.getElementById('end-stats').innerHTML = [
    `<div><b>Rounds:</b> ${battle.round}</div>`,
    `<div><b>Enemies defeated:</b> ${stats.kills}</div>`,
    `<div><b>Accuracy:</b> ${accuracy}% (${stats.hits}/${stats.attacks} strikes, ${stats.crits} criticals)</div>`,
    `<div><b>Damage dealt / taken:</b> ${stats.damageDealt} / ${stats.damageTaken}</div>`,
    `<div><b>Healing done:</b> ${stats.heals} HP</div>`,
    `<div><b>Heroes standing:</b> ${livingUnits(battle, 'hero').length} of 4</div>`,
  ].join('');
  const nextButton = document.getElementById('end-next-button');
  nextButton.disabled = !won || battle.mapIndex + 1 >= MAPS.length;
  nextButton.textContent = battle.mapIndex + 1 >= MAPS.length ? 'Final Map Cleared' : 'Next Map';
  document.getElementById('end-overlay').classList.remove('hidden');
  hudDirty = true;
}

function animateMove(unit, path, done) {
  if (path.length <= 1) {
    unit.moved = true;
    done();
    return;
  }
  moveAnim = { unitId: unit.id, path, step: 0, t: 0, done };
  unit.moved = true;
}

function stepMoveAnimation(now) {
  if (!moveAnim) return;
  const unit = unitById(battle, moveAnim.unitId);
  if (!unit) { moveAnim = null; return; }
  const speed = 0.011;
  moveAnim.t += speed * 16;
  while (moveAnim.t >= 1 && moveAnim.step < moveAnim.path.length - 1) {
    moveAnim.t -= 1;
    moveAnim.step += 1;
    sfx.move();
  }
  const from = moveAnim.path[moveAnim.step];
  const to = moveAnim.path[Math.min(moveAnim.step + 1, moveAnim.path.length - 1)];
  const t = Math.min(1, moveAnim.t);
  unit.drawX = from.x + (to.x - from.x) * t;
  unit.drawY = from.y + (to.y - from.y) * t;
  if (moveAnim.step >= moveAnim.path.length - 1 && t >= 1) {
    unit.x = to.x;
    unit.y = to.y;
    unit.drawX = to.x;
    unit.drawY = to.y;
    const done = moveAnim.done;
    moveAnim = null;
    hudDirty = true;
    done();
  }
}

function strikeSfx(unit, result) {
  if (!result.hit) { sfx.miss(); return; }
  if (unit.classId === 'archer') sfx.bow();
  else if (unit.classId === 'pyromancer' || unit.classId === 'cultist') sfx.fire();
  else sfx.sword();
}

function executeStrike(attacker, target, fromTile) {
  const beforeAlive = new Set(battle.units.filter((u) => u.alive).map((u) => u.id));
  let result;
  if (target.side === 'hero') {
    result = resolveHeal(battle, attacker, target);
    sfx.heal();
  } else {
    result = resolveAttack(battle, attacker, target, fromTile.x, fromTile.y);
    strikeSfx(attacker, result);
  }
  battle.units.forEach((u) => {
    if (beforeAlive.has(u.id) && !u.alive) sfx.death();
  });
  battle.forecast = null;
  pendingStrike = null;
  hudDirty = true;
  window.setTimeout(() => finishActivation(attacker), 420);
}

function confirmPendingStrike() {
  if (!pendingStrike) return;
  const attacker = activeUnit(battle);
  const target = unitById(battle, pendingStrike.targetId);
  if (!attacker || !target || !target.alive) { pendingStrike = null; return; }
  const moveTo = pendingStrike.moveTo;
  pendingStrike = null;
  mode = 'resolving';
  if (moveTo && (moveTo.x !== attacker.x || moveTo.y !== attacker.y)) {
    const path = pathTo(battle.reachable, moveTo.x, moveTo.y);
    battle.previewPath = [];
    animateMove(attacker, path, () => executeStrike(attacker, target, { x: attacker.x, y: attacker.y }));
  } else {
    attacker.moved = true;
    executeStrike(attacker, target, { x: attacker.x, y: attacker.y });
  }
}

function openForecast(target, moveTo) {
  const unit = activeUnit(battle);
  const from = moveTo || { x: unit.x, y: unit.y };
  pendingStrike = { targetId: target.id, moveTo: moveTo || null };
  battle.forecast = target.side === 'hero'
    ? { heal: forecastHeal(unit, target), attackerId: unit.id, defenderId: target.id }
    : forecastAttack(battle, unit, target, from.x, from.y);
  mode = 'confirm';
  sfx.select();
  hudDirty = true;
}

function handleTile(tile) {
  if (!battle || battle.phase !== 'battle' || moveAnim || enemyStep) return;
  const unit = activeUnit(battle);
  if (!unit || unit.side !== 'hero') return;
  battle.cursor = { x: tile.x, y: tile.y };
  ensureAudio();
  const clickedUnit = unitAt(battle, tile.x, tile.y);
  if (mode === 'confirm' && pendingStrike && clickedUnit && clickedUnit.id === pendingStrike.targetId) {
    confirmPendingStrike();
    return;
  }
  if (clickedUnit && clickedUnit.id === unit.id && mode === 'move') {
    mode = 'act';
    battle.previewPath = [];
    refreshTargets();
    setHint(`${unit.name} holds position. Strike a marked target, or press E to wait.`);
    hudDirty = true;
    return;
  }
  if (clickedUnit && battle.targets.some((t) => t.id === clickedUnit.id)) {
    openForecast(clickedUnit, null);
    return;
  }
  if (clickedUnit && clickedUnit.side === 'enemy' && mode === 'move' && battle.hover) {
    const hoverTargets = targetsFrom(unit, battle.hover.x, battle.hover.y);
    if (hoverTargets.some((t) => t.id === clickedUnit.id) && battle.reachable.has(key(battle.hover.x, battle.hover.y))) {
      openForecast(clickedUnit, { x: battle.hover.x, y: battle.hover.y });
      return;
    }
  }
  if (mode === 'move' && battle.reachable.has(key(tile.x, tile.y))) {
    const path = pathTo(battle.reachable, tile.x, tile.y);
    battle.previewPath = [];
    mode = 'resolving';
    animateMove(unit, path, () => {
      mode = 'act';
      refreshTargets();
      setHint(battle.targets.length > 0
        ? `${unit.name} moved. Strike a marked target, or press E to wait.`
        : `No target in range. Press E to end ${unit.name}'s activation.`);
      hudDirty = true;
    });
    return;
  }
  sfx.denied();
}

function handleHover(tile) {
  if (!battle) return;
  battle.hover = tile;
  if (tile) battle.cursor = { x: tile.x, y: tile.y };
  const unit = activeUnit(battle);
  if (unit && unit.side === 'hero' && mode === 'move' && tile && battle.reachable.has(key(tile.x, tile.y))) {
    battle.previewPath = pathTo(battle.reachable, tile.x, tile.y);
    battle.targets = targetsFrom(unit, tile.x, tile.y);
  } else if (unit && unit.side === 'hero' && mode === 'move') {
    battle.previewPath = [];
    refreshTargets();
  }
  hudDirty = true;
}

function handleCommand(command) {
  if (command === 'mute') {
    setMuted(!isMuted());
    document.getElementById('sound-button').textContent = isMuted() ? 'Sound: Off' : 'Sound: On';
    if (!isMuted()) startAmbient();
    return;
  }
  if (command === 'help') {
    document.getElementById('help-overlay').classList.toggle('hidden');
    return;
  }
  if (!battle || battle.phase !== 'battle') return;
  if (command === 'confirm') {
    if (mode === 'confirm') confirmPendingStrike();
    else handleTile({ x: battle.cursor.x, y: battle.cursor.y });
  } else if (command === 'cancel') {
    if (mode === 'confirm') {
      pendingStrike = null;
      battle.forecast = null;
      const unit = activeUnit(battle);
      mode = unit && unit.moved ? 'act' : 'move';
      refreshTargets();
      setHint('Strike cancelled. Choose another target or tile.');
    } else if (mode === 'act') {
      const unit = activeUnit(battle);
      if (unit && !unit.moved) {
        mode = 'move';
        battle.reachable = computeReachable(battle, unit);
        refreshTargets();
        setHint(`${unit.name} to act: click a blue tile to move.`);
      }
    }
    hudDirty = true;
  } else if (command === 'wait') {
    const unit = activeUnit(battle);
    if (unit && unit.side === 'hero' && !moveAnim && (mode === 'move' || mode === 'act' || mode === 'confirm')) {
      addLog(battle, `${unit.name} waits.`, 'info');
      finishActivation(unit);
    }
  } else if (command === 'focus') {
    const unit = activeUnit(battle);
    if (unit) battle.cursor = { x: unit.x, y: unit.y };
  }
}

function runEnemyStep(now) {
  if (!enemyStep || now < enemyStep.at || moveAnim) return;
  const unit = unitById(battle, enemyStep.unitId);
  if (!unit || !unit.alive) { enemyStep = null; beginActivation(); return; }
  if (enemyStep.stage === 'think') {
    if (unit.slamPending) {
      unit.slamPending = false;
      sfx.slam();
      resolveTitanSlam(battle, unit);
      hudDirty = true;
      if (battle.phase !== 'battle') { enemyStep = null; finishBattle(); return; }
      enemyStep.stage = 'plan';
      enemyStep.at = now + 650;
      return;
    }
    enemyStep.stage = 'plan';
  }
  if (enemyStep.stage === 'plan') {
    const plan = planEnemyActivation(battle, unit);
    enemyStep.plan = plan;
    if (plan.kind === 'slam-telegraph') {
      battle.telegraph = titanSlamTiles(battle, unit);
      unit.slamPending = true;
      addLog(battle, 'The Pyre Titan telegraphs a magma slam: leave the marked tiles!', 'bad');
      sfx.turn();
      hudDirty = true;
      enemyStep = null;
      window.setTimeout(() => finishActivation(unit), 650);
      return;
    }
    if (plan.kind === 'wait') {
      addLog(battle, `${unit.name} holds its ground.`, 'info');
      enemyStep = null;
      window.setTimeout(() => finishActivation(unit), 380);
      return;
    }
    enemyStep.stage = 'move';
    const reachable = computeReachable(battle, unit);
    const path = pathTo(reachable, plan.moveTo.x, plan.moveTo.y);
    animateMove(unit, path, () => {
      enemyStep.stage = 'strike';
      enemyStep.at = performance.now() + 300;
    });
    return;
  }
  if (enemyStep.stage === 'strike') {
    const plan = enemyStep.plan;
    enemyStep = null;
    if (plan && plan.kind === 'attack') {
      const target = unitById(battle, plan.targetId);
      if (target && target.alive) {
        const beforeAlive = new Set(battle.units.filter((u) => u.alive).map((u) => u.id));
        const result = resolveAttack(battle, unit, target);
        strikeSfx(unit, result);
        battle.units.forEach((u) => { if (beforeAlive.has(u.id) && !u.alive) sfx.death(); });
        hudDirty = true;
        window.setTimeout(() => finishActivation(unit), 520);
        return;
      }
    }
    finishActivation(unit);
  }
}

function renderQueue() {
  const bar = document.getElementById('queue-bar');
  if (!battle) { bar.innerHTML = ''; return; }
  const seen = new Set();
  const chips = [];
  battle.queue.forEach((id) => {
    if (seen.has(id)) return;
    seen.add(id);
    const unit = unitById(battle, id);
    if (!unit) return;
    const cls = CLASSES[unit.classId];
    const classes = ['queue-chip', unit.side];
    if (unit.id === battle.activeId) classes.push('active');
    if (unit.acted && unit.alive) classes.push('acted');
    if (!unit.alive) classes.push('dead');
    chips.push(`<span class="${classes.join(' ')}"><span class="glyph" style="background:${cls.color}">${classGlyph(unit.classId)}</span>${unit.name} · ${unit.hp} HP</span>`);
  });
  bar.innerHTML = chips.join('');
  document.getElementById('round-label').textContent = `Round ${battle.round} · Enemies left: ${livingUnits(battle, 'enemy').length}`;
}

function renderUnitCard() {
  const nameEl = document.getElementById('unit-card-name');
  const classEl = document.getElementById('unit-card-class');
  const fillEl = document.getElementById('unit-hp-fill');
  const statsEl = document.getElementById('unit-stats');
  const terrainEl = document.getElementById('terrain-line');
  if (!battle) return;
  let unit = null;
  if (battle.hover) unit = unitAt(battle, battle.hover.x, battle.hover.y);
  if (!unit) unit = activeUnit(battle);
  if (!unit) {
    nameEl.textContent = '—';
    classEl.textContent = 'Hover a unit to inspect it.';
    statsEl.innerHTML = '';
    terrainEl.textContent = '';
    fillEl.style.width = '0%';
    return;
  }
  const cls = CLASSES[unit.classId];
  nameEl.textContent = `${unit.name} ${unit.side === 'hero' ? '(Hero)' : '(Enemy)'}`;
  classEl.textContent = `${cls.name} · ${cls.weapon} — ${cls.blurb}`;
  const ratio = Math.max(0, unit.hp / unit.maxHp);
  fillEl.style.width = `${ratio * 100}%`;
  fillEl.style.background = ratio > 0.5 ? '#7ed957' : ratio > 0.25 ? '#ffc93c' : '#ff5252';
  statsEl.innerHTML = [
    `<span>HP <b>${unit.hp}/${unit.maxHp}</b></span>`,
    `<span>Move <b>${unit.move}</b> · Speed <b>${unit.speed}</b></span>`,
    `<span>Power <b>${unit.power}</b> · Armor <b>${unit.armor}</b></span>`,
    `<span>Range <b>${unit.minRange}-${unit.maxRange}</b> · Hit <b>${unit.hit}%</b></span>`,
  ].join('');
  const terrain = terrainAt(battle, unit.x, unit.y);
  terrainEl.textContent = terrain ? `Standing on ${terrain.name}: ${terrain.blurb}` : '';
}

function renderForecast() {
  const titleEl = document.getElementById('forecast-title');
  const bodyEl = document.getElementById('forecast-body');
  const confirmButton = document.getElementById('confirm-button');
  if (!battle || !battle.forecast) {
    titleEl.textContent = 'No target selected';
    bodyEl.innerHTML = '<div class="forecast-row">Move, then hover an enemy in range to preview the strike.</div>';
    confirmButton.disabled = true;
    confirmButton.textContent = 'Strike!';
    return;
  }
  const forecast = battle.forecast;
  const attacker = unitById(battle, forecast.attackerId);
  const defender = unitById(battle, forecast.defenderId);
  if (!attacker || !defender) return;
  if (forecast.heal) {
    titleEl.textContent = `${attacker.name} heals ${defender.name}`;
    bodyEl.innerHTML = [
      `<div class="forecast-row">Restores <b>+${forecast.heal.amount} HP</b> (${defender.hp} → ${defender.hp + forecast.heal.amount})</div>`,
      '<div class="forecast-row">Healing never misses and draws no counterattack.</div>',
      '<div id="forecast-reasons">Click Strike or press Enter to confirm. Esc cancels.</div>',
    ].join('');
    confirmButton.textContent = 'Heal!';
    confirmButton.disabled = false;
    return;
  }
  const counterText = forecast.counter
    ? `Counter: <b>${forecast.counter.chance}%</b> for <b>${forecast.counter.min}-${forecast.counter.max}</b> damage`
    : 'No counterattack (target cannot reach you).';
  titleEl.textContent = `${attacker.name} → ${defender.name}`;
  bodyEl.innerHTML = [
    `<div class="forecast-row">Hit chance <b>${forecast.chance}%</b> · Damage <b>${forecast.min}-${forecast.max}</b>${forecast.lethal ? ' · <b>LETHAL</b>' : ''}${forecast.splash ? ' · splash fire' : ''}</div>`,
    `<div class="forecast-row">${counterText}</div>`,
    `<div id="forecast-reasons">${forecast.reasons.length > 0 ? `Modifiers: ${forecast.reasons.join(', ')}.` : 'No terrain modifiers.'} Click Strike or press Enter. Esc cancels.</div>`,
  ].join('');
  confirmButton.textContent = 'Strike!';
  confirmButton.disabled = false;
}

function renderLog() {
  const list = document.getElementById('log-list');
  if (!battle) { list.innerHTML = ''; return; }
  list.innerHTML = battle.log.slice(0, 9).map((entry) => `<li class="${entry.kind}">${entry.text}</li>`).join('');
}

function refreshHud() {
  renderQueue();
  renderUnitCard();
  renderForecast();
  renderLog();
  document.getElementById('wait-button').disabled = !(battle && battle.phase === 'battle' && activeUnit(battle) && activeUnit(battle).side === 'hero' && !moveAnim && !enemyStep);
  hudDirty = false;
}

function buildTitleChoices() {
  const difficultyRow = document.getElementById('difficulty-row');
  difficultyRow.innerHTML = '';
  Object.entries(DIFFICULTY).forEach(([id, info]) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `choice-button${id === selectedDifficulty ? ' selected' : ''}`;
    button.textContent = info.name;
    button.title = info.blurb;
    button.addEventListener('click', () => { selectedDifficulty = id; buildTitleChoices(); });
    difficultyRow.appendChild(button);
  });
  const mapRow = document.getElementById('map-row');
  mapRow.innerHTML = '';
  MAPS.forEach((map, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    const locked = index + 1 > unlockedMaps;
    button.className = `choice-button${index === selectedMap ? ' selected' : ''}`;
    button.textContent = locked ? `${map.name} (locked)` : map.name;
    button.disabled = locked;
    button.addEventListener('click', () => { selectedMap = index; buildTitleChoices(); });
    mapRow.appendChild(button);
  });
}

function wireButtons() {
  document.getElementById('play-button').addEventListener('click', () => startBattle(selectedMap, selectedDifficulty));
  document.getElementById('help-button').addEventListener('click', () => handleCommand('help'));
  document.getElementById('help-close-button').addEventListener('click', () => document.getElementById('help-overlay').classList.add('hidden'));
  document.getElementById('sound-button').addEventListener('click', () => handleCommand('mute'));
  document.getElementById('restart-button').addEventListener('click', () => { if (battle) startBattle(battle.mapIndex, battle.difficultyId); });
  document.getElementById('menu-button').addEventListener('click', showTitle);
  document.getElementById('confirm-button').addEventListener('click', () => handleCommand('confirm'));
  document.getElementById('wait-button').addEventListener('click', () => handleCommand('wait'));
  document.getElementById('end-retry-button').addEventListener('click', () => startBattle(battle.mapIndex, battle.difficultyId));
  document.getElementById('end-next-button').addEventListener('click', () => startBattle(Math.min(MAPS.length - 1, battle.mapIndex + 1), battle.difficultyId));
  document.getElementById('end-menu-button').addEventListener('click', showTitle);
}

function showTitle() {
  mode = 'title';
  enemyStep = null;
  moveAnim = null;
  buildTitleChoices();
  document.getElementById('end-overlay').classList.add('hidden');
  document.getElementById('title-overlay').classList.remove('hidden');
  setHint('Choose a difficulty and map, then press Start Battle.');
}

function applyPlanInstant(state, unit, plan) {
  if (!plan || plan.kind === 'wait') return;
  if (plan.kind === 'slam-telegraph') {
    state.telegraph = titanSlamTiles(state, unit);
    unit.slamPending = true;
    return;
  }
  if (plan.moveTo) {
    unit.x = plan.moveTo.x;
    unit.y = plan.moveTo.y;
    unit.drawX = unit.x;
    unit.drawY = unit.y;
    unit.moved = true;
  }
  if (plan.kind === 'attack') {
    const target = unitById(state, plan.targetId);
    if (target && target.alive) resolveAttack(state, unit, target);
  } else if (plan.kind === 'heal') {
    const target = unitById(state, plan.targetId);
    if (target && target.alive) resolveHeal(state, unit, target);
  }
}

function runSelfTest() {
  const results = [];
  MAPS.forEach((map, mapIndex) => {
    const state = createBattle(mapIndex, 'standard', 1234 + mapIndex);
    let guard = 0;
    while (state.phase === 'battle' && guard < 600) {
      guard += 1;
      const unit = nextActivation(state);
      if (!unit) break;
      if (unit.slamPending) {
        unit.slamPending = false;
        resolveTitanSlam(state, unit);
        if (state.phase !== 'battle') break;
      }
      const plan = unit.side === 'hero' ? planHeroAutoplay(state, unit) : planEnemyActivation(state, unit);
      applyPlanInstant(state, unit, plan);
      endActivation(state, unit);
    }
    results.push(`${map.name}: ${state.winner || 'unfinished'} in ${state.round} rounds`);
  });
  const passed = results.every((line) => !line.includes('unfinished'));
  const summary = `TEST ${passed ? 'PASS' : 'FAIL'} — ${results.join(' · ')}`;
  document.title = summary;
  document.getElementById('status').textContent = summary;
  document.getElementById('hint-line').textContent = summary;
  window.__testResult = summary;
  return summary;
}

function mainLoop(now) {
  if (battle) {
    stepMoveAnimation(now);
    if (!shotName) runEnemyStep(now);
    drawBattle(ctx, battle, now);
    if (hudDirty) refreshHud();
    framesRendered += 1;
    if (shotName && framesRendered >= 3) window.__shotReady = true;
  }
  window.requestAnimationFrame(mainLoop);
}

function boot() {
  wireButtons();
  attachInput(canvas, {
    onHover: handleHover,
    onTile: handleTile,
    onCursorMove: (dx, dy) => {
      if (!battle) return;
      battle.cursor = {
        x: Math.max(0, Math.min(BOARD.cols - 1, battle.cursor.x + dx)),
        y: Math.max(0, Math.min(BOARD.rows - 1, battle.cursor.y + dy)),
      };
      handleHover({ x: battle.cursor.x, y: battle.cursor.y });
    },
    onCommand: handleCommand,
  });
  if (testMode) {
    runSelfTest();
    battle = createBattle(0, 'standard', 5);
    document.getElementById('title-overlay').classList.add('hidden');
    hudDirty = true;
  } else if (shotName) {
    battle = buildShotScene(shotName) || createBattle(0, 'standard', 5);
    document.getElementById('title-overlay').classList.add('hidden');
    document.getElementById('objective').textContent = `${battle.map.name} — ${battle.map.objective}`;
    mode = battle.phase === 'battle' ? 'confirm' : 'ended';
    if (battle.phase === 'won') finishBattle();
    const shotHints = {
      cover: 'Sable to act: strike preview open — hit chance, damage and counter on the right.',
      move: 'Bram to act: the dashed line previews his path and its move cost.',
      boss: 'Wren to act: the Titan\'s magma slam is telegraphed — leave the orange tiles!',
      victory: 'Victory! Every enemy has fallen.',
    };
    setHint(shotHints[shotName] || 'Strike preview open: hit chance, damage and counter shown on the right.');
    hudDirty = true;
  } else {
    battle = createBattle(0, 'standard', 5);
    buildTitleChoices();
    showTitle();
  }
  window.requestAnimationFrame(mainLoop);
}

boot();
