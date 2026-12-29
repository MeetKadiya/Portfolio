// Resource inventory, storage caps, loot rolling, and spending
import { CFG, LOOT, RES_KEYS } from '../config.js';
import { clamp, randInt, weightedPick } from '../utils.js';

export class ResourceManager {
  constructor(runData = null, upgrades = {}) {
    this.res = {};
    for (const k of RES_KEYS) {
      this.res[k] = runData?.res?.[k] ?? (CFG.START_RES[k] || 0);
    }
    this.totalCollected = runData?.totalCollected || 0;
    this.storageCount = 0;
    this.upgrades = upgrades;
    this.onChange = null;
  }

  getCap() {
    const invLvl = this.upgrades.inventory || 0;
    return CFG.BASE_CAP + invLvl * 40 + this.storageCount * 40;
  }

  get(k) {
    return this.res[k] || 0;
  }

  add(k, amount) {
    if (!RES_KEYS.includes(k) || amount <= 0) return 0;
    const cap = this.getCap();
    const cur = this.res[k] || 0;
    const added = Math.min(amount, Math.max(0, cap - cur));
    if (added > 0) {
      this.res[k] = cur + added;
      this.totalCollected += added;
      if (this.onChange) this.onChange(k, added);
    }
    return added;
  }

  canAfford(cost) {
    if (!cost) return true;
    for (const [k, v] of Object.entries(cost)) {
      if ((this.res[k] || 0) < v) return false;
    }
    return true;
  }

  spend(cost) {
    if (!this.canAfford(cost)) return false;
    if (!cost) return true;
    for (const [k, v] of Object.entries(cost)) {
      this.res[k] = Math.max(0, (this.res[k] || 0) - v);
      if (this.onChange) this.onChange(k, -v);
    }
    return true;
  }

  refund(cost, ratio = 0.5) {
    if (!cost) return {};
    const out = {};
    for (const [k, v] of Object.entries(cost)) {
      const amt = Math.floor(v * ratio);
      if (amt > 0) out[k] = this.add(k, amt);
    }
    return out;
  }

  rollLoot(type) {
    const def = LOOT[type];
    if (!def) return {};
    const rolls = randInt(def.rolls[0], def.rolls[1]);
    const entries = Object.entries(def.table).map(([k, v]) => [k, v[0]]);
    const gatherBonus = 1 + (this.upgrades.gather || 0) * 0.12;
    const gained = {};
    for (let i = 0; i < rolls; i++) {
      const k = weightedPick(Math.random, entries);
      const [minA, maxA] = def.table[k][1];
      const raw = Math.round(randInt(minA, maxA) * gatherBonus);
      const added = this.add(k, Math.max(1, raw));
      gained[k] = (gained[k] || 0) + (added || raw);
    }
    return gained;
  }

  serialize() {
    return { ...this.res };
  }
}
