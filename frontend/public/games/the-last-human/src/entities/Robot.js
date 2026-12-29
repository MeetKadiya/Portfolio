// Robotic enemies: Scout, Hunter, Tank, Drone, Assassin with evolving AI behaviors
import { CFG, ENEMIES } from '../config.js';
import { angTo, clamp, dist } from '../utils.js';
import { Progression } from '../systems/Progression.js';
import { S } from '../systems/Services.js';

let _botUid = 1000;

export class Robot {
  constructor(scene, type, x, y, aiProfile) {
    this.uid = _botUid++;
    this.scene = scene;
    this.type = type;
    this.def = ENEMIES[type];
    this.isBoss = false;
    this.ai = aiProfile;

    this.maxHp = Math.round(this.def.hp * aiProfile.hpMult);
    this.hp = this.maxHp;
    this.radius = this.def.r;
    this.alive = true;

    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.knockX = 0;
    this.knockY = 0;

    this.atkCd = 0;
    this.litUntil = 0;
    this.slowUntil = 0;
    this.alertUntil = 0;
    this.alertTarget = null;
    this.isCloaked = !!this.def.stealth;
    this.flankSign = Math.random() < 0.5 ? 1 : -1;
    this.alertBroadcastCd = 0;

    this.sprite = scene.add.sprite(x, y, this.def.tex, 0).setDepth(this.def.fly ? 24 : 16);
    this.sprite.play(this.def.tex + '_walk');
    const shScale = clamp(this.radius / 17, 0.48, 1.35);
    this.shadow = scene.add.image(x + 2, y + (this.def.fly ? 18 : 7), 'shadow')
      .setDepth(this.def.fly ? 14 : 15)
      .setScale(shScale, shScale * 0.85)
      .setAlpha(this.def.fly ? 0.38 : 0.55);
    this.eyeGlow = scene.add.image(x, y, 'glow')
      .setDepth(32)
      .setScale(this.type === 'tank' ? 0.95 : 0.55)
      .setTint(this.type === 'assassin' ? 0x9b72ff : 0xff2a3d)
      .setAlpha(0.26)
      .setBlendMode(Phaser.BlendModes.ADD);
    this.hpBar = scene.add.graphics().setDepth(26);
    this._smokeTimer = 0;
    this._scanTimer = Math.random() * 2;
    this._searchAngle = Math.random() * Math.PI * 2;
  }

  isLit(now) {
    return now < this.litUntil;
  }

  alertTo(tx, ty, until) {
    this.alertTarget = { x: tx, y: ty };
    this.alertUntil = until;
  }

