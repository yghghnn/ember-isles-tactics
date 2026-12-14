// Movement and range maths for Ember Isles Tactics.
// Reachable tiles come from a Dijkstra flood over terrain move costs;
// attack tiles are Manhattan rings clipped to the board.

import { BOARD } from './config.js';
import { terrainAt, unitAt } from './state.js';

export function key(x, y) {
  return `${x},${y}`;
}

export function manhattan(ax, ay, bx, by) {
  return Math.abs(ax - bx) + Math.abs(ay - by);
}

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export function computeReachable(state, unit) {
  const best = new Map();
  const startKey = key(unit.x, unit.y);
  best.set(startKey, { x: unit.x, y: unit.y, cost: 0, from: null });
  const frontier = [{ x: unit.x, y: unit.y, cost: 0 }];
  while (frontier.length > 0) {
    frontier.sort((a, b) => a.cost - b.cost);
    const current = frontier.shift();
    const record = best.get(key(current.x, current.y));
    if (!record || current.cost > record.cost) continue;
    for (const [dx, dy] of DIRS) {
      const nx = current.x + dx;
      const ny = current.y + dy;
      if (nx < 0 || ny < 0 || nx >= BOARD.cols || ny >= BOARD.rows) continue;
      const terrain = terrainAt(state, nx, ny);
      if (!terrain || !terrain.passable) continue;
      const occupant = unitAt(state, nx, ny);
      if (occupant && occupant.id !== unit.id) continue;
      const cost = current.cost + terrain.moveCost;
      if (cost > unit.move) continue;
      const existing = best.get(key(nx, ny));
      if (!existing || cost < existing.cost) {
        best.set(key(nx, ny), { x: nx, y: ny, cost, from: key(current.x, current.y) });
        frontier.push({ x: nx, y: ny, cost });
      }
    }
  }
  return best;
}

export function pathTo(reachable, x, y) {
  const path = [];
  let cursor = reachable.get(key(x, y));
  if (!cursor) return path;
  while (cursor) {
    path.unshift({ x: cursor.x, y: cursor.y });
    cursor = cursor.from ? reachable.get(cursor.from) : null;
  }
  return path;
}

export function attackTiles(state, unit, fromX = unit.x, fromY = unit.y) {
  const tiles = [];
  for (let y = 0; y < BOARD.rows; y += 1) {
    for (let x = 0; x < BOARD.cols; x += 1) {
      const distance = manhattan(fromX, fromY, x, y);
      if (distance >= unit.minRange && distance <= unit.maxRange) tiles.push({ x, y });
    }
  }
  return tiles;
}

export function inRange(unit, fromX, fromY, target) {
  const distance = manhattan(fromX, fromY, target.x, target.y);
  return distance >= unit.minRange && distance <= unit.maxRange;
}

export function splashTiles(x, y) {
  return DIRS.map(([dx, dy]) => ({ x: x + dx, y: y + dy }))
    .filter((t) => t.x >= 0 && t.y >= 0 && t.x < BOARD.cols && t.y < BOARD.rows);
}

export function threatTiles(state, side) {
  const threatened = new Set();
  state.units.filter((u) => u.alive && u.side === side).forEach((unit) => {
    attackTiles(state, unit).forEach((t) => threatened.add(key(t.x, t.y)));
  });
  return threatened;
}
