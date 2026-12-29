// Grid-based shelter building, upgrades, repairs, and functional turret/trap/station logic
import { CFG, STRUCTS, STRUCT_MAX_LEVEL } from '../config.js';
import { dist, angTo } from '../utils.js';
import { Progression } from './Progression.js';
import { S } from './Services.js';

export class BuildingSystem {
  constructor(scene, resources, upgrades) {
    this.scene = scene;
    this.res = resources;
    this.upgrades = upgrades;
    this.list = [];
    this.solidGroup = scene.physics.add.staticGroup();
    this.gridMap = new Map(); // "gx,gy" -> struct
    this.activeType = null;
    this.rot = 0; // 0, 90, 180, 270
    this.selected = null;
    this.empUntil = 0;

    // Ghost preview
    this.ghost = scene.add.image(0, 0, 'ghost_ok').setDepth(45).setVisible(false);
    this.ghostIcon = scene.add.image(0, 0, 'st_barricade').setDepth(46).setAlpha(0.75).setVisible(false);
    this.rangeGfx = scene.add.graphics().setDepth(4);

    this._fuelTimer = 0;
    this._repairTimer = 0;
    this._medTimer = 0;
  }

  key(gx, gy) {
    return `${gx},${gy}`;
  }

  snap(wx, wy) {
    const T = CFG.TILE;
    const gx = Math.floor(wx / T);
    const gy = Math.floor(wy / T);
    return { gx, gy, x: gx * T + T / 2, y: gy * T + T / 2 };
  }

  isEmpActive(now) {
    return now < this.empUntil;
  }

  triggerEmp(durationMs) {
    this.empUntil = Math.max(this.empUntil, this.scene.time.now + durationMs);
    S.sound.play('emp');
  }

  defenseMult() {
    return 1 + (this.upgrades.defense || 0) * 0.15;
  }

  canPlace(type, wx, wy) {
    const def = STRUCTS[type];
    if (!def) return { ok: false, reason: 'Invalid structure' };
    const s = this.scene;
    if (s.run.noBuild) return { ok: false, reason: 'Building disabled in this challenge' };
    if (s.cycle.night - 1 < def.reqNight) return { ok: false, reason: `Unlocks after Night ${def.reqNight}` };
    if (type === 'storage' && this.countType('storage') >= def.max) return { ok: false, reason: `Max ${def.max} storage units` };

    const { gx, gy, x, y } = this.snap(wx, wy);
    if (this.gridMap.has(this.key(gx, gy))) return { ok: false, reason: 'Tile occupied' };

    const dCore = dist(x, y, CFG.CORE.x, CFG.CORE.y);
    if (dCore > CFG.BUILD_RADIUS) return { ok: false, reason: 'Too far from shelter' };
    if (Math.abs(x - CFG.CORE.x) < 106 && Math.abs(y - CFG.CORE.y) < 76) return { ok: false, reason: 'Blocked by bunker' };
    if (s.workbench && dist(x, y, s.workbench.x, s.workbench.y) < 38) return { ok: false, reason: 'Blocked by workbench' };

    if (def.solid && s.player && dist(x, y, s.player.x, s.player.y) < 26) {
      return { ok: false, reason: 'Player in the way' };
    }

    for (const obs of s.obstacleRects) {
      if (x + 14 > obs.x && x - 14 < obs.x + obs.w && y + 14 > obs.y && y - 14 < obs.y + obs.h) {
        return { ok: false, reason: 'Blocked by terrain' };
      }
    }

    if (!this.res.canAfford(def.cost)) return { ok: false, reason: 'Not enough resources' };
    return { ok: true, gx, gy, x, y };
  }

  countType(type) {
    let n = 0;
    for (const st of this.list) if (st.type === type && st.hp > 0) n++;
    return n;
  }

