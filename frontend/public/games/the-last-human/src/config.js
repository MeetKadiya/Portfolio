// =====================================================================
//  THE LAST HUMAN - central balance & content configuration
//  Everything tunable lives here (day/night length, costs, enemies...)
//  Quick test:  index.html?fast=1   |   ?day=60&night=45
// =====================================================================
const q = new URLSearchParams(typeof location !== 'undefined' ? location.search : '');
const fast = q.has('fast');

export const CFG = {
  DAY_SECONDS: Number(q.get('day')) || (fast ? 40 : 300),     // ~5 minutes
  NIGHT_SECONDS: Number(q.get('night')) || (fast ? 45 : 180), // ~3 minutes
  WARN_SECONDS: fast ? 12 : 30,                               // "NEXUS HAS DETECTED YOUR LOCATION"
  WORLD_W: 2400, WORLD_H: 1800, TILE: 32,
  CORE: { x: 1200, y: 900 },
  CORE_HP: 900,
  BUILD_RADIUS: 420,
  MAX_ENEMIES: 40, MAX_ENEMIES_MOBILE: 26,
  BASE_CAP: 100,
  STORY_NIGHTS: 30,
  DEBUG: q.has('debug'),
  PLAYER: { hp: 100, hunger: 100, stamina: 100, walk: 125, sprint: 205, staminaDrain: 24, staminaRegen: 17, hungerRate: 0.2, foodValue: 38, medValue: 55 },
  START_RES: { wood: 10, metal: 20, batteries: 5, components: 0, food: 0, medkits: 0, fuel: 0 },
};

export const RES = {
  wood: { name: 'Wood', color: '#b07a3c' },
  metal: { name: 'Metal', color: '#9fb3c8' },
  batteries: { name: 'Batteries', color: '#ffd84a' },
  components: { name: 'Electronics', color: '#35e0ff' },
  food: { name: 'Food', color: '#ff9a4a' },
  medkits: { name: 'Medical Kits', color: '#ff4a6a' },
  fuel: { name: 'Fuel', color: '#58e08a' },
};
export const RES_KEYS = Object.keys(RES);

// Loot tables: rolls = [min,max]; table = { res: [weight, [minAmt, maxAmt]] }
export const LOOT = {
  house:    { name: 'Abandoned House', size: [104, 92], rolls: [2, 3], table: { wood: [30, [3, 7]], food: [26, [1, 3]], metal: [14, [2, 5]], batteries: [10, [1, 2]], medkits: [8, [1, 1]], components: [4, [1, 2]], fuel: [8, [1, 2]] } },
  factory:  { name: 'Destroyed Factory', size: [150, 110], rolls: [3, 4], table: { metal: [40, [4, 10]], components: [16, [1, 3]], fuel: [16, [1, 3]], batteries: [14, [1, 3]], wood: [10, [2, 5]], food: [4, [1, 1]] } },
  military: { name: 'Military Storage', size: [140, 100], rolls: [3, 4], table: { metal: [28, [5, 11]], batteries: [20, [2, 4]], components: [20, [2, 4]], medkits: [12, [1, 2]], fuel: [14, [1, 3]], food: [6, [1, 2]] } },
  market:   { name: 'Supermarket', size: [130, 96], rolls: [3, 4], table: { food: [58, [2, 5]], wood: [12, [2, 4]], batteries: [14, [1, 2]], medkits: [6, [1, 1]], metal: [10, [1, 3]] } },
  hospital: { name: 'Hospital', size: [140, 110], rolls: [2, 4], table: { medkits: [44, [1, 3]], components: [18, [1, 3]], batteries: [14, [1, 3]], food: [14, [1, 2]], metal: [10, [1, 3]] } },
  wreck:    { name: 'Robot Wreckage', size: [96, 56], rolls: [2, 3], table: { metal: [40, [3, 8]], components: [24, [1, 3]], batteries: [22, [1, 3]], fuel: [14, [1, 2]] } },
};
export const LOOT_COUNTS = { house: 6, factory: 3, military: 2, market: 3, hospital: 2, wreck: 6 };

