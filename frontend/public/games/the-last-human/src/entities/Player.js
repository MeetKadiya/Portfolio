// Human survivor entity: movement, sprinting, stamina, hunger, melee/ranged combat, animations
import { CFG } from '../config.js';
import { angTo, clamp, dist } from '../utils.js';
import { S } from '../systems/Services.js';

let _uid = 1;

export class Player {
  constructor(scene, x, y, runData, upgrades, inventory) {
    this.scene = scene;
    this.upgrades = upgrades;
    this.inv = inventory;

    this.maxHp = CFG.PLAYER.hp;
    this.maxHunger = CFG.PLAYER.hunger;
    this.maxStamina = CFG.PLAYER.stamina + (upgrades.stamina || 0) * 15;
    this.hp = clamp(runData?.hp ?? this.maxHp, 1, this.maxHp);
    this.hunger = clamp(runData?.hunger ?? this.maxHunger, 0, this.maxHunger);
    this.stamina = this.maxStamina;

    this.alive = true;
    this.aimAngle = 0;
    this.atkCd = 0;
    this.invulnUntil = 0;
    this.tookDamageThisNight = false;
    this._stepTimer = 0;
    this._starveTimer = 0;

    this.sprite = scene.physics.add.sprite(x, y, 'player', 8).setDepth(18);
    this.sprite.body.setCircle(13, 11, 11);
    this.sprite.setCollideWorldBounds(true);

    this.shadow = scene.add.image(x, y + 8, 'shadow').setDepth(15).setScale(0.62, 0.55).setAlpha(0.55);
    this.weaponSprite = scene.add.image(x, y, 'w_' + this.inv.equipped).setDepth(19).setOrigin(0.15, 0.5).setScale(0.78);
    this.flashLight = scene.add.image(x, y, 'glow').setDepth(32).setScale(2.3).setTint(0xffedd2).setAlpha(0.16).setBlendMode(Phaser.BlendModes.ADD);
    this.beamLight = scene.add.image(x, y, 'cone').setDepth(32).setOrigin(0, 0.5).setScale(0.85, 0.65).setTint(0xfff1d6).setAlpha(0.24).setBlendMode(Phaser.BlendModes.ADD);
    this.slashGfx = scene.add.graphics().setDepth(21);
    this._dustTimer = 0;
    this._recoil = 0;

    this.inv.onSwitch = (id) => {
      if (this.weaponSprite?.active) this.weaponSprite.setTexture('w_' + id);
    };
  }

  get x() { return this.sprite.x; }
  get y() { return this.sprite.y; }

  syncStatsFromUpgrades() {
    this.maxStamina = CFG.PLAYER.stamina + (this.upgrades.stamina || 0) * 15;
    this.stamina = Math.min(this.stamina, this.maxStamina);
  }

