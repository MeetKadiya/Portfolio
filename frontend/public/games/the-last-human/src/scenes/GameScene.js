// GameScene: main playable 2D survival world, city generation, input, lighting, and loop
import { CFG, LOOT, LOOT_COUNTS } from '../config.js';
import { mulberry32, clamp, dist } from '../utils.js';
import { ResourceManager } from '../systems/ResourceManager.js';
import { Inventory } from '../systems/Inventory.js';
import { CraftingSystem } from '../systems/CraftingSystem.js';
import { BuildingSystem } from '../systems/BuildingSystem.js';
import { DayNightCycle } from '../systems/DayNightCycle.js';
import { EnemyAI } from '../systems/EnemyAI.js';
import { SaveSystem } from '../systems/SaveSystem.js';
import { Crazy } from '../systems/Crazy.js';
import { S } from '../systems/Services.js';
import { t, tLoot } from '../systems/I18n.js';
import { Player } from '../entities/Player.js';
import { HUD } from '../ui/HUD.js';
import { InventoryUI } from '../ui/InventoryUI.js';
import { BuildMenu } from '../ui/BuildMenu.js';
import { buildUpgradeGrid } from '../ui/UpgradeMenu.js';
import { btn, clearUI, h, uiRoot } from '../ui/UI.js';
import { DayScene } from './DayScene.js';
import { NightScene } from './NightScene.js';

export class GameScene extends Phaser.Scene {
  constructor() {
    super('GameScene');
  }

  init(data) {
    this.run = structuredClone(data.run);
  }

  create() {
    clearUI();
    S.sound.unlock();
    this.pausedManual = false;
    this.pausedModal = false;
    this.ended = false;
    this._scavengeProg = 0;
    this._scavengeTarget = null;
    this._playAccum = 0;
    this._autoSaveTimer = 0;
    this._pointerDown = false;

    this.physics.world.setBounds(0, 0, CFG.WORLD_W, CFG.WORLD_H);
    this.obstacleGroup = this.physics.add.staticGroup();
    this.obstacleRects = [];
    this.lootSites = [];
    this.lamps = [];
    this.neons = [];

    // Core systems
    this.resources = new ResourceManager(this.run, this.run.upgrades);
    this.inv = new Inventory(this.run, this.resources, this.run.upgrades);
    this.crafting = new CraftingSystem(this.run, this.resources, this.inv);
    this.buildings = new BuildingSystem(this, this.resources, this.run.upgrades);
    this.cycle = new DayNightCycle(this.run.night, this.run.phase || 'day', this.run.timeLeft ?? null);
    this.enemyAI = new EnemyAI(this, this.run);

    this.dayCtrl = new DayScene(this);
    this.nightCtrl = new NightScene(this);
    this.cycle.onWarning = () => this.nightCtrl.onWarning();
    this.cycle.onNightStart = (n) => this.nightCtrl.enter(n);
    this.cycle.onSunrise = () => this.nightCtrl.onSunrise();

    // Shelter Core HP
    const defMult = 1 + (this.run.upgrades.defense || 0) * 0.15;
    this.coreMaxHp = Math.round(CFG.CORE_HP * defMult);
    this.coreHp = clamp(this.run.coreHp ?? this.coreMaxHp, 1, this.coreMaxHp);

    // Build city world
    this.buildWorld();

    // Restore placed structures
    this.buildings.restore(this.run.structs);

    // Spawn player just outside shelter door
    this.player = new Player(this, CFG.CORE.x, CFG.CORE.y + 92, this.run, this.run.upgrades, this.inv);
    this.physics.add.collider(this.player.sprite, this.obstacleGroup);
    this.physics.add.collider(this.player.sprite, this.buildings.solidGroup);

    // Camera
    const cam = this.cameras.main;
    cam.setBounds(0, 0, CFG.WORLD_W, CFG.WORLD_H);
    cam.startFollow(this.player.sprite, true, 0.14, 0.14);

    // Atmospheric dark / tint / fog / vignette overlay sized cleanly to viewport
    const sw = this.scale.width + 40, sh = this.scale.height + 40;
    this.darkOverlay = this.add.rectangle(this.scale.width / 2, this.scale.height / 2, sw, sh, 0x050818, 0).setDepth(30).setScrollFactor(0);
    this.tintOverlay = this.add.rectangle(this.scale.width / 2, this.scale.height / 2, sw, sh, 0xff9a4a, 0).setDepth(30).setScrollFactor(0);
    this.fogOverlay = this.add.rectangle(this.scale.width / 2, this.scale.height / 2, sw, sh, 0x202638, 0).setDepth(31).setScrollFactor(0);
    this.vignette = this.add.image(this.scale.width / 2, this.scale.height / 2, 'vignette')
      .setDisplaySize(this.scale.width, this.scale.height).setScrollFactor(0).setDepth(33).setAlpha(0.7);

    // UI
    this.hud = new HUD(this);
    this.invUI = new InventoryUI(this);
    this.buildMenu = new BuildMenu(this);

    // Input
    this.setupInput();
    this.scale.on('resize', this.onResize, this);
    this.events.once('shutdown', this.cleanup, this);

    // Start Day or Night
    if (this.cycle.phase === 'day') this.dayCtrl.enter(this.cycle.night);
    else this.nightCtrl.enter(this.cycle.night);

    Crazy.gameplayStart();
  }