// Weapons. reqNight = nights completed needed before it can be crafted.
export const WEAPONS = {
  pipe:    { name: 'Metal Pipe', type: 'melee', dmg: 15, cd: 420, range: 58, arc: 1.9, knock: 150, reqNight: 0, cost: {}, desc: 'Reliable steel pipe. Free.' },
  knife:   { name: 'Combat Knife', type: 'melee', dmg: 9, cd: 220, range: 44, arc: 1.5, knock: 60, reqNight: 0, cost: { metal: 10 }, desc: 'Very fast stabs.' },
  pistol:  { name: 'Pistol', type: 'ranged', dmg: 15, cd: 300, mag: 12, reload: 1100, pellets: 1, spread: 0.025, speed: 940, life: 1150, reqNight: 1, cost: { metal: 25, components: 2 }, desc: 'Accurate long-range sidearm. 12 rounds.' },
  shotgun: { name: 'Shotgun', type: 'ranged', dmg: 9, cd: 850, mag: 6, reload: 1800, pellets: 6, spread: 0.2, speed: 860, life: 680, knock: 120, reqNight: 3, cost: { metal: 40, wood: 10, components: 4 }, desc: '6 pellets. Extended buckshot reach.' },
  rifle:   { name: 'Assault Rifle', type: 'ranged', dmg: 12, cd: 105, mag: 30, reload: 2100, pellets: 1, spread: 0.045, speed: 1100, life: 1200, reqNight: 5, cost: { metal: 70, components: 8, batteries: 4 }, desc: 'Long-range full-auto rifle. 30 rounds.' },
  energy:  { name: 'Energy Weapon', type: 'ranged', dmg: 42, cd: 460, mag: 8, reload: 1700, pellets: 1, spread: 0.008, speed: 1280, life: 1250, pierce: 3, tex: 'plasma', batteryPerMag: 1, reqNight: 8, cost: { metal: 60, components: 14, batteries: 12, fuel: 4 }, desc: 'Extreme-range piercing plasma. 1 battery/mag.' },
};
export const WEAPON_ORDER = ['pipe', 'knife', 'pistol', 'shotgun', 'rifle', 'energy'];

// Permanent upgrades bought with Tech Points (earned each sunrise)
export const UPGRADES = {
  damage:    { name: 'Weapon Damage', max: 5, desc: '+12% weapon damage per level', cost: (l) => 2 + l * 2 },
  range:     { name: 'Extended Range', max: 5, desc: '+20% gunshot & turret range per level', cost: (l) => 2 + l * 1 },
  reload:    { name: 'Faster Reload', max: 5, desc: '-12% reload & attack cooldown per level', cost: (l) => 2 + l * 2 },
  inventory: { name: 'Larger Inventory', max: 5, desc: '+40 capacity for every resource', cost: (l) => 2 + l * 1 },
  stamina:   { name: 'Improved Stamina', max: 5, desc: '+15 max stamina and faster regen', cost: (l) => 2 + l * 1 },
  armor:     { name: 'Better Armor', max: 5, desc: '-8% damage taken per level', cost: (l) => 3 + l * 2 },
  gather:    { name: 'Resource Collection', max: 5, desc: '+12% loot from everything', cost: (l) => 2 + l * 1 },
  defense:   { name: 'Shelter Defenses', max: 5, desc: '+15% structure health and damage', cost: (l) => 3 + l * 2 },
};

// Buildable structures (grid = 32px)
export const STRUCTS = {
  barricade: { name: 'Wooden Barricade', cost: { wood: 5 }, hp: 90, solid: true, reqNight: 0, desc: 'Cheap wall. Slows robots.' },
  wall:      { name: 'Metal Wall', cost: { metal: 8 }, hp: 260, solid: true, reqNight: 0, desc: 'Sturdy steel barrier.' },
  fence:     { name: 'Electric Fence', cost: { metal: 5, batteries: 2, components: 1 }, hp: 110, solid: true, power: true, dmg: 11, tick: 450, reqNight: 1, desc: 'Shocks robots in contact. Uses fuel.' },
  turret:    { name: 'Auto Turret', cost: { metal: 22, batteries: 4, components: 3 }, hp: 140, solid: true, range: 340, dmg: 9, rate: 430, reqNight: 1, desc: 'Long-range auto-targeting turret. Uses batteries.' },
  spikes:    { name: 'Spike Trap', cost: { wood: 4, metal: 3 }, hp: 60, solid: false, dmg: 13, tick: 450, reqNight: 0, desc: 'Damages and slows walkers.' },
  mine:      { name: 'Landmine', cost: { metal: 6, components: 2 }, hp: 20, solid: false, dmg: 95, radius: 85, reqNight: 2, desc: 'Explodes once on contact.' },
  light:     { name: 'Searchlight Tower', cost: { metal: 10, batteries: 3, wood: 4 }, hp: 120, solid: true, power: true, radius: 270, reqNight: 2, desc: 'Reveals stealth bots. +25% dmg to lit enemies.' },
  med:       { name: 'Medical Station', cost: { metal: 14, components: 3 }, hp: 100, solid: true, radius: 80, heal: 4, reqNight: 3, desc: 'Heals you nearby.' },
  storage:   { name: 'Resource Storage', cost: { wood: 12, metal: 6 }, hp: 120, solid: true, cap: 40, max: 4, reqNight: 0, desc: '+40 capacity for all resources (max 4).' },
  repair:    { name: 'Repair Station', cost: { metal: 12, components: 3, batteries: 2 }, hp: 100, solid: true, radius: 140, rate: 5, reqNight: 2, desc: 'Repairs nearby structures.' },
};
export const STRUCT_ORDER = ['barricade', 'wall', 'fence', 'turret', 'spikes', 'mine', 'light', 'med', 'storage', 'repair'];
export const STRUCT_MAX_LEVEL = 3;

