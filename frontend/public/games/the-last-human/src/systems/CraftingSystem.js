// Weapon crafting and permanent player/shelter upgrades
import { UPGRADES, WEAPONS } from '../config.js';
import { Progression } from './Progression.js';
import { S } from './Services.js';

export class CraftingSystem {
  constructor(runState, resources, inventory) {
    this.run = runState;
    this.res = resources;
    this.inv = inventory;
  }

  canCraftWeapon(id, night) {
    const w = WEAPONS[id];
    if (!w) return { ok: false, reason: 'Unknown' };
    if (!this.inv.isAllowed(id)) return { ok: false, reason: 'Restricted' };
    if (this.inv.has(id)) return { ok: false, reason: 'Owned' };
    if (night - 1 < w.reqNight) return { ok: false, reason: `Survive Night ${w.reqNight}` };
    if (!this.res.canAfford(w.cost)) return { ok: false, reason: 'Need resources' };
    return { ok: true };
  }

  craftWeapon(id, night, onNotify = null) {
    const chk = this.canCraftWeapon(id, night);
    if (!chk.ok) {
      S.sound.play('deny');
      return false;
    }
    const w = WEAPONS[id];
    if (!this.res.spend(w.cost)) return false;
    this.inv.unlock(id);
    this.inv.equip(id);
    S.sound.play('craft');
    Progression.recordStat('crafted', 1);
    const bonus = Progression.addDaily('craft', 1, (d) => onNotify && onNotify(`Daily Done: ${d.desc} (+${d.reward} TP)`, 'ach'));
    if (bonus) this.run.techPoints += bonus;
    if (this.inv.hasAllWeapons()) {
      Progression.unlock('arsenal', (a) => onNotify && onNotify(`Achievement: ${a.name}`, 'ach'));
    }
    S.saveMeta();
    return true;
  }

  canBuyUpgrade(id) {
    const u = UPGRADES[id];
    if (!u) return false;
    const lvl = this.run.upgrades[id] || 0;
    if (lvl >= u.max) return false;
    return this.run.techPoints >= u.cost(lvl);
  }

  buyUpgrade(id) {
    const u = UPGRADES[id];
    if (!u) return false;
    const lvl = this.run.upgrades[id] || 0;
    if (lvl >= u.max) { S.sound.play('deny'); return false; }
    const cost = u.cost(lvl);
    if (this.run.techPoints < cost) { S.sound.play('deny'); return false; }
    this.run.techPoints -= cost;
    this.run.upgrades[id] = lvl + 1;
    S.sound.play('upgrade');
    return true;
  }
}