  buildWorld() {
    const rnd = mulberry32(42094);
    const W = CFG.WORLD_W, H = CFG.WORLD_H, CX = CFG.CORE.x, CY = CFG.CORE.y;

    // Ground
    this.add.tileSprite(W / 2, H / 2, W, H, 'ground').setDepth(0);

    // Broken roads cross & outer ring
    this.add.tileSprite(W / 2, CY, W, 128, 'road_h').setDepth(1);
    this.add.tileSprite(W / 2, 420, W, 128, 'road_h').setDepth(1);
    this.add.tileSprite(W / 2, H - 420, W, 128, 'road_h').setDepth(1);
    this.add.tileSprite(CX, H / 2, 128, H, 'road_v').setDepth(1);
    this.add.tileSprite(520, H / 2, 128, H, 'road_v').setDepth(1);
    this.add.tileSprite(W - 520, H / 2, 128, H, 'road_v').setDepth(1);

    // Shelter Plaza + glowing perimeter ring
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        this.add.image(CX + dx * 128, CY + dy * 128, 'plaza').setDepth(2);
      }
    }
    const perim = this.add.graphics().setDepth(2);
    perim.lineStyle(2, 0x35e0ff, 0.14);
    perim.strokeCircle(CX, CY, CFG.BUILD_RADIUS);
    perim.lineStyle(1, 0xffb347, 0.1);
    perim.strokeCircle(CX, CY, 210);

    // Bunker & Workbench with ground shadows and beacon glow
    this.add.image(CX + 6, CY + 12, 'shadow').setDepth(9).setScale(3.2, 2.8).setAlpha(0.55);
    this.bunker = this.obstacleGroup.create(CX, CY, 'bunker').setDepth(10);
    this.bunker.body.setSize(174, 108).setOffset(8, 14);
    this.bunker.refreshBody();
    this.obstacleRects.push({ x: CX - 88, y: CY - 54, w: 176, h: 112 });
    this.coreGlow = this.add.image(CX, CY + 24, 'glow').setDepth(32).setScale(1.6).setTint(0x35e0ff).setAlpha(0.2).setBlendMode(Phaser.BlendModes.ADD);

    this.add.image(CX + 130, CY + 24, 'shadow').setDepth(9).setScale(1.15, 0.85).setAlpha(0.5);
    this.workbench = this.obstacleGroup.create(CX + 128, CY + 16, 'workbench').setDepth(10);
    this.workbench.body.setSize(58, 36);
    this.workbench.refreshBody();
    this.obstacleRects.push({ x: CX + 98, y: CY - 4, w: 60, h: 40 });

    // Streetlamps & Neons
    for (const [lx, ly] of [[CX - 160, CY - 90], [CX + 160, CY - 90], [CX - 160, CY + 110], [CX + 160, CY + 110], [580, 480], [1820, 480], [580, 1320], [1820, 1320]]) {
      this.add.image(lx + 2, ly + 22, 'shadow').setDepth(9).setScale(0.55, 0.4).setAlpha(0.45);
      this.add.image(lx, ly, 'lamp').setDepth(15);
      const g = this.add.image(lx, ly - 16, 'glow').setDepth(32).setScale(1.9).setTint(0xffdfa0).setAlpha(0.25).setBlendMode(Phaser.BlendModes.ADD);
      this.lamps.push(g);
    }

    // Skyscrapers around perimeter
    const skySpots = [
      [140, 160], [840, 150], [1560, 150], [2240, 170],
      [150, 900], [2240, 900], [160, 1640], [2240, 1640],
    ];
    for (let i = 0; i < skySpots.length; i++) {
      const [sx, sy] = skySpots[i];
      const key = 'sky' + (i % 3);
      const sp = this.obstacleGroup.create(sx, sy, key).setDepth(11);
      sp.body.setSize(sp.width - 14, sp.height - 40).setOffset(7, 36);
      sp.refreshBody();
      this.obstacleRects.push({ x: sx - sp.width / 2, y: sy - sp.height / 2 + 24, w: sp.width, h: sp.height - 24 });
      if (i % 2 === 0) {
        const neon = this.add.image(sx, sy + 20, 'neon' + (i % 4)).setDepth(12);
        this.neons.push(neon);
      }
    }

    // Lootable buildings & robot wrecks
    const lootedSet = new Set(this.run.lootedIds || []);
    const candidates = [
      // Houses
      [820, 560], [1560, 560], [820, 1240], [1560, 1240], [310, 620], [2080, 1180],
      // Factories
      [260, 260], [2120, 260], [260, 1520],
      // Military
      [2080, 1520], [1200, 210],
      // Markets
      [820, 240], [1580, 240], [820, 1560],
      // Hospitals
      [1580, 1560], [280, 1180],
      // Robot wrecks
      [680, 860], [1720, 860], [1160, 560], [1240, 1240], [540, 1080], [1860, 680],
    ];

    let idx = 0;
    const order = [];
    for (const [type, count] of Object.entries(LOOT_COUNTS)) {
      for (let i = 0; i < count; i++) order.push(type);
    }

    for (let i = 0; i < order.length && i < candidates.length; i++) {
      const type = order[i];
      const [bx, by] = candidates[i];
      const def = LOOT[type];
      const [bw, bh] = def.size;
      const id = `${type}_${idx++}`;

      const spr = this.obstacleGroup.create(bx, by, 'b_' + type).setDepth(10);
      spr.body.setSize(bw - 12, bh - 20).setOffset(6, 16);
      spr.refreshBody();
      this.obstacleRects.push({ x: bx - bw / 2, y: by - bh / 2 + 10, w: bw, h: bh - 10 });

      const looted = lootedSet.has(id);
      const marker = this.add.image(bx, by - bh / 2 - 12, 'marker').setDepth(26).setVisible(!looted);
      this.tweens.add({ targets: marker, y: marker.y - 6, duration: 750, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

      this.lootSites.push({ id, type, x: bx, y: by, w: bw, h: bh, looted, marker });
    }

    // Scattered ambient cars, craters, puddles, weeds, barriers, barrels, rubble
    for (let i = 0; i < 20; i++) {
      const cx = 140 + rnd() * (W - 280), cy = 140 + rnd() * (H - 280);
      if (dist(cx, cy, CX, CY) < 280) continue;
      if (this.pointInObstacle(cx, cy)) continue;
      if (i % 4 === 0) {
        const car = this.obstacleGroup.create(cx, cy, 'car' + (i % 4)).setDepth(9).setAngle((rnd() - 0.5) * 30);
        car.body.setSize(58, 28);
        car.refreshBody();
        this.obstacleRects.push({ x: cx - 32, y: cy - 16, w: 64, h: 32 });
      } else if (i % 4 === 1) {
        this.add.image(cx, cy, 'puddle').setDepth(2).setAngle(rnd() * 360).setAlpha(0.75);
      } else {
        this.add.image(cx, cy, i % 2 ? 'rubble' + (i % 4) : 'crater').setDepth(3);
      }
    }
    for (let i = 0; i < 26; i++) {
      const wx = 120 + rnd() * (W - 240), wy = 120 + rnd() * (H - 240);
      if (dist(wx, wy, CX, CY) < 220 || this.pointInObstacle(wx, wy)) continue;
      this.add.image(wx, wy, 'weeds').setDepth(2).setAngle(rnd() * 360).setAlpha(0.65);
    }
    for (let i = 0; i < 18; i++) {
      const bx = 200 + rnd() * (W - 400), by = 200 + rnd() * (H - 400);
      if (dist(bx, by, CX, CY) < 220 || this.pointInObstacle(bx, by)) continue;
      this.add.image(bx + 2, by + 6, 'shadow').setDepth(7).setScale(0.45, 0.35).setAlpha(0.45);
      this.add.image(bx, by, 'barrel').setDepth(8);
    }
    for (const [rx, ry, ang] of [[CX - 250, CY - 38, 90], [CX + 250, CY + 38, 90], [CX - 38, CY - 250, 0], [CX + 38, CY + 250, 0]]) {
      this.add.image(rx, ry, 'barrier').setDepth(8).setAngle(ang);
    }

    // Ambient atmospheric dust / ember particles (screen-anchored)
    this.motes = [];
    for (let i = 0; i < 24; i++) {
      const m = this.add.image(rnd() * this.scale.width, rnd() * this.scale.height, 'dust')
        .setScrollFactor(0).setDepth(34).setScale(0.5 + rnd() * 0.8).setAlpha(0.22 + rnd() * 0.25);
      this.motes.push({ s: m, vx: -10 - rnd() * 14, vy: -4 + rnd() * 8 });
    }
  }

  pointInObstacle(x, y) {
    for (const r of this.obstacleRects) {
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return true;
    }
    return false;
  }

  setupInput() {
    const kb = this.input.keyboard;
    this.keys = kb.addKeys({
      w: 'W', a: 'A', s: 'S', d: 'D',
      up: 'UP', down: 'DOWN', left: 'LEFT', right: 'RIGHT',
      shift: 'SHIFT', space: 'SPACE', e: 'E', r: 'R',
      i: 'I', b: 'B', f: 'F', q: 'Q', esc: 'ESC',
      one: 'ONE', two: 'TWO', three: 'THREE', four: 'FOUR', five: 'FIVE', six: 'SIX',
    });

    kb.on('keydown-I', () => { if (!this.pausedManual) this.toggleInventory(); });
    kb.on('keydown-B', () => { if (!this.pausedManual && !this.invUI.open) this.toggleBuild(); });
    kb.on('keydown-ESC', () => this.onEsc());
    kb.on('keydown-F', () => { if (!this.isModalOrPaused()) this.useFood(); });
    kb.on('keydown-Q', () => { if (!this.isModalOrPaused()) this.useMedkit(); });
    kb.on('keydown-R', () => {
      if (this.isModalOrPaused()) return;
      if (this.buildMenu.open) {
        this.buildings.rot = (this.buildings.rot + 90) % 360;
        S.sound.play('ui');
        this.buildMenu.refresh();
      } else {
        this.inv.startReload(this.time.now);
      }
    });

    const numKeys = ['ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX'];
    numKeys.forEach((k, idx) => {
      kb.on('keydown-' + k, () => {
        if (!this.isModalOrPaused()) this.inv.equipSlot(idx);
      });
    });

    this.input.on('pointerdown', (ptr) => {
      S.sound.unlock();
      if (ptr.event?.target && ptr.event.target.tagName !== 'CANVAS') return;
      if (this.isModalOrPaused()) return;
      if (this.buildMenu.open) {
        const wp = this.cameras.main.getWorldPoint(ptr.x, ptr.y);
        if (this.buildings.activeType) {
          const placed = this.buildings.place(this.buildings.activeType, wp.x, wp.y);
          if (placed) this.buildMenu.refresh();
        } else {
          this.buildings.selected = this.buildings.getAt(wp.x, wp.y);
          this.buildMenu.refreshSelected();
        }
        return;
      }
      if (!S.touch && ptr.leftButtonDown()) this._pointerDown = true;
    });
    this.input.on('pointerup', () => { this._pointerDown = false; });
  }

  onEsc() {
    if (this.invUI.open) { this.invUI.close(); return; }
    if (this.buildMenu.open) { this.buildMenu.close(); return; }
    this.togglePause();
  }

  isModalOrPaused() {
    return this.pausedManual || this.pausedModal || this.ended;
  }

  setModalPaused(flag) {
    this.pausedModal = flag;
    if (this.physics && this.physics.world) {
      this.physics.world.isPaused = flag || this.pausedManual;
    }
    if (flag && this.player?.sprite?.body) this.player.sprite.setVelocity(0, 0);
  }

  toggleInventory(tab = null) {
    if (this.buildMenu.open) this.buildMenu.close();
    this.invUI.toggle(tab);
  }

  toggleBuild() {
    if (this.invUI.open) this.invUI.close();
    this.buildMenu.toggle();
  }

  useFood() {
    if (this.inv.useFood(this.player)) {
      this.floatText(this.player.x, this.player.y - 24, `+${CFG.PLAYER.foodValue} HUNGER`, '#ffb347');
    } else {
      S.sound.play('deny');
    }
  }

  useMedkit() {
    if (this.inv.useMedkit(this.player)) {
      this.floatText(this.player.x, this.player.y - 24, `+${CFG.PLAYER.medValue} HP`, '#58e08a');
    } else {
      S.sound.play('deny');
    }
  }

  togglePause(forceState = null) {
    if (this.ended) return;
    const next = forceState != null ? forceState : !this.pausedManual;
    if (next === this.pausedManual) return;
    this.pausedManual = next;
    this.physics.world.isPaused = this.pausedManual || this.pausedModal;
    if (this.pausedManual) {
      SaveSystem.saveRun(this.run.mode, this.exportRunState());
      Crazy.gameplayStop();
      this.showPauseModal();
    } else {
      this.pauseOv?.remove();
      this.pauseOv = null;
      Crazy.gameplayStart();
    }
  }

  showPauseModal() {
    this.pauseOv?.remove();
    const close = () => this.togglePause(false);
    const panel = h('div', { class: 'panel narrow' }, [
      h('header', {}, [h('h2', { text: t('pausedTitle') }), h('button', { class: 'x', text: '×', onClick: close })]),
      h('div', { class: 'body' }, [
        h('p', { class: 'muted', text: `${this.cycle.phase === 'night' ? t('nightN', { n: this.cycle.night }) : t('dayN', { n: this.cycle.night })} • ${t('robotsDestroyed')}: ${this.run.kills}` }),
        h('h3', { class: 'sec', text: t('shelterUpgrades') }),
        h('p', { class: 'muted', text: t('availTp', { tp: this.run.techPoints }) }),
        buildUpgradeGrid(this.run, this.crafting, () => {
          this.player.syncStatsFromUpgrades();
          this.showPauseModal();
        }),
      ]),
      h('footer', {}, [
        btn(t('saveMenu'), () => {
          SaveSystem.saveRun(this.run.mode, this.exportRunState());
          Crazy.gameplayStop();
          this.scene.start('MenuScene');
        }, 'small'),
        btn(t('resume'), close, 'primary'),
      ]),
    ]);
    this.pauseOv = h('div', { class: 'overlay' }, [panel]);
    uiRoot().appendChild(this.pauseOv);
  }

  update(_, delta) {
    if (this.ended || this.pausedManual || this.pausedModal) return;
    const dt = Math.min(0.05, delta / 1000);
    const now = this.time.now;

    this._playAccum += dt;
    if (this._playAccum >= 5) {
      S.meta.stats.playSeconds = (S.meta.stats.playSeconds || 0) + Math.floor(this._playAccum);
      this._playAccum %= 1;
    }

    // Periodic autosave during daytime so tab close/refresh preserves progress
    if (this.cycle.phase === 'day') {
      this._autoSaveTimer += dt;
      if (this._autoSaveTimer >= 15) {
        this._autoSaveTimer = 0;
        SaveSystem.saveRun(this.run.mode, this.exportRunState());
      }
    }

    // Gather player input
    const k = this.keys;
    const ti = this.hud.touchInput;
    let mx = (k.d.isDown || k.right.isDown ? 1 : 0) - (k.a.isDown || k.left.isDown ? 1 : 0) + ti.moveX;
    let my = (k.s.isDown || k.down.isDown ? 1 : 0) - (k.w.isDown || k.up.isDown ? 1 : 0) + ti.moveY;
    const ptr = this.input.activePointer;
    const wp = this.cameras.main.getWorldPoint(ptr.x, ptr.y);

    const input = {
      moveX: mx,
      moveY: my,
      sprint: k.shift.isDown || ti.sprint,
      attack: (k.space.isDown || this._pointerDown || ti.attack) && !this.buildMenu.open,
      hasPointerAim: !S.touch,
      aimX: wp.x,
      aimY: wp.y,
    };

    this.player.update(dt, now, input);
    this.cycle.update(dt);
    this.buildings.update(dt, now);
    this.enemyAI.update(dt, now);

    if (this.buildMenu.open) {
      this.buildings.updatePreview(wp.x, wp.y);
    } else {
      this.buildings.updatePreview(-9999, -9999);
    }

    this.handleInteractions(dt, k.e.isDown || ti.interact);
    this.updateAtmosphere(dt);
    this.hud.update(now);
  }

  handleInteractions(dt, holdingInteract) {
    const p = this.player;
    if (!p || !p.alive) return;

    // 1. Check nearby unlooted site
    let nearSite = null, bestD = 96;
    for (const loc of this.lootSites) {
      if (loc.looted) continue;
      const d = dist(p.x, p.y, loc.x, loc.y);
      if (d < Math.max(loc.w, loc.h) * 0.65 + 34 && d < bestD + 60) {
        bestD = d;
        nearSite = loc;
      }
    }

    if (nearSite) {
      const locName = tLoot(nearSite.type);
      if (holdingInteract) {
        if (this._scavengeTarget !== nearSite) {
          this._scavengeTarget = nearSite;
          this._scavengeProg = 0;
        }
        this._scavengeProg += dt / 0.55;
        this.hud.setPrompt(t('promptSearching', { name: locName }), this._scavengeProg);
        if (this._scavengeProg >= 1) {
          this._scavengeProg = 0;
          this._scavengeTarget = null;
          this.dayCtrl.scavenge(nearSite);
        }
      } else {
        this._scavengeProg = 0;
        this.hud.setPrompt(t('promptSearch', { name: locName }), 0);
      }
      return;
    }

    // 2. Check Workbench
    if (this.workbench && dist(p.x, p.y, this.workbench.x, this.workbench.y) < 70) {
      this.hud.setPrompt(t('promptBench'), 0);
      if (holdingInteract && !this._interactLatch) {
        this._interactLatch = true;
        this.toggleInventory('craft');
      }
      if (!holdingInteract) this._interactLatch = false;
      return;
    }

    // 3. Check Shelter Core repair
    if (dist(p.x, p.y, CFG.CORE.x, CFG.CORE.y) < 125 && this.coreHp < this.coreMaxHp) {
      this.hud.setPrompt(t('promptCore'), 0);
      if (holdingInteract && !this._interactLatch) {
        this._interactLatch = true;
        if (this.resources.spend({ metal: 5 })) {
          this.coreHp = Math.min(this.coreMaxHp, this.coreHp + 120);
          S.sound.play('build');
          this.floatText(CFG.CORE.x, CFG.CORE.y - 40, '+120 CORE HP', '#58e08a');
        } else {
          S.sound.play('deny');
          this.notify(t('needMetalCore'), 'red');
        }
      }
      if (!holdingInteract) this._interactLatch = false;
      return;
    }

    this._interactLatch = false;
    this._scavengeProg = 0;
    this.hud.setPrompt(null, 0);
  }

  updateAtmosphere(dt = 0.016) {
    const denseFog = this.cycle.phase === 'night' && this.enemyAI.activeMod === 'fog';
    const atm = this.cycle.getAtmosphere(denseFog);
    this.darkOverlay.setFillStyle(0x050818, atm.darkness);
    this.tintOverlay.setFillStyle(atm.tint, atm.tintAlpha);
    this.fogOverlay.setAlpha(denseFog ? 0.28 : 0);

    const isNight = this.cycle.phase === 'night' || this.cycle.warned;
    for (let i = 0; i < this.lamps.length; i++) {
      const flicker = Math.sin(this.time.now * 0.008 + i * 2.1) > -0.88 ? 1 : 0.45;
      this.lamps[i].setAlpha((isNight ? 0.3 : 0.04) * flicker);
    }
    if (this.coreGlow) {
      this.coreGlow.setAlpha((isNight ? 0.26 : 0.08) + Math.sin(this.time.now * 0.004) * 0.05);
    }
    for (let i = 0; i < this.neons.length; i++) {
      this.neons[i].setAlpha(Math.sin(this.time.now * 0.01 + i) > -0.75 ? 1 : 0.35);
    }
    if (this.motes) {
      const showMotes = !S.settings.lowfx;
      const w = this.scale.width, h = this.scale.height;
      const moteTint = isNight ? 0x6ba6ff : 0xffcfa0;
      for (const m of this.motes) {
        m.s.setVisible(showMotes);
        if (!showMotes) continue;
        m.s.setTint(moteTint);
        m.s.x += m.vx * dt;
        m.s.y += m.vy * dt;
        if (m.s.x < -10) m.s.x = w + 10;
        if (m.s.y < -10) m.s.y = h + 10;
        if (m.s.y > h + 10) m.s.y = -10;
      }
    }
  }

  damageCore(amount) {
    if (this.ended) return;
    this.coreHp = Math.max(0, this.coreHp - amount);
    if (this.coreHp <= 0) {
      S.sound.play('explode');
      this.finishToGameOver(false, t('breachReason'));
    }
  }

  onPlayerDied() {
    if (this.ended) return;
    this.time.delayedCall(1200, () => {
      if (!this.ended) this.finishToGameOver(false, t('fallReason'));
    });
  }

  triggerVictory() {
    SaveSystem.clearRun(this.run.mode);
    this.finishToGameOver(true, t('primeVictoryReason'));
  }

  finishToGameOver(victory, reason) {
    if (this.ended) return;
    this.ended = true;
    Crazy.gameplayStop();
    if (!victory) {
      S.meta.stats.deaths = (S.meta.stats.deaths || 0) + 1;
      SaveSystem.clearRun(this.run.mode);
    }
    if (this.run.mode === 'endless' && this.run.kills > (S.meta.best.endlessKills || 0)) {
      S.meta.best.endlessKills = this.run.kills;
    }
    S.saveMeta();
    this.scene.start('GameOverScene', {
      victory,
      reason,
      night: this.cycle.night,
      kills: this.run.kills,
      mode: this.run.mode,
      collected: this.resources.totalCollected,
    });
  }

  exportRunState(resetDayTimer = false) {
    const invData = this.inv.serialize();
    const isDay = this.cycle.phase === 'day';
    return {
      ...this.run,
      night: this.run.night,
      phase: 'day',
      timeLeft: resetDayTimer ? null : (isDay ? Math.max(8, Math.round(this.cycle.timeLeft)) : 12),
      coreHp: Math.round(this.coreHp),
      hp: Math.round(this.player ? this.player.hp : CFG.PLAYER.hp),
      hunger: Math.round(this.player ? this.player.hunger : CFG.PLAYER.hunger),
      res: this.resources.serialize(),
      weapons: invData.weapons,
      equipped: invData.equipped,
      mags: invData.mags,
      structs: this.buildings.serialize(),
      totalCollected: this.resources.totalCollected,
      lootedIds: this.lootSites.filter((l) => l.looted).map((l) => l.id),
      nexusMemory: this.enemyAI.serializeMemory(),
    };
  }

  // Visual FX helpers
  spawnSparks(x, y, count = 6, tint = 0xffd36a) {
    if (S.settings.lowfx) count = Math.min(3, count);
    for (let i = 0; i < count; i++) {
      const sp = this.add.image(x, y, 'spark').setDepth(28).setTint(tint).setScale(0.7 + Math.random() * 0.6);
      const a = Math.random() * Math.PI * 2;
      const spd = 40 + Math.random() * 90;
      this.tweens.add({
        targets: sp,
        x: x + Math.cos(a) * spd * 0.25,
        y: y + Math.sin(a) * spd * 0.25,
        alpha: 0,
        scale: 0.1,
        duration: 240 + Math.random() * 140,
        onComplete: () => sp.destroy(),
      });
    }
  }

  spawnDust(x, y) {
    const d = this.add.image(x + (Math.random() - 0.5) * 6, y, 'smoke').setDepth(14).setScale(0.24).setAlpha(0.35).setTint(0xa0a8c0);
    this.tweens.add({ targets: d, y: y - 6, scale: 0.45, alpha: 0, duration: 360, onComplete: () => d.destroy() });
  }

  spawnSmoke(x, y, scale = 0.6) {
    const sm = this.add.image(x + (Math.random() - 0.5) * 8, y, 'smoke').setDepth(27).setScale(scale * 0.7).setAlpha(0.5);
    this.tweens.add({ targets: sm, y: y - 18, scale: scale * 1.4, alpha: 0, duration: 520, onComplete: () => sm.destroy() });
  }

  spawnMuzzleFlash(x, y, tint = 0xffd36a, ejectCasing = false) {
    const fl = this.add.image(x, y, 'glow').setDepth(32).setScale(0.52).setTint(tint).setAlpha(0.85).setBlendMode(Phaser.BlendModes.ADD);
    this.tweens.add({ targets: fl, scale: 0.15, alpha: 0, duration: 65, onComplete: () => fl.destroy() });
    this.spawnSparks(x, y, 3, tint);
    if (ejectCasing) {
      const c = this.add.image(x, y, 'casing').setDepth(14).setRotation(Math.random() * 6);
      const a = Math.random() * 6.28;
      this.tweens.add({
        targets: c, x: x + Math.cos(a) * 18, y: y + Math.sin(a) * 18, angle: 260, duration: 280,
        onComplete: () => this.tweens.add({ targets: c, alpha: 0, delay: 2000, duration: 500, onComplete: () => c.destroy() }),
      });
    }
  }

  spawnLightning(x1, y1, x2, y2) {
    const g = this.add.graphics().setDepth(29);
    g.lineStyle(2.5, 0x9ff6ff, 0.95);
    g.beginPath(); g.moveTo(x1, y1);
    const mx = (x1 + x2) / 2 + (Math.random() - 0.5) * 16;
    const my = (y1 + y2) / 2 + (Math.random() - 0.5) * 16;
    g.lineTo(mx, my); g.lineTo(x2, y2); g.strokePath();
    this.time.delayedCall(90, () => { if (g.scene) g.destroy(); });
  }

  spawnScannerPulse(x, y, radius = 150) {
    if (S.settings.lowfx) return;
    const ring = this.add.image(x, y, 'ring').setDepth(25).setTint(0xff3b4e).setScale(0.18).setAlpha(0.65);
    this.tweens.add({ targets: ring, scale: radius / 58, alpha: 0, duration: 520, onComplete: () => ring.destroy() });
  }

  spawnRobotDeath(x, y, radius = 12, isHeavy = false) {
    const sc = this.add.image(x, y, 'scorch').setDepth(3).setScale(clamp(radius / 20, 0.5, 1.4)).setAlpha(0.6);
    this.tweens.add({ targets: sc, alpha: 0, delay: 9000, duration: 2500, onComplete: () => sc.destroy() });
    this.spawnSparks(x, y, isHeavy ? 16 : 10, 0xff9a4a);
    this.spawnSmoke(x, y, isHeavy ? 1.2 : 0.75);
    if (!S.settings.lowfx) {
      const pieces = isHeavy ? 7 : 4;
      for (let i = 0; i < pieces; i++) {
        const db = this.add.image(x, y, 'debris').setDepth(27).setRotation(Math.random() * 6);
        const a = Math.random() * Math.PI * 2;
        const d = 16 + Math.random() * 28;
        this.tweens.add({
          targets: db, x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, angle: 360 * (Math.random() - 0.5),
          alpha: 0, duration: 420 + Math.random() * 220, onComplete: () => db.destroy(),
        });
      }
    }
    if (isHeavy) {
      const ring = this.add.image(x, y, 'ring').setDepth(29).setTint(0xff9a4a).setScale(0.2);
      this.tweens.add({ targets: ring, scale: 1.1, alpha: 0, duration: 300, onComplete: () => ring.destroy() });
    }
  }

  explode(x, y, radius = 90) {
    S.sound.play('explode', 0.85);
    const sc = this.add.image(x, y, 'scorch').setDepth(3).setScale(radius / 38).setAlpha(0.75);
    this.tweens.add({ targets: sc, alpha: 0, delay: 12000, duration: 3000, onComplete: () => sc.destroy() });
    const ring = this.add.image(x, y, 'ring').setDepth(29).setTint(0xff9a4a).setScale(0.2);
    this.tweens.add({ targets: ring, scale: radius / 55, alpha: 0, duration: 360, onComplete: () => ring.destroy() });
    this.spawnSmoke(x, y, radius / 45);
    this.spawnSparks(x, y, 16, 0xff5a2a);
    if (S.settings.shake) this.cameras.main.shake(180, 0.008);
  }

  floatText(x, y, text, color = '#ffffff') {
    const t = this.add.text(x, y, text, {
      fontFamily: '"Segoe UI", sans-serif',
      fontSize: '13px',
      fontStyle: 'bold',
      color,
      stroke: '#000000',
      strokeThickness: 3,
    }).setOrigin(0.5).setDepth(35);
    this.tweens.add({
      targets: t,
      y: y - 28,
      alpha: 0,
      duration: 850,
      onComplete: () => t.destroy(),
    });
  }

  banner(text, color = 'amber', sub = '') {
    this.hud?.showBanner(text, color, sub);
  }

  notify(text, kind = 'info') {
    this.hud?.addToast(text, kind);
  }

  onResize(size) {
    const cx = size.width / 2, cy = size.height / 2;
    const sw = size.width + 40, sh = size.height + 40;
    for (const r of [this.darkOverlay, this.tintOverlay, this.fogOverlay]) {
      if (r) r.setPosition(cx, cy).setSize(sw, sh);
    }
    if (this.vignette) {
      this.vignette.setPosition(cx, cy).setDisplaySize(size.width, size.height);
    }
  }

  cleanup() {
    this.scale.off('resize', this.onResize, this);
    this.hud?.destroy();
    this.invUI?.close();
    this.buildMenu?.close();
    this.pauseOv?.remove();
    this.player?.destroy();
    clearUI();
  }
}
