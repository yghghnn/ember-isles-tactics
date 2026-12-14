// Ember Isles Tactics: board, terrain, unit classes, maps and difficulty.
// Everything balance-related lives here so the rules modules stay small.

export const BOARD = { cols: 12, rows: 9, tile: 58 };
export const BOARD_WIDTH = BOARD.cols * BOARD.tile;
export const BOARD_HEIGHT = BOARD.rows * BOARD.tile;

export const TERRAIN = {
  plain: { name: 'Ember Plain', moveCost: 1, cover: 0, hitBonus: 0, passable: true, blurb: 'Open ground. No bonus.' },
  forest: { name: 'Ashwood', moveCost: 2, cover: 20, hitBonus: 0, passable: true, blurb: 'Cover: attackers suffer -20% hit against a unit here.' },
  hill: { name: 'Cinder Hill', moveCost: 2, cover: 0, hitBonus: 15, passable: true, blurb: 'High ground: +15% hit for a unit attacking from here.' },
  water: { name: 'Tide Pool', moveCost: 99, cover: 0, hitBonus: 0, passable: false, blurb: 'Impassable water.' },
  vent: { name: 'Ember Vent', moveCost: 1, cover: 0, hitBonus: 0, passable: true, hazard: 3, blurb: 'Hazard: a unit ending its activation here takes 3 damage.' },
  fort: { name: 'Waystone', moveCost: 1, cover: 15, hitBonus: 0, passable: true, heal: 4, blurb: 'Cover -15% hit, and heals 4 HP at the start of each round.' },
};

export const TERRAIN_GLYPH = { '.': 'plain', f: 'forest', h: 'hill', w: 'water', v: 'vent', s: 'fort' };

export const CLASSES = {
  warden: {
    name: 'Warden', hp: 30, move: 4, speed: 6, power: 9, armor: 3, hit: 88,
    minRange: 1, maxRange: 1, weapon: 'Emberbrand', color: '#f2a541', dark: '#8a5410',
    blurb: 'Front-line knight. Heavy armor, dependable sword.',
  },
  archer: {
    name: 'Archer', hp: 20, move: 5, speed: 9, power: 8, armor: 1, hit: 86,
    minRange: 2, maxRange: 3, weapon: 'Ashwood Bow', color: '#7fc97f', dark: '#2e6b34',
    blurb: 'Long bow. Strikes from 2-3 tiles, cannot shoot adjacent foes.',
  },
  pyromancer: {
    name: 'Pyromancer', hp: 18, move: 4, speed: 7, power: 10, armor: 0, hit: 82,
    minRange: 1, maxRange: 2, weapon: 'Cinder Staff', color: '#e4572e', dark: '#7c2410', splash: true,
    blurb: 'Fire mage. Hits splash to orthogonal neighbours for half damage.',
  },
  cleric: {
    name: 'Cleric', hp: 21, move: 5, speed: 8, power: 5, armor: 1, hit: 84,
    minRange: 1, maxRange: 2, weapon: 'Dawn Mace', color: '#f7e8a0', dark: '#8a7420', healPower: 10,
    blurb: 'Healer. Restores 10 HP to an ally at range 1-2, or bonks foes.',
  },
  imp: {
    name: 'Cinder Imp', hp: 14, move: 6, speed: 10, power: 6, armor: 0, hit: 84,
    minRange: 1, maxRange: 1, weapon: 'Hot Claws', color: '#c65d3a', dark: '#5e2413',
    blurb: 'Fast and fragile. Darts in, scratches, darts out.',
  },
  brute: {
    name: 'Ash Brute', hp: 34, move: 3, speed: 4, power: 11, armor: 2, hit: 80,
    minRange: 1, maxRange: 1, weapon: 'Slag Maul', color: '#8d6e63', dark: '#3e2a24',
    blurb: 'Slow wall of ash and muscle. Hits like a falling chimney.',
  },
  cultist: {
    name: 'Ember Cultist', hp: 17, move: 4, speed: 7, power: 8, armor: 0, hit: 83,
    minRange: 1, maxRange: 3, weapon: 'Pyre Charm', color: '#b565d8', dark: '#4a2060',
    blurb: 'Ranged zealot. Prefers high ground and soft targets.',
  },
  titan: {
    name: 'Pyre Titan', hp: 58, move: 3, speed: 5, power: 13, armor: 3, hit: 82,
    minRange: 1, maxRange: 1, weapon: 'Magma Fists', color: '#d84315', dark: '#4e1404', boss: true,
    blurb: 'Boss. Every third activation it telegraphs a magma slam.',
  },
};