  update(dt, now, input) {
    if (!this.alive) return;

    this.inv.update(now);

    // Hunger drain
    this.hunger = Math.max(0, this.hunger - CFG.PLAYER.hungerRate * dt);
    if (this.hunger <= 0) {
      this._starveTimer += dt;
      if (this._starveTimer >= 3) {
        this._starveTimer = 0;
        this.takeDamage(2, true);
      }
    }

    // Movement & Sprint
    let mx = input.moveX;
    let my = input.moveY;
    const mag = Math.hypot(mx, my);
    if (mag > 1) { mx /= mag; my /= mag; }
    const moving = mag > 0.08;

    const wantsSprint = input.sprint && moving && this.stamina > 2 && this.hunger > 0;
    if (wantsSprint) {
      this.stamina = Math.max(0, this.stamina - CFG.PLAYER.staminaDrain * dt);
    } else {
      const regenMult = 1 + (this.upgrades.stamina || 0) * 0.14;
      const hungerFactor = this.hunger > 15 ? 1 : 0.45;
      this.stamina = Math.min(this.maxStamina, this.stamina + CFG.PLAYER.staminaRegen * regenMult * hungerFactor * dt);
    }

    const baseSpeed = wantsSprint ? CFG.PLAYER.sprint : CFG.PLAYER.walk;
    const speed = this.hunger <= 0 ? baseSpeed * 0.8 : baseSpeed;
    this.sprite.setVelocity(mx * speed, my * speed);

    // Animation & footsteps + sprint dust
    if (moving) {
      this.sprite.play('p_walk', true);
      this.sprite.anims.timeScale = wantsSprint ? 1.45 : 1;
      this._stepTimer -= dt;
      if (this._stepTimer <= 0) {
        this._stepTimer = wantsSprint ? 0.22 : 0.34;
        S.sound.play('step', 0.45);
      }
      if (wantsSprint && !S.settings.lowfx) {
        this._dustTimer -= dt;
        if (this._dustTimer <= 0) {
          this._dustTimer = 0.09;
          this.scene.spawnDust(this.x - mx * 10, this.y - my * 10 + 6);
        }
      }
    } else {
      this.sprite.play('p_idle', true);
      this.sprite.anims.timeScale = 1;
    }

    // Aiming (pointer on desktop, nearest enemy or movement dir on touch)
    if (input.hasPointerAim) {
      this.aimAngle = angTo(this.x, this.y, input.aimX, input.aimY);
    } else if (S.touch) {
      const w = this.inv.current();
      const rangeMult = 1 + (this.upgrades.range || 0) * 0.2;
      const autoRange = w.type === 'ranged' ? Math.max(460, ((w.speed * w.life) / 1000) * rangeMult) : 380;
      const nearest = this.findNearestEnemy(autoRange, now);
      if (nearest) this.aimAngle = angTo(this.x, this.y, nearest.x, nearest.y);
      else if (moving) this.aimAngle = Math.atan2(my, mx);
    } else if (moving) {
      this.aimAngle = Math.atan2(my, mx);
    }

    this.sprite.setRotation(this.aimAngle);
    this.shadow.setPosition(this.x + 2, this.y + 8).setScale(wantsSprint ? 0.56 : 0.62, 0.55);

    // Position weapon & lights (with recoil kickback)
    this._recoil = Math.max(0, this._recoil - dt * 28);
    const cos = Math.cos(this.aimAngle);
    const sin = Math.sin(this.aimAngle);
    const kick = 12 - this._recoil;
    this.weaponSprite.setPosition(this.x + cos * kick, this.y + sin * kick);
    this.weaponSprite.setRotation(this.aimAngle);
    this.weaponSprite.setFlipY(Math.abs(this.aimAngle) > Math.PI / 2);

    this.flashLight.setPosition(this.x, this.y);
    this.beamLight.setPosition(this.x + cos * 10, this.y + sin * 10).setRotation(this.aimAngle);
    const isDark = this.scene.cycle.phase === 'night' || this.scene.cycle.warned;
    this.flashLight.setAlpha(isDark ? 0.24 : 0.05);
    this.beamLight.setAlpha(isDark ? 0.32 : 0.04);

    // Combat
    if (input.attack && now >= this.atkCd && !this.inv.reloading) {
      this.attack(now);
    }
  }

  findNearestEnemy(maxDist, now) {
    let best = null, bestD = maxDist;
    for (const e of this.scene.enemyAI.enemies) {
      if (!e.alive) continue;
      if (e.isCloaked && !e.isLit(now) && dist(this.x, this.y, e.x, e.y) > 95) continue;
      const d = dist(this.x, this.y, e.x, e.y);
      if (d < bestD) { bestD = d; best = e; }
    }
    return best;
  }

