// Weapon inventory, equipping, magazines, reload state, and consumables
import { CFG, WEAPONS, WEAPON_ORDER } from '../config.js';
import { S } from './Services.js';

export class Inventory {
  constructor(runData, resources, upgrades) {
    this.res = resources;
    this.upgrades = upgrades;
    this.unlocked = new Set(runData?.weapons || ['pipe']);
    this.allowed = runData?.allowedWeapons ? new Set(runData.allowedWeapons) : null;
    this.equipped = runData?.equipped && this.unlocked.has(runData.equipped) ? runData.equipped : 'pipe';
    this.mags = {};
    for (const k of WEAPON_ORDER) {
      const w = WEAPONS[k];
      if (w.mag) this.mags[k] = runData?.mags?.[k] ?? w.mag;
    }
    this.reloading = false;
    this.reloadEnd = 0;
    this.reloadDur = 0;
    this.onSwitch = null;
  }

  has(id) {
    return this.unlocked.has(id);
  }

  isAllowed(id) {
    return !this.allowed || this.allowed.has(id);
  }

  unlock(id) {
    if (!WEAPONS[id]) return false;
    this.unlocked.add(id);
    const w = WEAPONS[id];
    if (w.mag && this.mags[id] == null) this.mags[id] = w.mag;
    return true;
  }

  equip(id) {
    if (!this.unlocked.has(id) || this.equipped === id) return false;
    this.reloading = false;
    this.equipped = id;
    S.sound.play('ui', 0.8);
    if (this.onSwitch) this.onSwitch(id);
    return true;
  }

  cycle(dir = 1) {
    const owned = WEAPON_ORDER.filter((k) => this.unlocked.has(k));
    if (owned.length <= 1) return false;
    const idx = owned.indexOf(this.equipped);
    const next = owned[(idx + dir + owned.length) % owned.length];
    return this.equip(next);
  }

  equipSlot(index) {
    const id = WEAPON_ORDER[index];
    if (id && this.unlocked.has(id)) return this.equip(id);
    return false;
  }

  current() {
    return WEAPONS[this.equipped];
  }

  ammo() {
    const w = this.current();
    return w.mag ? (this.mags[this.equipped] ?? 0) : Infinity;
  }

  consumeAmmo() {
    const w = this.current();
    if (!w.mag) return true;
    const cur = this.mags[this.equipped] || 0;
    if (cur <= 0) return false;
    this.mags[this.equipped] = cur - 1;
    if (this.mags[this.equipped] === 0) {
      this.startReload(performance.now());
    }
    return true;
  }

  startReload(now) {
    const w = this.current();
    if (!w.mag || this.reloading) return false;
    if ((this.mags[this.equipped] || 0) >= w.mag) return false;
    if (w.batteryPerMag && this.res.get('batteries') < w.batteryPerMag) {
      S.sound.play('deny');
      return false;
    }
    if (w.batteryPerMag) this.res.spend({ batteries: w.batteryPerMag });
    const mult = Math.max(0.4, 1 - (this.upgrades.reload || 0) * 0.12);
    this.reloading = true;
    this.reloadDur = Math.round(w.reload * mult);
    this.reloadEnd = now + this.reloadDur;
    S.sound.play('reload');
    return true;
  }

  update(now) {
    if (this.reloading && now >= this.reloadEnd) {
      this.reloading = false;
      const w = this.current();
      if (w.mag) this.mags[this.equipped] = w.mag;
    }
  }

  reloadProgress(now) {
    if (!this.reloading || !this.reloadDur) return 0;
    return Math.min(1, 1 - (this.reloadEnd - now) / this.reloadDur);
  }

  useFood(player) {
    if (this.res.get('food') <= 0 || player.hunger >= 99.5) return false;
    this.res.spend({ food: 1 });
    player.hunger = Math.min(player.maxHunger, player.hunger + CFG.PLAYER.foodValue);
    player.hp = Math.min(player.maxHp, player.hp + 8);
    S.sound.play('eat');
    return true;
  }

  useMedkit(player) {
    if (this.res.get('medkits') <= 0 || player.hp >= player.maxHp) return false;
    this.res.spend({ medkits: 1 });
    player.hp = Math.min(player.maxHp, player.hp + CFG.PLAYER.medValue);
    S.sound.play('heal');
    return true;
  }

  hasAllWeapons() {
    return WEAPON_ORDER.every((k) => this.unlocked.has(k));
  }

  serialize() {
    return {
      weapons: [...this.unlocked],
      equipped: this.equipped,
      mags: { ...this.mags },
    };
  }
}