// Robots
export const ENEMIES = {
  scout:    { name: 'Scout Bot', hp: 24, speed: 150, dmg: 4, range: 24, atkCd: 800, cost: 2, detect: 260, r: 9, tex: 'scout', drop: 0.35 },
  hunter:   { name: 'Hunter Bot', hp: 75, speed: 96, dmg: 11, range: 30, atkCd: 900, cost: 4, detect: 320, r: 11, tex: 'hunter', drop: 0.5 },
  tank:     { name: 'Tank Bot', hp: 320, speed: 52, dmg: 30, range: 46, atkCd: 1400, cost: 10, detect: 220, r: 20, tex: 'tank', drop: 0.9, structMult: 2.5 },
  drone:    { name: 'Drone', hp: 40, speed: 108, dmg: 7, range: 220, atkCd: 1300, cost: 5, detect: 380, r: 11, tex: 'drone', fly: true, drop: 0.4 },
  assassin: { name: 'Assassin Bot', hp: 55, speed: 168, dmg: 24, range: 28, atkCd: 1000, cost: 7, detect: 340, r: 10, tex: 'assassin', stealth: true, drop: 0.6 },
};
export const BOSS_NIGHTS_EVERY = 5;

export const MODS = {
  none: { label: '' },
  swarm: { label: 'SWARM', w: { scout: 3.5 } },
  heavy: { label: 'HEAVY ARMOR', w: { tank: 3.5 } },
  stealth: { label: 'GHOST PROTOCOL', w: { assassin: 4 } },
  air: { label: 'AIR RAID', w: { drone: 4 } },
  blackout: { label: 'EMP BLACKOUT', blackout: 90 },
  fog: { label: 'DENSE FOG', fog: true },
  overclock: { label: 'OVERCLOCKED', speed: 1.18, count: 1.25 },
  boss: { label: 'GUARDIAN' },
};

// 30 handcrafted story nights
const S = (title, mod, lore) => ({ title, mod, lore });
export const STORY = [
  S('First Night', 'none', 'The hatch seals behind you. Above, NEXUS scans the ruins for heat. Scouts will come at dusk. Learn how the machines move.'),
  S('Eyes Open', 'none', 'Their sensors reach farther now. NEXUS learned from the first night - and it does not forget.'),
  S('Breach', 'none', 'They have learned that barricades are only wood and metal. Expect them to tear through anything in their path.'),
  S('The Pack', 'swarm', 'The machines no longer trickle in. They gather, wait, and strike together.'),
  S('Guardian Mk.I', 'boss', 'A NEXUS Guardian descends on the city. A sentinel built to end the last survivor.'),
  S('Ghost Protocol', 'stealth', 'Cloaked hunters. If you cannot see them, light them up.'),
  S('Iron Tide', 'heavy', 'Armored tanks lead the push. Walls will not hold forever.'),
  S('Learned Behavior', 'none', 'NEXUS studies your defenses and attacks whatever hurts it most. Diversify.'),
  S('Static', 'blackout', 'Electromagnetic storms knock out your power grid at dusk. Turrets and fences may fail.'),
  S('Guardian Prime', 'boss', 'The first great Guardian. Behind its armor, a signal repeats: "CRADLE... CRADLE..."'),
  S('Echoes', 'none', 'Radio logs in the wreckage name a place: PROJECT CRADLE - where humanity built NEXUS.'),
  S('Swarm Logic', 'swarm', 'NEXUS now splits its scouts into scouting cells. They share every step you take.'),
  S('Black Sky', 'air', 'Drones darken the sky. Walls mean nothing to them.'),
  S('Cold Iron', 'heavy', 'Tanks march in formation, with hunters sheltering behind their plating.'),
  S('Guardian Mk.III', 'boss', 'A refined Guardian, armed with shockwave plating. The ground itself will shake.'),
  S('Fog of War', 'fog', 'A toxic fog rolls through the streets. You will hear them before you see them.'),
  S('Quiet Killers', 'stealth', 'Assassins in numbers. They want you alone, and they want you quiet.'),
  S('Overclock', 'overclock', 'NEXUS pushes its machines past safe limits. They are faster. There are more.'),
  S('Blackout', 'blackout', 'The grid dies again. This time NEXUS is counting on it.'),
  S('The Twin Guardians', 'boss', 'Two signals, one will. The Guardians fight as one organism.'),
  S('Cradle Signal', 'none', 'You trace the transmission: a hidden vault beneath the old capital. Someone built an off switch.'),
  S('Swarm Tide', 'swarm', 'Thousands of tiny feet. The streets move with them.'),
  S('Black Sky II', 'air', 'Drone squadrons with EMP payloads. Protect your turrets.'),
  S('Iron Fist', 'heavy', 'NEXUS commits its heaviest chassis. Break them before they break you.'),
  S('Guardian Mk.V', 'boss', 'A Guardian wrapped in captured armor plating. It remembers every trick you have used.'),
  S('Whiteout', 'fog', 'Fog thickens until the lamp glow is all you have.'),
  S('Shadow Legion', 'stealth', 'Everything out there is wearing a cloak. Light is your only ally.'),
  S('Overload', 'overclock', 'NEXUS is burning its own reserves to reach you. Survive the surge.'),
  S('The Last Dusk', 'blackout', 'Power fails. The Prime awakens. Hold the line one final night.'),
  S('NEXUS PRIME', 'boss', 'The core of NEXUS manifests at your doorstep. Destroy it - and humanity gets a tomorrow.'),
];

