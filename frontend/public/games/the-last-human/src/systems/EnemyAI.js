// Wave director, evolving NEXUS AI intelligence, behavioral adaptation, and pooled projectiles
import { BOSS_NIGHTS_EVERY, CFG, ENEMIES, MODS, STORY } from '../config.js';
import { angTo, clamp, dist, rand, randInt, weightedPick } from '../utils.js';
import { Robot } from '../entities/Robot.js';
import { Boss } from '../entities/Boss.js';
import { S } from './Services.js';

export const NEXUS_STRATEGIES = [
  { tier: 0, name: 'RECONNAISSANCE', desc: 'Testing perimeter and sensor reach.' },
  { tier: 1, name: 'SIEGE BREACH', desc: 'Coordinated wall breaching & aerial cover.' },
  { tier: 2, name: 'PINCER FLANKING', desc: 'Split-angle encirclement & stealth ambushes.' },
  { tier: 3, name: 'EMP DISRUPTION', desc: 'Tactical EMP surges target powered defenses.' },
  { tier: 4, name: 'MULTI-VECTOR SURGE', desc: 'Simultaneous 4-axis strikes & wide relay.' },
  { tier: 5, name: 'DYNAMIC COUNTER', desc: 'Live mid-night wave counter-adaptation.' },
  { tier: 6, name: 'TOTAL WAR', desc: 'Full NEXUS tactical convergence.' },
];

export class EnemyAI {
  constructor(scene, runData = null) {
    this.scene = scene;
    this.enemies = [];
    this.playerBullets = [];
    this.enemyBullets = [];
    this.bulletPool = [];
    this.ebulletPool = [];

    this.budget = 0;
    this.spawnTimer = 0;
    this.waveActive = false;
    this.bossSpawned = false;
    this.activeMod = 'none';

    const saved = runData?.nexusMemory || {};
    this.memory = {
      barricadeStreak: saved.barricadeStreak || 0,
      campStreak: saved.campStreak || 0,
      campSpots: Array.isArray(saved.campSpots) ? saved.campSpots.slice(-4) : [],
      threatCounts: saved.threatCounts ? { ...saved.threatCounts } : {},
      priorityTargetType: saved.priorityTargetType || null,
    };

    // Live behavioral tracking during active play
    this.antiBarricadeActive = false;
    this.searchActive = false;
    this.lastHideout = this.memory.campSpots[this.memory.campSpots.length - 1] || null;
    this._anchor = null;
    this._anchorTime = 0;
    this._campTimeNight = 0;
    this._sampleTimer = 0;
    this._empPulseTimer = 26;
    this._searchNotified = false;
    this._barricadeNotified = false;
  }

  getStrategyTier(night) {
    return Math.min(NEXUS_STRATEGIES.length - 1, Math.floor(Math.max(0, night) / 5));
  }

  getStrategy(night) {
    return NEXUS_STRATEGIES[this.getStrategyTier(night)];
  }

  getNightMod(night) {
    const run = this.scene.run;
    if (run.mode === 'challenge' && run.challenge?.mods?.length) {
      return run.challenge.mods[(night - 1) % run.challenge.mods.length];
    }
    if (run.mode === 'story' && STORY[night - 1]) {
      return STORY[night - 1].mod || 'none';
    }
    if (night % BOSS_NIGHTS_EVERY === 0) return 'boss';
    const pool = ['none', 'swarm', 'heavy', 'stealth', 'air', 'blackout', 'fog', 'overclock'];
    return night < 3 ? 'none' : pool[night % pool.length];
  }

  countSolidBarricades() {
    let n = 0;
    for (const st of this.scene.buildings.list) {
      if (st.hp > 0 && (st.type === 'barricade' || st.type === 'wall' || st.type === 'fence')) n++;
    }
    return n;
  }

  // Evolving NEXUS AI profile combining night scaling, 5-night milestone strategy, and learned player behavior
  getAIProfile(night) {
    const tier = this.getStrategyTier(night);
    return {
      night,
      tier,
      detectMult: 1 + Math.min(0.95, (night - 1) * 0.12) + (this.searchActive ? 0.25 : 0),
      breachWalls: night >= 3 || tier >= 1 || this.antiBarricadeActive,
      coordinate: night >= 4 || tier >= 1,
      pincerFlank: tier >= 2,
      empDisrupt: tier >= 3,
      multiVector: tier >= 4,
      dynamicCounter: tier >= 5,
      antiBarricade: this.antiBarricadeActive,
      searchSweep: this.searchActive,
      learnedTarget: night >= 8 || tier >= 2 ? this.memory.priorityTargetType : null,
      alertRadius: tier >= 4 ? 580 : this.searchActive ? 420 : 260,
      speedMult: (this.activeMod === 'overclock' ? 1.18 : 1) * (1 + Math.min(0.28, Math.max(0, night - 10) * 0.015)),
      hpMult: 1 + Math.max(0, night - 1) * 0.09,
    };
  }