  chooseTarget(now) {
    const s = this.scene;
    const p = s.player;
    const detectRange = this.def.detect * this.ai.detectMult;
    const dPlayer = p && p.alive ? dist(this.x, this.y, p.x, p.y) : Infinity;

    // Night 8+ / Tier 2+: learned target priority — Hunters & Tanks target high-threat structures if nearby
    if (this.ai.learnedTarget && (this.type === 'hunter' || this.type === 'tank')) {
      let bestSt = null, bestD = 340;
      for (const st of s.buildings.list) {
        if (st.hp > 0 && st.type === this.ai.learnedTarget) {
          const d = dist(this.x, this.y, st.x, st.y);
          if (d < bestD) { bestD = d; bestSt = st; }
        }
      }
      if (bestSt && dPlayer > 110) return { kind: 'struct', ref: bestSt, x: bestSt.x, y: bestSt.y };
    }

    // Tier 3+ EMP Disruption: Drones look for active turrets/fences to suppress when player isn't close
    if (this.ai.empDisrupt && this.type === 'drone' && dPlayer > 220) {
      let powSt = null, powD = 360;
      for (const st of s.buildings.list) {
        if (st.hp > 0 && (st.type === 'turret' || st.type === 'fence' || st.type === 'light')) {
          const d = dist(this.x, this.y, st.x, st.y);
          if (d < powD) { powD = d; powSt = st; }
        }
      }
      if (powSt) return { kind: 'struct', ref: powSt, x: powSt.x, y: powSt.y };
    }

    // Tank bots (or anti-barricade breachers) target nearby defensive walls/barricades
    if (this.type === 'tank' || (this.ai.antiBarricade && this.type === 'hunter' && dPlayer > 150)) {
      let nearSt = null, nearD = this.ai.antiBarricade ? 240 : 180;
      for (const st of s.buildings.list) {
        if (st.hp > 0 && st.def.solid) {
          const d = dist(this.x, this.y, st.x, st.y);
          if (d < nearD) { nearD = d; nearSt = st; }
        }
      }
      if (nearSt && dPlayer > 95) return { kind: 'struct', ref: nearSt, x: nearSt.x, y: nearSt.y };
    }

    if (p && p.alive && (dPlayer <= detectRange || now < this.alertUntil || this.type === 'hunter' || this.type === 'assassin')) {
      return { kind: 'player', ref: p, x: p.x, y: p.y };
    }

    // Alerted to last known player position
    if (now < this.alertUntil && this.alertTarget) {
      return { kind: 'search', ref: null, x: this.alertTarget.x, y: this.alertTarget.y };
    }

    // Search & Sweep behavior when player hides in one location
    if ((this.ai.searchSweep || this.type === 'scout') && s.enemyAI.lastHideout) {
      const h = s.enemyAI.lastHideout;
      const sx = clamp(h.x + Math.cos(this._searchAngle) * 110, 60, CFG.WORLD_W - 60);
      const sy = clamp(h.y + Math.sin(this._searchAngle) * 110, 60, CFG.WORLD_H - 60);
      return { kind: 'search', ref: null, x: sx, y: sy };
    }

    return { kind: 'core', ref: null, x: CFG.CORE.x, y: CFG.CORE.y };
  }