export const CHALLENGES = [
  { id: 'scrap', name: 'Scrap Survivor', desc: 'Survive 3 nights with almost nothing. Scavenge everything.', nights: 3, base: 2, start: { wood: 4, metal: 6, batteries: 0 }, mods: ['none'] },
  { id: 'drones', name: 'Drone Swarm', desc: 'Only drones attack. Build turrets - walls are useless.', nights: 3, base: 4, start: { wood: 10, metal: 40, batteries: 14, components: 8 }, only: ['drone'], mods: ['air'] },
  { id: 'shadow', name: 'Shadow Hunt', desc: 'Assassins and scouts in the dark. Bring light.', nights: 3, base: 5, start: { wood: 10, metal: 40, batteries: 10, components: 6, fuel: 8 }, only: ['assassin', 'scout'], mods: ['stealth'] },
  { id: 'iron', name: 'Iron Wall', desc: 'Tanks and hunters only. Hold the line.', nights: 3, base: 6, start: { wood: 40, metal: 90, batteries: 8, components: 6 }, only: ['tank', 'hunter'], mods: ['heavy'] },
  { id: 'bare', name: 'Bare Hands', desc: 'No building allowed. Weapons only.', nights: 3, base: 4, start: { wood: 0, metal: 30, batteries: 6, components: 6, food: 4, medkits: 2 }, noBuild: true, weapons: ['pipe', 'knife', 'pistol', 'shotgun'], mods: ['none'] },
];

export const ACHIEVEMENTS = [
  { id: 'first_blood', name: 'First Blood', desc: 'Destroy your first robot.' },
  { id: 'survivor', name: 'Dawn Breaks', desc: 'Survive your first night.' },
  { id: 'night5', name: 'Veteran', desc: 'Survive 5 nights.' },
  { id: 'night10', name: 'Hardened', desc: 'Survive 10 nights.' },
  { id: 'slayer', name: 'Machine Slayer', desc: 'Destroy 250 robots (all runs).' },
  { id: 'builder', name: 'Master Builder', desc: 'Place 20 structures.' },
  { id: 'turrets', name: 'Kill Zone', desc: 'Have 5 turrets active at once.' },
  { id: 'arsenal', name: 'Arsenal', desc: 'Craft every weapon in a run.' },
  { id: 'scavenger', name: 'Scavenger', desc: 'Collect 500 resources in one run.' },
  { id: 'boss', name: 'Giant Killer', desc: 'Destroy a NEXUS Guardian.' },
  { id: 'untouched', name: 'Untouchable', desc: 'Survive a night without taking damage.' },
  { id: 'endless10', name: 'Nightmare Walker', desc: 'Reach night 10 in Endless Nightmare.' },
  { id: 'victory', name: 'Humanity Endures', desc: 'Destroy NEXUS Prime.' },
];

export const DAILY_POOL = [
  { id: 'kills', desc: 'Destroy {n} robots', goals: [40, 60, 90], reward: 4 },
  { id: 'collect', desc: 'Collect {n} resources', goals: [120, 200, 300], reward: 3 },
  { id: 'build', desc: 'Place {n} structures', goals: [8, 12, 18], reward: 3 },
  { id: 'nights', desc: 'Survive {n} nights', goals: [2, 3, 4], reward: 5 },
  { id: 'craft', desc: 'Craft {n} weapons', goals: [1, 2, 3], reward: 3 },
  { id: 'search', desc: 'Search {n} locations', goals: [8, 12, 18], reward: 3 },
];

export const MODE_INFO = {
  story: { name: 'Story Mode', desc: 'Survive 30 nights and uncover the secret of NEXUS.' },
  endless: { name: 'Endless Nightmare', desc: 'Survive for as long as you can. One life.' },
  challenge: { name: 'Challenge Mode', desc: 'Special missions with unusual rules.' },
};