  startNight(night) {
    this.waveActive = true;
    this.bossSpawned = false;
    this._campTimeNight = 0;
    this._searchNotified = false;
    this._barricadeNotified = false;
    this._empPulseTimer = 24;
    this.activeMod = this.getNightMod(night);
    const modDef = MODS[this.activeMod] || MODS.none;

    // Pick highest-damage defense from previous nights
    let topType = null, topDmg = 0;
    for (const [t, d] of Object.entries(this.memory.threatCounts)) {
      if (d > topDmg) { topDmg = d; topType = t; }
    }
    this.memory.priorityTargetType = topDmg > 35 ? topType : null;
    this.memory.threatCounts = {};

    // Evaluate barricade reliance
    const solids = this.countSolidBarricades();
    if (solids >= 4) this.memory.barricadeStreak++;
    else this.memory.barricadeStreak = Math.max(0, this.memory.barricadeStreak - 1);
    this.antiBarricadeActive = solids >= 5 || this.memory.barricadeStreak >= 2;

    // Evaluate hiding / camping history
    this.searchActive = this.memory.campStreak >= 1;

    const baseNight = (this.scene.run.challenge?.base || 0) + night;
    const countMult = modDef.count || 1;
    this.budget = Math.round((14 + baseNight * 9 + Math.pow(baseNight, 1.32) * 2.2) * countMult);
    this.spawnTimer = 1.2;

    const strat = this.getStrategy(night);
    if (night >= 5 && night % 5 === 0) {
      this.scene.notify(`NEXUS STRATEGY EVOLVED: ${strat.name} — ${strat.desc}`, 'red');
    }
    if (this.antiBarricadeActive) {
      this._barricadeNotified = true;
      this.scene.notify('NEXUS ADAPTED: Barricades detected — deploying Tank & Drone breachers!', 'red');
    }
    if (this.searchActive) {
      this._searchNotified = true;
      this.scene.notify('NEXUS SEARCH PROTOCOL: Scouts sweeping your known hideouts!', 'red');
    }

    if (this.activeMod === 'blackout') {
      this.scene.buildings.triggerEmp(24000);
      this.scene.notify('EMP BLACKOUT! Power grid offline temporarily!', 'red');
    }

    const isBossNight = this.activeMod === 'boss' || (night % BOSS_NIGHTS_EVERY === 0 && this.scene.run.mode !== 'challenge');
    if (isBossNight) {
      this.scene.time.delayedCall(2500, () => {
        if (this.waveActive && this.scene.cycle.phase === 'night') this.spawnBosses(night);
      });
    }
  }

