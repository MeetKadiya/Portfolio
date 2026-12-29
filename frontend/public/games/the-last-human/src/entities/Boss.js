// NEXUS Guardian & NEXUS Prime Boss Entity: multi-pattern abilities, shockwave slams, escorts
import { CFG } from '../config.js';
import { angTo, clamp, dist } from '../utils.js';
import { Progression } from '../systems/Progression.js';
import { S } from '../systems/Services.js';

let _bossUid = 9000;

export class Boss {
  constructor(scene, x, y, night, name = 'NEXUS GUARDIAN') {
    this.uid = _bossUid++;
    this.scene = scene;
    this.isBoss = true;
    this.type = 'guardian';
    this.name = name;
    this.night = night;
    this.def = { fly: false, stealth: false };

    const tier = Math.max(1, Math.floor(night / 5));
    this.maxHp = Math.round(850 + tier * 650 + (night >= 30 ? 1500 : 0));
    this.hp = this.maxHp;
    this.radius = 58;
    this.speed = 46 + tier * 4;
    this.alive = true;

    this.x = x;
    this.y = y;
    this.litUntil = 0;
    this.slowUntil = 0;
    this.isCloaked = false;

    this.patternIdx = 0;
    this.patternTimer = 2.6;
    this.chargingUntil = 0;
    this.chargeAng = 0;
    this.contactCd = 0;

    this.sprite = scene.add.sprite(x, y, 'guardian', 0).setDepth(20).setScale(0.75);
    this.sprite.play('guardian_walk');
    this.shadow = scene.add.image(x + 4, y + 14, 'shadow').setDepth(15).setScale(2.3, 1.9).setAlpha(0.6);
    this.aura = scene.add.image(x, y, 'glow').setDepth(32).setScale(2.6).setTint(0xff2a3d).setAlpha(0.32).setBlendMode(Phaser.BlendModes.ADD);
  }

  isLit(now) {
    return now < this.litUntil;
  }

  update(dt, now) {
    if (!this.alive) return;
    const s = this.scene;
    const p = s.player;
    const tx = p && p.alive ? p.x : CFG.CORE.x;
    const ty = p && p.alive ? p.y : CFG.CORE.y;
    const ang = angTo(this.x, this.y, tx, ty);
    const dTarget = dist(this.x, this.y, tx, ty);

    // Movement (or dash charge)
    const isCharging = now < this.chargingUntil;
    const spd = isCharging ? this.speed * 3.4 : this.speed * (now < this.slowUntil ? 0.65 : 1);
    const moveAng = isCharging ? this.chargeAng : ang;

    if (dTarget > 85 || isCharging) {
      this.x = clamp(this.x + Math.cos(moveAng) * spd * dt, 70, CFG.WORLD_W - 70);
      this.y = clamp(this.y + Math.sin(moveAng) * spd * dt, 70, CFG.WORLD_H - 70);
    }

    // Crush solid structures in path
    const st = s.buildings.getAt(this.x, this.y);
    if (st && st.def.solid && st.hp > 0) {
      s.buildings.damage(st, 45);
    }

    this.sprite.setPosition(this.x, this.y).setRotation(moveAng);
    this.shadow.setPosition(this.x + 4, this.y + 14);
    this.aura.setPosition(this.x, this.y).setScale(2.5 + Math.sin(now * 0.006) * 0.25);

    // Contact melee damage
    if (now >= this.contactCd) {
      if (p && p.alive && dist(this.x, this.y, p.x, p.y) <= this.radius + 18) {
        this.contactCd = now + 900;
        p.takeDamage(22);
      } else if (dist(this.x, this.y, CFG.CORE.x, CFG.CORE.y) <= this.radius + 54) {
        this.contactCd = now + 1100;
        s.damageCore(28);
      }
    }

    // Attack patterns
    this.patternTimer -= dt;
    if (this.patternTimer <= 0) {
      const enraged = this.hp < this.maxHp * 0.5;
      this.patternTimer = enraged ? 2.1 : 2.9;
      this.runPattern(ang, now, enraged);
    }
  }