  update(dt, now) {
    if (!this.alive) return;
    const s = this.scene;

    // Assassin stealth visibility
    if (this.def.stealth) {
      const dP = s.player ? dist(this.x, this.y, s.player.x, s.player.y) : 999;
      const revealed = this.isLit(now) || dP < 75 || now < this.atkCd - 200;
      this.isCloaked = !revealed;
      this.sprite.setAlpha(revealed ? 0.95 : 0.16);
      this.shadow.setAlpha(revealed ? 0.5 : 0.08);
      this.eyeGlow.setAlpha(revealed ? 0.34 : 0.04);
    }

    // Smoke puffs when heavily damaged
    if (this.hp < this.maxHp * 0.4 && !S.settings.lowfx) {
      this._smokeTimer -= dt;
      if (this._smokeTimer <= 0) {
        this._smokeTimer = 0.25;
        s.spawnSmoke(this.x, this.y - 4, 0.5);
      }
    }

    const target = this.chooseTarget(now);

    // Search sweep & Scout Bot alert relay
    if (target.kind === 'search') {
      this._searchAngle += dt * 0.85;
      if (this.type === 'scout' || this.ai.searchSweep) {
        this._scanTimer -= dt;
        if (this._scanTimer <= 0) {
          this._scanTimer = 3.4;
          s.spawnScannerPulse(this.x, this.y, 150);
          if (s.player && s.player.alive && dist(this.x, this.y, s.player.x, s.player.y) <= this.def.detect * this.ai.detectMult * 1.25) {
            s.enemyAI.alertNearby(this.x, this.y, this.ai.alertRadius, s.player.x, s.player.y);
          }
        }
      }
    } else if ((this.type === 'scout' || this.ai.searchSweep) && target.kind === 'player' && now >= this.alertBroadcastCd) {
      this.alertBroadcastCd = now + 2200;
      s.enemyAI.alertNearby(this.x, this.y, this.ai.alertRadius, target.x, target.y);
    }

    const dTarget = dist(this.x, this.y, target.x, target.y);
    let ang = angTo(this.x, this.y, target.x, target.y);

    // Hunter / Assassin flanking (widened on Tier 2+ Pincer Flanking)
    if ((this.type === 'hunter' || this.type === 'assassin') && dTarget > 70 && dTarget < 280) {
      const flankAmt = this.ai.pincerFlank ? (this.type === 'assassin' ? 0.72 : 0.52) : (this.type === 'assassin' ? 0.55 : 0.35);
      ang += this.flankSign * flankAmt;
    }

    const slowed = now < this.slowUntil ? 0.45 : 1;
    const speed = this.def.speed * this.ai.speedMult * slowed;

    // Drone keeps ranged distance
    let moveFactor = 1;
    if (this.type === 'drone' && dTarget < this.def.range * 0.78) moveFactor = 0.25;

    this.vx = Math.cos(ang) * speed * moveFactor + this.knockX;
    this.vy = Math.sin(ang) * speed * moveFactor + this.knockY;
    this.knockX *= Math.pow(0.05, dt);
    this.knockY *= Math.pow(0.05, dt);

    const nx = clamp(this.x + this.vx * dt, this.radius, CFG.WORLD_W - this.radius);
    const ny = clamp(this.y + this.vy * dt, this.radius, CFG.WORLD_H - this.radius);

    // Flying drones ignore ground obstacles & barricades
    let blockedByStruct = null;
    if (!this.def.fly) {
      // Check solid structures
      const st = s.buildings.getAt(nx, ny);
      if (st && st.def.solid && st.hp > 0) {
        blockedByStruct = st;
      } else if (s.pointInObstacle(nx, ny)) {
        // Slide around static building obstacles
        if (!s.pointInObstacle(nx, this.y)) this.x = nx;
        else if (!s.pointInObstacle(this.x, ny)) this.y = ny;
        else {
          const slideA = ang + this.flankSign * 1.25;
          const sx = clamp(this.x + Math.cos(slideA) * speed * dt, this.radius, CFG.WORLD_W - this.radius);
          const sy = clamp(this.y + Math.sin(slideA) * speed * dt, this.radius, CFG.WORLD_H - this.radius);
          if (!s.pointInObstacle(sx, sy)) { this.x = sx; this.y = sy; }
        }
      } else {
        this.x = nx;
        this.y = ny;
      }

      // Barricade slows adjacent ground bots
      if (blockedByStruct && blockedByStruct.type === 'barricade') {
        this.slowUntil = Math.max(this.slowUntil, now + 200);
      }
    } else {
      this.x = nx;
      this.y = ny;
    }

    // Soft separation between robots
    for (const other of s.enemyAI.enemies) {
      if (other === this || !other.alive || other.def.fly !== this.def.fly) continue;
      const dx = this.x - other.x, dy = this.y - other.y;
      const d = Math.hypot(dx, dy);
      const minD = this.radius + other.radius;
      if (d > 0.1 && d < minD) {
        const push = (minD - d) * 0.35;
        this.x += (dx / d) * push;
        this.y += (dy / d) * push;
      }
    }

    this.sprite.setPosition(this.x, this.y).setRotation(ang);
    this.shadow.setPosition(this.x + 2, this.y + (this.def.fly ? 18 : 7));
    this.eyeGlow.setPosition(this.x + Math.cos(ang) * (this.radius * 0.5), this.y + Math.sin(ang) * (this.radius * 0.5));
    this.drawHpBar();

    // Attack logic + smart wall bypass for Hunters & Assassins
    if (blockedByStruct && (this.type === 'hunter' || this.type === 'assassin')) {
      const bypassAng = ang + this.flankSign * 1.38;
      const bx = clamp(this.x + Math.cos(bypassAng) * speed * dt, this.radius, CFG.WORLD_W - this.radius);
      const by = clamp(this.y + Math.sin(bypassAng) * speed * dt, this.radius, CFG.WORLD_H - this.radius);
      if (!s.buildings.getAt(bx, by)?.def.solid && !s.pointInObstacle(bx, by)) {
        this.x = bx;
        this.y = by;
        blockedByStruct = null;
      }
    }

    if (now >= this.atkCd) {
      if (blockedByStruct && (this.ai.breachWalls || this.type === 'tank' || target.kind === 'struct')) {
        this.atkCd = now + this.def.atkCd;
        const mult = (this.def.structMult || 1) * (this.ai.antiBarricade && blockedByStruct.type === 'barricade' ? 1.4 : 1);
        s.buildings.damage(blockedByStruct, Math.round(this.def.dmg * mult));
        s.spawnSparks(blockedByStruct.x, blockedByStruct.y, 4, 0xff9a4a);
        return;
      }

      if (this.type === 'drone') {
        if (dTarget <= this.def.range) {
          this.atkCd = now + this.def.atkCd;
          s.enemyAI.spawnEnemyBullet(this.x, this.y, angTo(this.x, this.y, target.x, target.y), 320, this.def.dmg, 1800);
          S.sound.play('turret', 0.45);
        }
      } else {
        if (target.kind === 'player' && dTarget <= this.def.range + 14) {
          this.atkCd = now + this.def.atkCd;
          target.ref.takeDamage(this.def.dmg);
        } else if (target.kind === 'struct' && dTarget <= this.def.range + 20) {
          this.atkCd = now + this.def.atkCd;
          const mult = this.def.structMult || 1;
          s.buildings.damage(target.ref, Math.round(this.def.dmg * mult));
        } else if (target.kind === 'core' && dTarget <= this.def.range + 56) {
          this.atkCd = now + this.def.atkCd;
          s.damageCore(this.def.dmg);
        }
      }
    }
  }