  place(type, wx, wy, free = false, preset = null) {
    const def = STRUCTS[type];
    if (!def) return null;
    let gx, gy, x, y;
    if (preset) {
      gx = preset.gx; gy = preset.gy;
      x = gx * CFG.TILE + CFG.TILE / 2;
      y = gy * CFG.TILE + CFG.TILE / 2;
    } else {
      const chk = this.canPlace(type, wx, wy);
      if (!chk.ok) {
        S.sound.play('deny');
        return null;
      }
      if (!free && !this.res.spend(def.cost)) return null;
      ({ gx, gy, x, y } = chk);
    }

    const level = preset?.level || 1;
    const maxHp = Math.round(def.hp * (1 + (level - 1) * 0.45) * this.defenseMult());
    const hp = preset?.hp != null ? Math.min(maxHp, preset.hp) : maxHp;
    const rot = preset?.rot ?? this.rot;

    const sprite = def.solid
      ? this.solidGroup.create(x, y, 'st_' + type)
      : this.scene.add.image(x, y, 'st_' + type);

    sprite.setDepth(def.solid ? 12 : 4);
    sprite.setAngle(rot);
    if (def.solid && sprite.body) {
      sprite.body.setSize(28, 28);
      sprite.refreshBody();
    }

    let head = null;
    let glow = null;
    let cone = null;
    if (type === 'turret') {
      head = this.scene.add.image(x, y, 'st_turret_head').setDepth(14).setOrigin(0.28, 0.5).setAngle(rot);
    } else if (type === 'light') {
      glow = this.scene.add.image(x, y, 'glow').setDepth(32).setScale(2.8).setTint(0xffe8a3).setAlpha(0.16).setBlendMode(Phaser.BlendModes.ADD);
      cone = this.scene.add.image(x, y, 'cone').setDepth(32).setOrigin(0, 0.5).setScale(0.75, 0.9).setAlpha(0.28).setBlendMode(Phaser.BlendModes.ADD);
    } else if (type === 'fence') {
      glow = this.scene.add.image(x, y, 'glow').setDepth(13).setScale(0.45).setTint(0x35e0ff).setAlpha(0.35).setBlendMode(Phaser.BlendModes.ADD);
    }

    const hpBar = this.scene.add.graphics().setDepth(26);

    const st = {
      id: Math.random().toString(36).slice(2, 9),
      type, def, gx, gy, x, y, rot, level, hp, maxHp,
      sprite, head, glow, cone, hpBar,
      cd: 0, shots: 0, tickAt: 0, dmgDealt: 0,
      sweepAngle: (rot * Math.PI) / 180,
    };

    sprite.structRef = st;
    this.list.push(st);
    this.gridMap.set(this.key(gx, gy), st);
    this.syncStorageCount();
    this.drawHpBar(st);

    if (!preset) {
      S.sound.play('build');
      this.scene.spawnSparks(x, y, 6, 0x35e0ff);
      Progression.recordStat('built', 1);
      const bonus = Progression.addDaily('build', 1, (d) => this.scene.notify(`Daily Done: ${d.desc} (+${d.reward} TP)`, 'ach'));
      if (bonus) this.scene.run.techPoints += bonus;
      if (S.meta.stats.built >= 20) Progression.unlock('builder', (a) => this.scene.notify(`Achievement: ${a.name}`, 'ach'));
      if (this.countType('turret') >= 5) Progression.unlock('turrets', (a) => this.scene.notify(`Achievement: ${a.name}`, 'ach'));
    }

    return st;
  }

  syncStorageCount() {
    this.res.storageCount = this.countType('storage');
  }

  getAt(wx, wy) {
    const { gx, gy } = this.snap(wx, wy);
    return this.gridMap.get(this.key(gx, gy)) || null;
  }

  upgradeCost(st) {
    const mult = st.level === 1 ? 0.8 : 1.3;
    const out = {};
    for (const [k, v] of Object.entries(st.def.cost)) {
      out[k] = Math.max(1, Math.ceil(v * mult));
    }
    return out;
  }