  endNight() {
    this.waveActive = false;

    // Record structure threat stats
    for (const st of this.scene.buildings.list) {
      if (st.dmgDealt > 0) this.memory.threatCounts[st.type] = (this.memory.threatCounts[st.type] || 0) + st.dmgDealt;
    }

    // Record hiding / camping streak if survivor spent significant time stationary
    if (this._campTimeNight >= 14 && this.lastHideout) {
      this.memory.campStreak++;
      this.memory.campSpots.push({ x: Math.round(this.lastHideout.x), y: Math.round(this.lastHideout.y) });
      if (this.memory.campSpots.length > 4) this.memory.campSpots.shift();
    } else {
      this.memory.campStreak = Math.max(0, this.memory.campStreak - 1);
    }

    // Retreat / burn out remaining enemies at sunrise
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.alive) {
        this.scene.spawnSparks(e.x, e.y, 8, 0xffb347);
        e.destroyVisuals();
      }
    }
    this.enemies.length = 0;
  }

  trackPlayerBehavior(dt) {
    const p = this.scene.player;
    if (!p || !p.alive) return;
    this._sampleTimer += dt;
    if (this._sampleTimer < 1) return;
    this._sampleTimer = 0;

    if (!this._anchor) {
      this._anchor = { x: p.x, y: p.y };
      this._anchorTime = 0;
      return;
    }

    const moved = dist(p.x, p.y, this._anchor.x, this._anchor.y);
    if (moved < 135) {
      this._anchorTime += 1;
      if (this._anchorTime >= 10) {
        this._campTimeNight += 1;
        this.lastHideout = { x: p.x, y: p.y };
        if (this.waveActive && !this.searchActive && this._campTimeNight >= 12) {
          this.searchActive = true;
          if (!this._searchNotified) {
            this._searchNotified = true;
            this.scene.notify('NEXUS DETECTED HIDING: Deploying Scouts to sweep sector!', 'red');
          }
        }
      }
    } else {
      this._anchor = { x: p.x, y: p.y };
      this._anchorTime = 0;
    }

    // Mid-night check if player frantically builds barricades
    if (this.waveActive && !this.antiBarricadeActive && this.countSolidBarricades() >= 6) {
      this.antiBarricadeActive = true;
      if (!this._barricadeNotified) {
        this._barricadeNotified = true;
        this.scene.notify('NEXUS ADAPTED: Heavy barricades — shifting to Siege & Air units!', 'red');
      }
    }
  }

  spawnBosses(night) {
    if (this.bossSpawned) return;
    this.bossSpawned = true;
    const isTwin = night === 20;
    const isPrime = night >= 30;
    const count = isTwin ? 2 : 1;
    for (let i = 0; i < count; i++) {
      const ang = rand(0, Math.PI * 2) + i * Math.PI;
      const sx = clamp(CFG.CORE.x + Math.cos(ang) * 720, 80, CFG.WORLD_W - 80);
      const sy = clamp(CFG.CORE.y + Math.sin(ang) * 620, 80, CFG.WORLD_H - 80);
      const boss = new Boss(this.scene, sx, sy, night, isPrime ? 'NEXUS PRIME' : isTwin ? `TWIN GUARDIAN ${i + 1}` : `NEXUS GUARDIAN MK.${Math.max(1, Math.floor(night / 5))}`);
      this.enemies.push(boss);
    }
    S.sound.play('boss');
    S.sound.setMood('boss');
    this.scene.cameras.main.shake(500, 0.01);
    this.scene.banner(isPrime ? 'NEXUS PRIME DETECTED' : isTwin ? 'TWIN GUARDIANS INBOUND' : 'NEXUS GUARDIAN INBOUND', 'red', 'DESTROY THE BOSS');
  }

  pickEnemyType(night) {
    const run = this.scene.run;
    if (run.challenge?.only) {
      const pool = run.challenge.only;
      return pool[randInt(0, pool.length - 1)];
    }

    const tier = this.getStrategyTier(night);
    const modW = MODS[this.activeMod]?.w || {};
    const solids = this.countSolidBarricades();
    const turrets = this.scene.buildings.countType('turret');

    const weights = {
      scout: (night <= 2 ? 56 : 26) * (modW.scout || 1) * (this.searchActive ? 1.85 : 1),
      hunter: (night === 1 ? 26 : 34) * (modW.hunter || 1) * (tier >= 2 ? 1.25 : 1),
      drone: (night >= 2 || this.antiBarricadeActive ? 16 + Math.min(20, night * 1.2) : 0) * (modW.drone || 1) * (this.antiBarricadeActive ? 1.85 : 1) * (this.searchActive ? 1.35 : 1),
      tank: (night >= 3 || this.antiBarricadeActive ? 12 + Math.min(20, night * 1.1) : 0) * (modW.tank || 1) * (this.antiBarricadeActive ? 2.1 : 1) * (tier >= 1 ? 1.25 : 1),
      assassin: (night >= 4 ? 10 + Math.min(18, night * 1.1) : 0) * (modW.assassin || 1) * (tier >= 2 ? 1.45 : 1),
    };

    // Tier 5+: Dynamic Counter-Build adjusts composition live against player's current setup
    if (tier >= 5) {
      if (solids >= 5) weights.tank *= 1.5;
      if (turrets >= 3) weights.drone *= 1.5;
      if (this.scene.player && dist(this.scene.player.x, this.scene.player.y, CFG.CORE.x, CFG.CORE.y) > 360) {
        weights.assassin *= 1.7;
      }
    }

    const entries = Object.entries(weights).filter(([, w]) => w > 0);
    return weightedPick(Math.random, entries);
  }

  spawnEdgePoint(baseAng = null) {
    const p = this.scene.player;
    const cx = p ? p.x : CFG.CORE.x;
    const cy = p ? p.y : CFG.CORE.y;
    const ang = baseAng != null ? baseAng + rand(-0.35, 0.35) : rand(0, Math.PI * 2);
    const r = rand(560, 760);
    return {
      x: clamp(cx + Math.cos(ang) * r, 48, CFG.WORLD_W - 48),
      y: clamp(cy + Math.sin(ang) * r, 48, CFG.WORLD_H - 48),
    };
  }

  spawnOne(type, x, y) {
    const def = ENEMIES[type];
    if (!def) return null;
    const maxCap = S.touch ? CFG.MAX_ENEMIES_MOBILE : CFG.MAX_ENEMIES;
    if (this.enemies.length >= maxCap) return null;
    const bot = new Robot(this.scene, type, x, y, this.getAIProfile(this.scene.cycle.night));
    this.enemies.push(bot);
    return bot;
  }

  alertNearby(x, y, radius, tx, ty) {
    const now = this.scene.time.now;
    this.lastHideout = { x: tx, y: ty };
    for (const e of this.enemies) {
      if (!e.alive || e.isBoss) continue;
      if (dist(x, y, e.x, e.y) <= radius) {
        e.alertTo(tx, ty, now + 5200);
      }
    }
  }

  // ---------------- Pooled Projectiles ----------------
  spawnPlayerBullet(x, y, angle, speed, dmg, life, tex = 'bullet', pierce = 1, knock = 40, source = null) {
    let b = this.bulletPool.pop();
    if (!b) {
      b = this.scene.add.image(x, y, tex).setDepth(22);
    } else {
      b.setTexture(tex).setPosition(x, y).setActive(true).setVisible(true);
    }
    b.setRotation(angle);
    this.playerBullets.push({
      sprite: b, x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      dmg,
      endAt: this.scene.time.now + life,
      pierce,
      knock,
      source,
      hitIds: new Set(),
    });
  }

  spawnEnemyBullet(x, y, angle, speed, dmg, life = 2200) {
    let b = this.ebulletPool.pop();
    if (!b) {
      b = this.scene.add.image(x, y, 'ebullet').setDepth(23);
    } else {
      b.setPosition(x, y).setActive(true).setVisible(true);
    }
    this.enemyBullets.push({
      sprite: b, x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      dmg,
      endAt: this.scene.time.now + life,
    });
  }

  retirePlayerBullet(idx) {
    const b = this.playerBullets[idx];
    b.sprite.setActive(false).setVisible(false);
    this.bulletPool.push(b.sprite);
    this.playerBullets.splice(idx, 1);
  }

  retireEnemyBullet(idx) {
    const b = this.enemyBullets[idx];
    b.sprite.setActive(false).setVisible(false);
    this.ebulletPool.push(b.sprite);
    this.enemyBullets.splice(idx, 1);
  }

  update(dt, now) {
    const s = this.scene;
    const night = s.cycle.night;
    const maxCap = S.touch ? CFG.MAX_ENEMIES_MOBILE : CFG.MAX_ENEMIES;

    // Continuously learn player movement / hiding / building patterns
    this.trackPlayerBehavior(dt);

    // Tier 3+ Strategy: Periodic tactical EMP disruption bursts during night
    if (this.waveActive && this.getStrategyTier(night) >= 3 && s.buildings.countType('turret') + s.buildings.countType('fence') > 0) {
      this._empPulseTimer -= dt;
      if (this._empPulseTimer <= 0) {
        this._empPulseTimer = 28;
        s.buildings.triggerEmp(6000);
        s.notify('NEXUS EMP SURGE! Powered defenses disrupted for 6s!', 'red');
      }
    }

    // Wave spawning (supports Tier 2 pincers and Tier 4 multi-vector surges)
    if (this.waveActive && this.budget > 0 && this.enemies.length < maxCap) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        const profile = this.getAIProfile(night);
        const packCount = profile.coordinate ? randInt(2, Math.min(6, 2 + Math.floor(night / 3))) : 1;
        const baseAng = rand(0, Math.PI * 2);
        for (let k = 0; k < packCount && this.budget > 0 && this.enemies.length < maxCap; k++) {
          const type = this.pickEnemyType(night);
          const cost = ENEMIES[type].cost;
          if (cost > this.budget && k > 0) break;
          this.budget = Math.max(0, this.budget - cost);
          let spawnAng = baseAng;
          if (profile.multiVector) spawnAng = baseAng + (k % 4) * (Math.PI / 2);
          else if (profile.pincerFlank && k % 2 === 1) spawnAng = baseAng + Math.PI * 0.75;
          const pt = this.spawnEdgePoint(profile.coordinate ? spawnAng : null);
          this.spawnOne(type, pt.x, pt.y);
        }
        const timeLeft = Math.max(10, s.cycle.timeLeft);
        const cadence = clamp(timeLeft / Math.max(4, this.budget / 4), 1.1, 4.4);
        this.spawnTimer = cadence;
      }
    }

    // Update enemies
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (!e.alive) {
        this.enemies.splice(i, 1);
        continue;
      }
      e.update(dt, now);
    }

    // Update player & turret bullets (with segment-circle check so fast rounds never tunnel)
    for (let i = this.playerBullets.length - 1; i >= 0; i--) {
      const b = this.playerBullets[i];
      if (now >= b.endAt) { this.retirePlayerBullet(i); continue; }
      const px = b.x, py = b.y;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.sprite.setPosition(b.x, b.y);

      if (b.x < 0 || b.x > CFG.WORLD_W || b.y < 0 || b.y > CFG.WORLD_H) {
        this.retirePlayerBullet(i); continue;
      }
      if (s.pointInObstacle(b.x, b.y)) {
        s.spawnSparks(b.x, b.y, 3, 0xffd36a);
        this.retirePlayerBullet(i); continue;
      }

      const dx = b.x - px, dy = b.y - py;
      const segLenSq = dx * dx + dy * dy;
      let removed = false;
      for (const e of this.enemies) {
        if (!e.alive || b.hitIds.has(e.uid)) continue;
        const t = segLenSq > 0 ? clamp(((e.x - px) * dx + (e.y - py) * dy) / segLenSq, 0, 1) : 0;
        const cx = px + t * dx, cy = py + t * dy;
        if (dist(cx, cy, e.x, e.y) <= e.radius + 5) {
          b.hitIds.add(e.uid);
          const dmg = e.isLit(now) ? Math.round(b.dmg * 1.25) : b.dmg;
          e.takeDamage(dmg, b.source, Math.atan2(b.vy, b.vx), b.knock);
          if (b.source && b.source.dmgDealt !== undefined) b.source.dmgDealt += dmg;
          b.pierce--;
          if (b.pierce <= 0) {
            this.retirePlayerBullet(i);
            removed = true;
            break;
          }
        }
      }
      if (removed) continue;
    }

    // Update enemy bullets
    for (let i = this.enemyBullets.length - 1; i >= 0; i--) {
      const b = this.enemyBullets[i];
      if (now >= b.endAt) { this.retireEnemyBullet(i); continue; }
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.sprite.setPosition(b.x, b.y);

      if (b.x < 0 || b.x > CFG.WORLD_W || b.y < 0 || b.y > CFG.WORLD_H) {
        this.retireEnemyBullet(i); continue;
      }
      if (s.pointInObstacle(b.x, b.y)) {
        s.spawnSparks(b.x, b.y, 3, 0xff3b4e);
        this.retireEnemyBullet(i); continue;
      }
      const st = s.buildings.getAt(b.x, b.y);
      if (st && st.def.solid && st.hp > 0) {
        s.buildings.damage(st, b.dmg);
        s.spawnSparks(b.x, b.y, 4, 0xff3b4e);
        this.retireEnemyBullet(i); continue;
      }
      if (dist(b.x, b.y, CFG.CORE.x, CFG.CORE.y) < 58) {
        s.damageCore(b.dmg);
        s.spawnSparks(b.x, b.y, 4, 0xff3b4e);
        this.retireEnemyBullet(i); continue;
      }
      if (s.player && s.player.alive && dist(b.x, b.y, s.player.x, s.player.y) <= 17) {
        s.player.takeDamage(b.dmg);
        this.retireEnemyBullet(i); continue;
      }
    }
  }

  getActiveBoss() {
    for (const e of this.enemies) if (e.alive && e.isBoss) return e;
    return null;
  }

  serializeMemory() {
    return {
      barricadeStreak: this.memory.barricadeStreak,
      campStreak: this.memory.campStreak,
      campSpots: [...this.memory.campSpots],
      threatCounts: { ...this.memory.threatCounts },
      priorityTargetType: this.memory.priorityTargetType,
    };
  }
}