  attack(now) {
    const w = this.inv.current();
    const cdMult = Math.max(0.45, 1 - (this.upgrades.reload || 0) * 0.12);
    const dmgMult = 1 + (this.upgrades.damage || 0) * 0.12;
    const dmg = Math.round(w.dmg * dmgMult);

    if (w.type === 'melee') {
      this.atkCd = now + w.cd * cdMult;
      S.sound.play('melee_swing');
      this.showMeleeArc(this.aimAngle, w.range, w.arc);
      // Small lunge forward on weapon sprite
      this.scene.tweens.add({
        targets: this.weaponSprite,
        scaleX: 0.98,
        duration: 80,
        yoyo: true,
      });

      let hitSomething = false;
      for (const e of this.scene.enemyAI.enemies) {
        if (!e.alive) continue;
        const d = dist(this.x, this.y, e.x, e.y);
        if (d <= w.range + e.radius) {
          const ang = angTo(this.x, this.y, e.x, e.y);
          const diff = Math.abs(Phaser.Math.Angle.Wrap(ang - this.aimAngle));
          if (diff <= w.arc * 0.55 || d < e.radius + 14) {
            const finalDmg = e.isLit(now) ? Math.round(dmg * 1.25) : dmg;
            e.takeDamage(finalDmg, this, ang, w.knock || 120);
            hitSomething = true;
          }
        }
      }
      if (hitSomething) S.sound.play('hit_metal', 0.8);
      return;
    }

    // Ranged
    if (!this.inv.consumeAmmo()) {
      this.atkCd = now + 220;
      S.sound.play('empty');
      this.inv.startReload(now);
      return;
    }

    this.atkCd = now + w.cd * cdMult;
    this._recoil = this.inv.equipped === 'shotgun' ? 6 : 3.5;
    const rangeLvl = this.upgrades.range || 0;
    const rangeMult = 1 + rangeLvl * 0.2;
    const velMult = 1 + rangeLvl * 0.06;
    const bulletSpeed = Math.round(w.speed * velMult);
    const bulletLife = Math.round((w.life * rangeMult) / velMult);
    const pellets = w.pellets || 1;
    const muzzleX = this.x + Math.cos(this.aimAngle) * 24;
    const muzzleY = this.y + Math.sin(this.aimAngle) * 24;
    for (let i = 0; i < pellets; i++) {
      const a = this.aimAngle + (Math.random() - 0.5) * (w.spread || 0);
      this.scene.enemyAI.spawnPlayerBullet(
        muzzleX, muzzleY, a, bulletSpeed, dmg, bulletLife,
        w.tex || 'bullet', w.pierce || 1, w.knock || 40, this
      );
    }
    this.scene.spawnMuzzleFlash(muzzleX, muzzleY, w.tex === 'plasma' ? 0x35e0ff : 0xffd36a, this.inv.equipped !== 'energy' && !S.settings.lowfx);
    const sfxMap = { pistol: 'shoot_pistol', shotgun: 'shoot_shotgun', rifle: 'shoot_rifle', energy: 'shoot_energy' };
    S.sound.play(sfxMap[this.inv.equipped] || 'shoot_pistol');
    if (S.settings.shake && this.inv.equipped === 'shotgun') {
      this.scene.cameras.main.shake(90, 0.004);
    }
  }

  showMeleeArc(ang, range, arc) {
    const g = this.slashGfx;
    g.clear();
    g.lineStyle(6, 0x35e0ff, 0.35);
    g.beginPath();
    g.arc(this.x, this.y, range * 0.82, ang - arc * 0.48, ang + arc * 0.48, false);
    g.strokePath();
    g.lineStyle(2.5, 0xe8ffff, 0.9);
    g.beginPath();
    g.arc(this.x, this.y, range * 0.78, ang - arc * 0.44, ang + arc * 0.44, false);
    g.strokePath();
    this.scene.time.delayedCall(95, () => { if (g.scene) g.clear(); });
  }

  heal(amount) {
    if (!this.alive || amount <= 0) return;
    this.hp = Math.min(this.maxHp, this.hp + amount);
  }

  takeDamage(amount, bypassArmor = false) {
    if (!this.alive) return;
    const now = this.scene.time.now;
    if (!bypassArmor && now < this.invulnUntil) return;

    const armorRed = bypassArmor ? 1 : Math.max(0.4, 1 - (this.upgrades.armor || 0) * 0.08);
    const dmg = Math.max(1, Math.round(amount * armorRed));
    this.hp = Math.max(0, this.hp - dmg);
    this.tookDamageThisNight = true;
    if (!bypassArmor) this.invulnUntil = now + 380;

    S.sound.play('hurt');
    this.scene.floatText(this.x, this.y - 20, `-${dmg}`, '#ff3b4e');
    this.sprite.setTintFill(0xff3b4e);
    this.scene.time.delayedCall(100, () => { if (this.alive && this.sprite?.active) this.sprite.clearTint(); });
    if (S.settings.shake && !bypassArmor) this.scene.cameras.main.shake(130, 0.006);

    if (this.hp <= 0) this.die();
  }

  die() {
    if (!this.alive) return;
    this.alive = false;
    this.sprite.setVelocity(0, 0);
    this.sprite.anims.stop();
    this.sprite.setTexture('player_dead');
    this.weaponSprite.setVisible(false);
    this.beamLight.setVisible(false);
    this.shadow.setAlpha(0.25);
    S.sound.play('death');
    this.scene.onPlayerDied();
  }

  destroy() {
    this.sprite?.destroy();
    this.shadow?.destroy();
    this.weaponSprite?.destroy();
    this.flashLight?.destroy();
    this.beamLight?.destroy();
    this.slashGfx?.destroy();
  }
}