  upgrade(st) {
    if (!st || st.level >= STRUCT_MAX_LEVEL) { S.sound.play('deny'); return false; }
    const cost = this.upgradeCost(st);
    if (!this.res.spend(cost)) { S.sound.play('deny'); return false; }
    st.level++;
    const oldMax = st.maxHp;
    st.maxHp = Math.round(st.def.hp * (1 + (st.level - 1) * 0.45) * this.defenseMult());
    st.hp = Math.min(st.maxHp, st.hp + (st.maxHp - oldMax) + 20);
    st.sprite.setTint(st.level === 2 ? 0xd8f4ff : 0xffe49e);
    this.drawHpBar(st);
    S.sound.play('upgrade');
    this.scene.spawnSparks(st.x, st.y, 10, 0xffb347);
    this.scene.floatText(st.x, st.y - 16, `LVL ${st.level}`, '#35e0ff');
    return true;
  }

  repairCost(st) {
    if (!st || st.hp >= st.maxHp) return null;
    const dmgRatio = 1 - st.hp / st.maxHp;
    const out = {};
    for (const [k, v] of Object.entries(st.def.cost)) {
      const amt = Math.ceil(v * dmgRatio * 0.45);
      if (amt > 0) out[k] = amt;
    }
    if (Object.keys(out).length === 0) out.metal = 1;
    return out;
  }

  repair(st) {
    const cost = this.repairCost(st);
    if (!cost) return false;
    if (!this.res.spend(cost)) { S.sound.play('deny'); return false; }
    st.hp = st.maxHp;
    this.drawHpBar(st);
    S.sound.play('build');
    this.scene.floatText(st.x, st.y - 14, 'REPAIRED', '#58e08a');
    return true;
  }

  dismantle(st) {
    if (!st) return false;
    this.res.refund(st.def.cost, 0.5);
    this.remove(st, false);
    S.sound.play('ui');
    return true;
  }

  damage(st, amount) {
    if (!st || st.hp <= 0) return;
    st.hp = Math.max(0, st.hp - amount);
    st.sprite.setTintFill(0xff6070);
    this.scene.time.delayedCall(70, () => {
      if (st.hp > 0 && st.sprite?.active) {
        st.sprite.clearTint();
        if (st.level > 1) st.sprite.setTint(st.level === 2 ? 0xd8f4ff : 0xffe49e);
      }
    });
    this.drawHpBar(st);
    if (st.hp <= 0) {
      this.remove(st, true);
    }
  }

  remove(st, destroyed = false) {
    const idx = this.list.indexOf(st);
    if (idx !== -1) this.list.splice(idx, 1);
    this.gridMap.delete(this.key(st.gx, st.gy));
    if (this.selected === st) this.selected = null;
    if (destroyed) {
      S.sound.play('robot_die', 0.7);
      this.scene.spawnSparks(st.x, st.y, 12, 0xff9a4a);
    }
    st.sprite?.destroy();
    st.head?.destroy();
    st.glow?.destroy();
    st.cone?.destroy();
    st.hpBar?.destroy();
    this.syncStorageCount();
  }

  drawHpBar(st) {
    const g = st.hpBar;
    if (!g) return;
    g.clear();
    if (st.hp >= st.maxHp && st.level === 1) return;
    const w = 28;
    const ratio = st.hp / st.maxHp;
    if (st.hp < st.maxHp) {
      g.fillStyle(0x000000, 0.7);
      g.fillRect(st.x - w / 2, st.y - 21, w, 4);
      g.fillStyle(ratio > 0.5 ? 0x58e08a : ratio > 0.25 ? 0xffb347 : 0xff3b4e, 1);
      g.fillRect(st.x - w / 2, st.y - 21, w * ratio, 4);
    }
    if (st.level > 1) {
      g.fillStyle(0x35e0ff, 1);
      for (let i = 0; i < st.level; i++) g.fillRect(st.x - 6 + i * 5, st.y + 16, 3, 3);
    }
  }