  runPattern(angToPlayer, now, enraged) {
    const s = this.scene;
    const p = this.patternIdx++ % 4;
    if (p === 0) {
      // Spiral / radial plasma barrage
      const count = enraged ? 16 : 11;
      const offset = (this.patternIdx * 0.4) % (Math.PI * 2);
      for (let i = 0; i < count; i++) {
        const a = offset + (i / count) * Math.PI * 2;
        s.enemyAI.spawnEnemyBullet(this.x, this.y, a, 240, 14, 2800);
      }
      S.sound.play('shoot_energy', 0.75);
    } else if (p === 1) {
      // Aimed twin shoulder cannon volley
      const shots = enraged ? 5 : 3;
      for (let i = 0; i < shots; i++) {
        const spread = (i - (shots - 1) / 2) * 0.16;
        s.enemyAI.spawnEnemyBullet(this.x, this.y, angToPlayer + spread, 330, 16, 2200);
      }
      S.sound.play('shoot_rifle', 0.85);
    } else if (p === 2) {
      // Shockwave Slam + Charge
      S.sound.play('boss_charge');
      this.chargeAng = angToPlayer;
      this.chargingUntil = now + 950;
      const ring = s.add.image(this.x, this.y, 'ring').setDepth(25).setTint(0xff3b4e).setScale(0.3).setAlpha(0.9);
      s.tweens.add({
        targets: ring, scale: 2.2, alpha: 0, duration: 480,
        onComplete: () => ring.destroy(),
      });
      if (s.player && s.player.alive && dist(this.x, this.y, s.player.x, s.player.y) <= 155) {
        s.player.takeDamage(20);
      }
      if (S.settings.shake) s.cameras.main.shake(220, 0.008);
    } else {
      // Summon 2 escort bots
      for (let i = 0; i < 2; i++) {
        const a = angToPlayer + (i === 0 ? -0.9 : 0.9);
        s.enemyAI.spawnOne(enraged ? 'drone' : 'scout', clamp(this.x + Math.cos(a) * 70, 50, CFG.WORLD_W - 50), clamp(this.y + Math.sin(a) * 70, 50, CFG.WORLD_H - 50));
      }
      S.sound.play('warning', 0.35);
    }
  }

  takeDamage(amount) {
    if (!this.alive) return;
    this.hp -= amount;
    this.sprite.setTintFill(0xffffff);
    this.scene.time.delayedCall(65, () => { if (this.alive && this.sprite?.active) this.sprite.clearTint(); });
    this.scene.floatText(this.x + (Math.random() - 0.5) * 30, this.y - 44, `${amount}`, '#ff8090');
    S.sound.play('hit_metal', 0.55);
    if (this.hp <= 0) this.die();
  }

  die() {
    if (!this.alive) return;
    this.alive = false;
    const s = this.scene;
    s.explode(this.x, this.y, 160);
    S.sound.play('explode', 1);
    s.run.kills++;
    s.run.techPoints += 5;
    Progression.recordStat('kills', 1);
    Progression.recordStat('boss', 1);
    Progression.unlock('boss', (a) => s.notify(`Achievement: ${a.name}`, 'ach'));

    // Generous boss loot
    s.resources.add('metal', 25);
    s.resources.add('components', 12);
    s.resources.add('batteries', 10);
    s.floatText(this.x, this.y - 30, '+5 TECH POINTS!', '#35e0ff');
    s.notify(`${this.name} DESTROYED! (+5 Tech Points)`, 'ach');

    this.destroyVisuals();

    // Story Night 30 Victory!
    if (s.run.mode === 'story' && s.cycle.night >= CFG.STORY_NIGHTS && !s.enemyAI.getActiveBoss()) {
      Progression.unlock('victory', (a) => s.notify(`Achievement: ${a.name}`, 'ach'));
      s.time.delayedCall(1500, () => s.triggerVictory());
    }
  }

  destroyVisuals() {
    this.sprite?.destroy();
    this.shadow?.destroy();
    this.aura?.destroy();
  }
}