export const HEROES = [
  { id: 'bram', name: 'Bram', classId: 'warden' },
  { id: 'sable', name: 'Sable', classId: 'archer' },
  { id: 'wren', name: 'Wren', classId: 'pyromancer' },
  { id: 'alba', name: 'Alba', classId: 'cleric' },
];

export const DIFFICULTY = {
  story: { name: 'Story', enemyHp: 0.85, enemyPower: 0.85, heroHealBonus: 5, blurb: 'Gentler foes, stronger healing. Learn the ropes.' },
  standard: { name: 'Standard', enemyHp: 1, enemyPower: 0.95, heroHealBonus: 2, blurb: 'The intended fight. Fair, tense, winnable.' },
  brutal: { name: 'Brutal', enemyHp: 1.2, enemyPower: 1.15, heroHealBonus: 0, blurb: 'Tougher, harder-hitting foes. For tacticians.' },
};

export const MAPS = [
  {
    id: 'shore', name: 'Map 1 · Ember Shore', objective: 'Defeat every enemy on the shore.',
    rows: [
      '............',
      '.ff...hh..f.',
      '.f..ww...h..',
      '....ww..v...',
      '..s.....ff..',
      '....v...f...',
      '.hh...ww....',
      '..f...ww..s.',
      '............',
    ],
    heroes: [[1, 7], [2, 8], [0, 6], [3, 7]],
    enemies: [
      { classId: 'imp', at: [9, 2] }, { classId: 'imp', at: [10, 5] },
      { classId: 'cultist', at: [8, 1] }, { classId: 'brute', at: [10, 3] },
      { classId: 'imp', at: [7, 6] },
    ],
  },
  {
    id: 'pass', name: 'Map 2 · Ashwood Pass', objective: 'Break through the pass. Defeat every enemy.',
    rows: [
      '..f....f....',
      '.fff..hhh.f.',
      '..f..w..h...',
      '....ww..v.f.',
      '.s..ww....s.',
      '..f....ff...',
      '.hh..v..f...',
      '....ww...hh.',
      '..f....f....',
    ],
    heroes: [[1, 4], [0, 3], [0, 5], [1, 6]],
    enemies: [
      { classId: 'brute', at: [7, 4] }, { classId: 'cultist', at: [9, 1] },
      { classId: 'imp', at: [6, 2] }, { classId: 'imp', at: [8, 7] },
      { classId: 'cultist', at: [10, 6] }, { classId: 'brute', at: [10, 3] },
      { classId: 'imp', at: [9, 4] },
    ],
  },
  {
    id: 'throne', name: 'Map 3 · Pyre Throne', objective: 'Destroy the Pyre Titan and its court.',
    rows: [
      '....hhhh....',
      '..f.hhhh.f..',
      '.ff..vv..ff.',
      '....v..v....',
      '.s...ww...s.',
      '..f..ww..f..',
      '.ff......ff.',
      '...v....v...',
      '............',
    ],
    heroes: [[4, 8], [5, 8], [6, 8], [7, 8]],
    enemies: [
      { classId: 'titan', at: [5, 1] }, { classId: 'cultist', at: [3, 1] },
      { classId: 'cultist', at: [8, 1] }, { classId: 'brute', at: [5, 3] },
      { classId: 'imp', at: [2, 4] }, { classId: 'imp', at: [9, 4] },
      { classId: 'brute', at: [6, 3] },
    ],
  },
];

export const CRIT_CHANCE = 10;
export const CRIT_MULTIPLIER = 1.5;
export const TITAN_SLAM_EVERY = 3;
export const TITAN_SLAM_DAMAGE = 9;