  updatePreview(wx, wy) {
    this.rangeGfx.clear();
    if (!this.activeType) {
      this.ghost.setVisible(false);
      this.ghostIcon.setVisible(false);
      if (this.selected && this.selected.hp > 0) {
        const r = this.selected.def.range || this.selected.def.radius;
        if (r) {
          this.rangeGfx.lineStyle(1.5, 0xffb347, 0.45);
          this.rangeGfx.strokeCircle(this.selected.x, this.selected.y, r);
        }
      }
      return;
    }

    // Build radius boundary ring
    this.rangeGfx.lineStyle(1.5, 0x35e0ff, 0.22);
    this.rangeGfx.strokeCircle(CFG.CORE.x, CFG.CORE.y, CFG.BUILD_RADIUS);

    const { x, y } = this.snap(wx, wy);
    const chk = this.canPlace(this.activeType, wx, wy);
    this.ghost.setPosition(x, y).setTexture(chk.ok ? 'ghost_ok' : 'ghost_bad').setVisible(true);
    this.ghostIcon.setPosition(x, y).setTexture('st_' + this.activeType).setAngle(this.rot).setVisible(true);

    const def = STRUCTS[this.activeType];
    const r = def.range || def.radius;
    if (r) {
      this.rangeGfx.lineStyle(1.5, chk.ok ? 0x58e08a : 0xff3b4e, 0.45);
      this.rangeGfx.strokeCircle(x, y, r);
    }
  }