  takeDamage(amount, source = null, knockAng = 0, knockForce = 0) {
    if (!this.alive) return;
    this.hp -= amount;
    if (knockForce > 0) {
      const resist = this.type === 'tank' ? 0.2 : 1;
      this.knockX += Math.cos(knockAng) * knockForce * resist;
      this.knockY += Math.sin(knockAng) * knockForce * resist;
    }
    this.litUntil = Math.max(this.litUntil, this.scene.time.now + 700);
    if (this.def.stealth) this.isCloaked = false;

    this.sprite.setTintFill(0xffffff);
    this.scene.time.delayedCall(65, () => { if (this.alive && this.sprite?.active) this.sprite.clearTint(); });
    this.scene.floatText(this.x, this.y - 14, `${amount}`, '#ffd36a');
    S.sound.play('hit_metal', 0.45);
    this.drawHpBar();

    if (this.hp <= 0) this.die();
  }

  drawHpBar() {
    const g = this.hpBar;
    if (!g) return;
    g.clear();
    if (this.hp >= this.maxHp) return;
    const w = this.radius * 2.2;
    g.fillStyle(0x000000, 0.7);
    g.fillRect(this.x - w / 2, this.y - this.radius - 10, w, 4);
    g.fillStyle(0xff3b4e, 1);
    g.fillRect(this.x - w / 2, this.y - this.radius - 10, w * clamp(this.hp / this.maxHp, 0, 1), 4);
  }

  die() {
    if (!this.alive) return;
    this.alive = false;
    const s = this.scene;
    S.sound.play('robot_die', 0.75);
    s.spawnRobotDeath(this.x, this.y, this.radius, this.type === 'tank');

    s.run.kills++;
    Progression.recordStat('kills', 1);
    Progression.unlock('first_blood', (a) => s.notify(`Achievement: ${a.name}`, 'ach'));
    if (S.meta.stats.kills >= 250) Progression.unlock('slayer', (a) => s.notify(`Achievement: ${a.name}`, 'ach'));
    const bonus = Progression.addDaily('kills', 1, (d) => s.notify(`Daily Done: ${d.desc} (+${d.reward} TP)`, 'ach'));
    if (bonus) s.run.techPoints += bonus;

    // Resource salvage drop
    if (Math.random() < this.def.drop) {
      const k = Math.random() < 0.55 ? 'metal' : Math.random() < 0.7 ? 'batteries' : 'components';
      const amt = this.type === 'tank' ? 3 : 1;
      const added = s.resources.add(k, amt);
      if (added > 0) {
        s.floatText(this.x, this.y - 24, `+${added} ${k}`, '#58e08a');
        S.sound.play('pickup', 0.6);
      }
    }

    this.destroyVisuals();
  }

  destroyVisuals() {
    this.sprite?.destroy();
    this.shadow?.destroy();
    this.eyeGlow?.destroy();
    this.hpBar?.destroy();
  }
}