  update(dt, now) {
    const s = this.scene;
    const emp = this.isEmpActive(now);
    const mult = this.defenseMult();
    const enemies = s.enemyAI ? s.enemyAI.enemies : [];
    const isNight = s.cycle.phase === 'night';

    this._fuelTimer += dt;
    const drainFuel = isNight && !emp && this._fuelTimer >= 12;
    if (drainFuel) this._fuelTimer = 0;

    this._repairTimer += dt;
    const doRepair = this._repairTimer >= 1;
    if (doRepair) this._repairTimer = 0;

    this._medTimer += dt;
    const doMed = this._medTimer >= 1;
    if (doMed) this._medTimer = 0;

    for (let i = this.list.length - 1; i >= 0; i--) {
      const st = this.list[i];
      if (!st || st.hp <= 0) continue;
      const lvlMult = 1 + (st.level - 1) * 0.3;

      if (st.type === 'fence') {
        const powered = !emp && (!isNight || this.res.get('fuel') > 0 || st.level >= 3);
        st.sprite.setTexture(powered ? 'st_fence' : 'st_fence_off');
        if (st.glow) st.glow.setVisible(powered);
        if (drainFuel && isNight && this.res.get('fuel') > 0) this.res.spend({ fuel: 1 });
        if (powered && now >= st.tickAt) {
          let hitAny = false;
          for (const e of enemies) {
            if (!e.alive || e.def.fly) continue;
            if (dist(st.x, st.y, e.x, e.y) <= 28 + e.radius) {
              const dmg = Math.round(st.def.dmg * lvlMult * mult);
              e.takeDamage(dmg, st);
              st.dmgDealt += dmg;
              hitAny = true;
            }
          }
          if (hitAny) {
            st.tickAt = now + st.def.tick;
            S.sound.play('zap', 0.65);
            s.spawnSparks(st.x, st.y, 4, 0x35e0ff);
            for (const e of enemies) {
              if (e.alive && !e.def.fly && dist(st.x, st.y, e.x, e.y) <= 28 + e.radius) {
                s.spawnLightning(st.x, st.y, e.x, e.y);
                break;
              }
            }
          }
        }
      } else if (st.type === 'spikes') {
        if (now >= st.tickAt) {
          let hitAny = false;
          for (const e of enemies) {
            if (!e.alive || e.def.fly) continue;
            if (dist(st.x, st.y, e.x, e.y) <= 20 + e.radius) {
              const dmg = Math.round(st.def.dmg * lvlMult * mult);
              e.takeDamage(dmg, st);
              e.slowUntil = Math.max(e.slowUntil, now + 450);
              st.dmgDealt += dmg;
              hitAny = true;
            }
          }
          if (hitAny) st.tickAt = now + st.def.tick;
        }
      } else if (st.type === 'mine') {
        let triggered = false;
        for (const e of enemies) {
          if (!e.alive || e.def.fly) continue;
          if (dist(st.x, st.y, e.x, e.y) <= 22 + e.radius) {
            triggered = true;
            break;
          }
        }
        if (triggered) {
          const rad = st.def.radius * (1 + (st.level - 1) * 0.12);
          const dmg = Math.round(st.def.dmg * lvlMult * mult);
          for (const e of enemies) {
            if (!e.alive) continue;
            const d = dist(st.x, st.y, e.x, e.y);
            if (d <= rad + e.radius) {
              e.takeDamage(Math.round(dmg * (1 - d / (rad * 1.6))), st);
            }
          }
          s.explode(st.x, st.y, rad);
          this.remove(st, false);
        }
      } else if (st.type === 'turret') {
        if (emp) continue;
        if (now < st.cd) continue;
        const rangeMult = 1 + (this.upgrades.range || 0) * 0.2;
        const range = Math.round((st.def.range + (st.level - 1) * 36) * rangeMult);
        let best = null;
        let bestD = Infinity;
        for (const e of enemies) {
          if (!e.alive) continue;
          if (e.isCloaked && !e.isLit(now)) continue;
          const d = dist(st.x, st.y, e.x, e.y);
          if (d <= range && d < bestD) { bestD = d; best = e; }
        }
        if (best) {
          const ang = angTo(st.x, st.y, best.x, best.y);
          st.head.setRotation(ang);
          const hasBat = this.res.get('batteries') > 0;
          const rate = st.def.rate / lvlMult * (hasBat ? 1 : 2.3);
          st.cd = now + rate;
          st.shots++;
          if (hasBat && st.shots % 16 === 0) this.res.spend({ batteries: 1 });
          const dmg = Math.round(st.def.dmg * lvlMult * mult);
          const mx = st.x + Math.cos(ang) * 18, my = st.y + Math.sin(ang) * 18;
          const bSpeed = Math.round(920 * (1 + (this.upgrades.range || 0) * 0.06));
          const bLife = Math.round((1050 * rangeMult) / (1 + (this.upgrades.range || 0) * 0.06));
          s.enemyAI.spawnPlayerBullet(mx, my, ang, bSpeed, dmg, bLife, 'bullet', 1, 0, st);
          s.spawnMuzzleFlash(mx, my, 0xffd36a, false);
          S.sound.play('turret', 0.45);
        }
      } else if (st.type === 'light') {
        const powered = !emp;
        if (st.glow) st.glow.setVisible(powered && (isNight || s.cycle.warned));
        if (st.cone) {
          st.cone.setVisible(powered && (isNight || s.cycle.warned));
          st.sweepAngle += dt * 0.9;
          st.cone.setRotation(st.sweepAngle);
        }
        if (powered) {
          const r = st.def.radius + (st.level - 1) * 30;
          for (const e of enemies) {
            if (!e.alive) continue;
            if (dist(st.x, st.y, e.x, e.y) <= r) {
              e.litUntil = now + 400;
            }
          }
        }
      } else if (st.type === 'med') {
        if (doMed && s.player && s.player.alive && dist(st.x, st.y, s.player.x, s.player.y) <= st.def.radius) {
          if (s.player.hp < s.player.maxHp) {
            s.player.heal(Math.round(st.def.heal * lvlMult));
          }
        }
      } else if (st.type === 'repair') {
        if (doRepair) {
          const r = st.def.radius + (st.level - 1) * 20;
          const rate = Math.round(st.def.rate * lvlMult);
          for (const other of this.list) {
            if (other !== st && other.hp > 0 && other.hp < other.maxHp && dist(st.x, st.y, other.x, other.y) <= r) {
              other.hp = Math.min(other.maxHp, other.hp + rate);
              this.drawHpBar(other);
            }
          }
        }
      }
    }
  }

  serialize() {
    return this.list.map((st) => ({
      type: st.type,
      gx: st.gx,
      gy: st.gy,
      rot: st.rot,
      level: st.level,
      hp: st.hp,
    }));
  }

  restore(savedList) {
    if (!Array.isArray(savedList)) return;
    for (const item of savedList) {
      if (STRUCTS[item.type]) this.place(item.type, 0, 0, true, item);
    }
  }
}
