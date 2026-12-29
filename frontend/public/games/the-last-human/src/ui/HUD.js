// Gameplay HUD: vitals, resources, day/night clock, minimap, weapon slots, banners, toasts, and touch controls
import { CFG, MODS, RES_KEYS, WEAPON_ORDER } from '../config.js';
import { ICONS } from '../art.js';
import { clamp, fmtTime } from '../utils.js';
import { S } from '../systems/Services.js';
import { t, tRes, tWep } from '../systems/I18n.js';
import { h, iconImg, uiRoot } from './UI.js';

export class HUD {
  constructor(scene) {
    this.scene = scene;
    this.root = h('div', { class: 'hud' });
    uiRoot().appendChild(this.root);

    // Vitals + Resources (top-left)
    this.hpBar = h('i'); this.hpTxt = h('span', { text: 'HP 100/100' });
    this.hgBar = h('i'); this.hgTxt = h('span', { text: 'HUNGER 100%' });
    this.stBar = h('i'); this.stTxt = h('span', { text: 'STAMINA 100' });
    this.hpBox = h('div', { class: 'bar hp' }, [this.hpBar, this.hpTxt]);
    this.hgBox = h('div', { class: 'bar hg' }, [this.hgBar, this.hgTxt]);
    this.stBox = h('div', { class: 'bar st' }, [this.stBar, this.stTxt]);

    this.resRow = h('div', { class: 'resrow' });
    this.resEls = {};
    this._lastRes = {};
    for (const k of RES_KEYS) {
      const num = h('b', { text: '0' });
      const chip = h('div', { class: 'res', title: tRes(k) }, [iconImg('ic_' + k), num]);
      this.resEls[k] = { chip, num };
      this.resRow.appendChild(chip);
    }

    // Shelter Core bar
    this.coreBar = h('i'); this.coreTxt = h('span', { text: `${t('shelter')} 900` });
    this.coreBox = h('div', { class: 'bar core', style: 'margin-top:2px' }, [this.coreBar, this.coreTxt]);

    this.vitals = h('div', { class: 'vitals' }, [this.hpBox, this.hgBox, this.stBox, this.coreBox, this.resRow]);
    this.root.appendChild(this.vitals);

    // Status chips (night modifier / EMP / hunger / actions)
    this.statusChips = h('div', { class: 'statuschips' });
    this.root.appendChild(this.statusChips);

    // Day/Night Timer (top-center pill)
    this.timerLbl = h('div', { class: 'lbl', text: t('dayN', { n: 1 }) });
    this.timerVal = h('div', { class: 'time', text: '05:00' });
    this.timerProg = h('i');
    this.skipBtn = h('button', {
      class: 'btn small cyan',
      style: 'pointer-events:auto;font-size:10px;padding:5px 10px;border-radius:999px',
      text: t('skipBtn'),
      onClick: (e) => { e.stopPropagation(); S.sound.play('ui'); this.scene.cycle.skipDay(); },
    });
    this.timerBox = h('div', { class: 'timerbox day' }, [
      h('div', { class: 'tmeta' }, [
        this.timerLbl,
        this.timerVal,
        h('div', { class: 'pbar' }, [this.timerProg]),
      ]),
      this.skipBtn,
    ]);
    this.root.appendChild(this.timerBox);

    // Boss Bar & Enemy Warning
    this.bossName = h('div', { class: 'bn', text: 'NEXUS GUARDIAN' });
    this.bossFill = h('i');
    this.bossBar = h('div', { class: 'bossbar hidden' }, [this.bossName, h('div', { class: 'bb' }, [this.bossFill])]);
    this.enemyWarn = h('div', { class: 'enemywarn hidden', text: 'HOSTILES INCOMING' });
    this.root.appendChild(this.bossBar);
    this.root.appendChild(this.enemyWarn);

    // Minimap (top-right)
    this.mapCanvas = document.createElement('canvas');
    this.mapCanvas.width = 160;
    this.mapCanvas.height = 120;
    this.mapCtx = this.mapCanvas.getContext('2d');
    this.minimapBox = h('div', { class: 'minimap' }, [this.mapCanvas]);
    this.root.appendChild(this.minimapBox);

    // Desktop quick-action dock (bottom-left)
    this.quickBar = h('div', { class: 'quickdock' }, [
      this._qBtn('I', t('bag'), () => this.scene.toggleInventory()),
      this._qBtn('B', t('build'), () => this.scene.toggleBuild()),
      this._qBtn('F', t('eat'), () => this.scene.useFood()),
      this._qBtn('Q', t('heal'), () => this.scene.useMedkit()),
      this._qBtn('ESC', t('pause'), () => this.scene.togglePause()),
    ]);
    this.root.appendChild(this.quickBar);

    // Weapon Box (bottom-right)
    this.wIcon = h('img', { class: 'wicon', src: ICONS.w_pipe || '', alt: '' });
    this.wName = h('div', { class: 'wn', text: 'Metal Pipe' });
    this.wAmmo = h('div', { class: 'wa', text: 'MELEE' });
    this.wReload = h('i');
    this.wSlots = h('div', { class: 'slots' });
    this.slotEls = [];
    for (let i = 0; i < WEAPON_ORDER.length; i++) {
      const b = h('b', {
        text: String(i + 1),
        style: 'pointer-events:auto;cursor:pointer',
        onClick: (e) => { e.stopPropagation(); this.scene.inv.equipSlot(i); },
      });
      this.slotEls.push(b);
      this.wSlots.appendChild(b);
    }
    this.weaponBox = h('div', { class: 'weaponbox' }, [
      h('div', { class: 'row sp', style: 'justify-content:flex-end;gap:8px' }, [this.wIcon, this.wName]),
      this.wAmmo,
      h('div', { class: 'rl' }, [this.wReload]),
      this.wSlots,
    ]);
    this.root.appendChild(this.weaponBox);

    // Interaction Prompt
    this.promptTxt = h('div', { text: '' });
    this.promptBar = h('div', { class: 'prog' });
    this.promptBox = h('div', { class: 'prompt hidden' }, [this.promptTxt, this.promptBar]);
    this.root.appendChild(this.promptBox);

    // Banners & Toasts
    this.bannerBox = h('div', { class: 'banner hidden' });
    this.toastsBox = h('div', { class: 'toasts' });
    this.root.appendChild(this.bannerBox);
    this.root.appendChild(this.toastsBox);

    // Touch Controls (mobile/tablet)
    this.touchInput = { moveX: 0, moveY: 0, attack: false, sprint: false, interact: false };
    this.touchEl = null;
    this._lastChipsKey = '';
    this._mapTick = 0;
    if (S.touch) {
      document.body.classList.add('touch');
      this.quickBar.classList.add('hidden');
      this.buildTouchControls();
    } else {
      document.body.classList.remove('touch');
    }
  }

  _qBtn(key, label, fn) {
    return h('button', {
      class: 'qbtn',
      onClick: (e) => { e.stopPropagation(); S.sound.unlock(); fn(); },
    }, [h('em', { text: key }), label]);
  }

  buildTouchControls() {
    const ti = this.touchInput;
    const knob = h('div', { class: 'knob' });
    const joy = h('div', { class: 'joy' }, [knob]);

    let joyId = null;
    const updateJoy = (t) => {
      const r = joy.getBoundingClientRect();
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      const maxR = r.width * 0.42;
      let dx = t.clientX - cx, dy = t.clientY - cy;
      const d = Math.hypot(dx, dy);
      if (d > maxR) { dx = (dx / d) * maxR; dy = (dy / d) * maxR; }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      ti.moveX = dx / maxR;
      ti.moveY = dy / maxR;
    };
    joy.addEventListener('touchstart', (e) => {
      e.preventDefault();
      if (joyId == null && e.changedTouches[0]) {
        joyId = e.changedTouches[0].identifier;
        updateJoy(e.changedTouches[0]);
      }
    }, { passive: false });
    joy.addEventListener('touchmove', (e) => {
      e.preventDefault();
      for (const t of e.changedTouches) if (t.identifier === joyId) updateJoy(t);
    }, { passive: false });
    const resetJoy = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === joyId) {
          joyId = null;
          knob.style.transform = '';
          ti.moveX = 0; ti.moveY = 0;
        }
      }
    };
    joy.addEventListener('touchend', resetJoy);
    joy.addEventListener('touchcancel', resetJoy);

    const holdBtn = (cls, label, prop, onTap = null) => {
      const b = h('div', { class: `tbtn ${cls}`, text: label });
      b.addEventListener('touchstart', (e) => {
        e.preventDefault(); S.sound.unlock();
        b.classList.add('on');
        if (prop) ti[prop] = true;
        if (onTap) onTap();
      }, { passive: false });
      const up = (e) => { e.preventDefault(); b.classList.remove('on'); if (prop) ti[prop] = false; };
      b.addEventListener('touchend', up, { passive: false });
      b.addEventListener('touchcancel', up, { passive: false });
      return b;
    };

    this.touchEl = h('div', { class: 'touch-ui' }, [
      joy,
      holdBtn('atk', 'ATK', 'attack'),
      holdBtn('act', 'USE', 'interact'),
      holdBtn('spr', 'RUN', 'sprint'),
      holdBtn('rld', 'RLD', null, () => this.scene.inv.startReload(this.scene.time.now)),
      holdBtn('bld', 'BLD', null, () => this.scene.toggleBuild()),
      holdBtn('swp', 'WPN', null, () => this.scene.inv.cycle(1)),
      holdBtn('eat', 'INV', null, () => this.scene.toggleInventory()),
      holdBtn('pse', 'II', null, () => this.scene.togglePause()),
    ]);
    uiRoot().appendChild(this.touchEl);
  }

  showBanner(text, color = 'amber', sub = '') {
    this.bannerBox.className = `banner ${color}`;
    this.bannerBox.innerHTML = '';
    this.bannerBox.appendChild(document.createTextNode(text));
    if (sub) this.bannerBox.appendChild(h('small', { text: sub }));
    clearTimeout(this._bannerT);
    this._bannerT = setTimeout(() => {
      if (this.bannerBox) this.bannerBox.classList.add('hidden');
    }, 3600);
  }

  addToast(text, kind = 'info') {
    const t = h('div', { class: `toast ${kind === 'ach' ? 'ach' : ''}`, text });
    this.toastsBox.appendChild(t);
    setTimeout(() => t.remove(), 3500);
  }

  setPrompt(text, progress = 0) {
    if (!text) {
      this.promptBox.classList.add('hidden');
      return;
    }
    this.promptBox.classList.remove('hidden');
    this.promptTxt.textContent = text;
    this.promptBar.style.width = `${Math.round(clamp(progress, 0, 1) * 100)}%`;
  }

  update(now) {
    const s = this.scene;
    const p = s.player;
    const cap = s.resources.getCap();

    if (p) {
      this.hpBar.style.width = `${clamp((p.hp / p.maxHp) * 100, 0, 100)}%`;
      this.hpTxt.textContent = `${t('hp')} ${Math.ceil(p.hp)}/${p.maxHp}`;
      this.hpBox.classList.toggle('low', p.hp <= 28);

      this.hgBar.style.width = `${clamp((p.hunger / p.maxHunger) * 100, 0, 100)}%`;
      this.hgTxt.textContent = `${t('hunger')} ${Math.ceil(p.hunger)}%`;
      this.hgBox.classList.toggle('low', p.hunger <= 20);

      this.stBar.style.width = `${clamp((p.stamina / p.maxStamina) * 100, 0, 100)}%`;
      this.stTxt.textContent = `${t('stamina')} ${Math.ceil(p.stamina)}`;
    }

    this.coreBar.style.width = `${clamp((s.coreHp / s.coreMaxHp) * 100, 0, 100)}%`;
    this.coreTxt.textContent = `${t('shelter')} ${Math.ceil(s.coreHp)}/${s.coreMaxHp}`;
    this.coreBox.classList.toggle('low', s.coreHp < s.coreMaxHp * 0.3);

    for (const k of RES_KEYS) {
      const val = s.resources.get(k);
      const el = this.resEls[k];
      if (this._lastRes[k] !== val) {
        if (this._lastRes[k] != null && val > this._lastRes[k]) {
          el.chip.classList.remove('flash');
          void el.chip.offsetWidth;
          el.chip.classList.add('flash');
        }
        this._lastRes[k] = val;
        el.num.textContent = String(val);
      }
      el.chip.classList.toggle('full', val >= cap);
      el.chip.classList.toggle('empty', val <= 0);
    }

    // Timer
    const cyc = s.cycle;
    const isNight = cyc.phase === 'night';
    this.timerBox.className = `timerbox ${isNight ? 'night' : cyc.warned ? 'warn' : 'day'}`;
    this.timerLbl.textContent = isNight ? t('nightN', { n: cyc.night }) : t('dayN', { n: cyc.night });
    this.timerVal.textContent = fmtTime(cyc.timeLeft);
    this.timerProg.style.width = `${Math.round(cyc.progress() * 100)}%`;
    this.skipBtn.classList.toggle('hidden', isNight);

    // Status chips (update DOM only when changed)
    const chips = [];
    const mod = MODS[s.enemyAI.activeMod];
    const strat = s.enemyAI.getStrategy(cyc.night);
    if (isNight && mod?.label) chips.push({ text: mod.label, cls: '' });
    if (isNight && strat.tier > 0) chips.push({ text: `NEXUS: ${strat.name}`, cls: '' });
    if (isNight && s.enemyAI.antiBarricadeActive) chips.push({ text: 'ADAPT: ANTI-BARRICADE', cls: '' });
    if (isNight && s.enemyAI.searchActive) chips.push({ text: 'ADAPT: SEARCH SWEEP', cls: '' });
    if (s.buildings.isEmpActive(now)) chips.push({ text: t('empBlackout'), cls: '' });
    if (s.run.techPoints > 0) chips.push({ text: t('techPts', { n: s.run.techPoints }), cls: 'c' });
    const chipsKey = chips.map((c) => c.text).join('|');
    if (chipsKey !== this._lastChipsKey) {
      this._lastChipsKey = chipsKey;
      this.statusChips.innerHTML = '';
      for (const c of chips) this.statusChips.appendChild(h('div', { class: `chip ${c.cls}`, text: c.text }));
    }

    // Weapon box
    const w = s.inv.current();
    if (this.wIcon && ICONS['w_' + s.inv.equipped]) this.wIcon.src = ICONS['w_' + s.inv.equipped];
    this.wName.textContent = tWep(s.inv.equipped);
    this.wAmmo.textContent = w.mag ? (s.inv.reloading ? t('reloading') : `${s.inv.ammo()} / ${w.mag}`) : t('melee');
    this.wReload.style.width = s.inv.reloading ? `${Math.round(s.inv.reloadProgress(now) * 100)}%` : '0%';
    for (let i = 0; i < WEAPON_ORDER.length; i++) {
      const id = WEAPON_ORDER[i];
      const b = this.slotEls[i];
      b.className = s.inv.equipped === id ? 'on' : s.inv.has(id) ? '' : 'lock';
    }

    // Boss bar & Enemy count warning
    const boss = s.enemyAI.getActiveBoss();
    if (boss) {
      this.bossBar.classList.remove('hidden');
      this.bossName.textContent = boss.name;
      this.bossFill.style.width = `${clamp((boss.hp / boss.maxHp) * 100, 0, 100)}%`;
    } else {
      this.bossBar.classList.add('hidden');
    }

    const hostiles = s.enemyAI.enemies.length;
    if (isNight && hostiles > 0) {
      this.enemyWarn.classList.remove('hidden');
      this.enemyWarn.textContent = hostiles === 1 ? t('hostileActive', { n: hostiles }) : t('hostilesActive', { n: hostiles });
    } else {
      this.enemyWarn.classList.add('hidden');
    }

    // Minimap (throttled to ~20Hz for mobile performance)
    this.minimapBox.classList.toggle('hidden', !S.settings.minimap);
    if (S.settings.minimap && (this._mapTick++ % 3 === 0)) this.drawMinimap(now);
  }

  drawMinimap(now) {
    const ctx = this.mapCtx;
    const mw = this.mapCanvas.width, mh = this.mapCanvas.height;
    const sx = mw / CFG.WORLD_W, sy = mh / CFG.WORLD_H;
    const s = this.scene;

    ctx.fillStyle = '#070a14';
    ctx.fillRect(0, 0, mw, mh);

    // Subtle radar grid & build radius ring
    ctx.strokeStyle = 'rgba(53,224,255,0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(mw / 2, 0); ctx.lineTo(mw / 2, mh);
    ctx.moveTo(0, mh / 2); ctx.lineTo(mw, mh / 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(53,224,255,0.16)';
    ctx.beginPath();
    ctx.ellipse(CFG.CORE.x * sx, CFG.CORE.y * sy, CFG.BUILD_RADIUS * sx, CFG.BUILD_RADIUS * sy, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Loot sites
    for (const loc of s.lootSites) {
      ctx.fillStyle = loc.looted ? '#29324a' : '#ffb347';
      ctx.fillRect(loc.x * sx - 2, loc.y * sy - 2, 4, 4);
    }

    // Shelter Core
    ctx.fillStyle = '#35e0ff';
    ctx.fillRect(CFG.CORE.x * sx - 3, CFG.CORE.y * sy - 3, 6, 6);

    // Structures
    for (const st of s.buildings.list) {
      ctx.fillStyle = st.type === 'turret' ? '#58e08a' : '#6c7a9c';
      ctx.fillRect(st.x * sx - 1, st.y * sy - 1, 2, 2);
    }

    // Enemies
    for (const e of s.enemyAI.enemies) {
      if (!e.alive || (e.isCloaked && !e.isLit(now))) continue;
      ctx.fillStyle = e.isBoss ? '#ff0033' : '#ff4a5e';
      const r = e.isBoss ? 3.5 : 1.8;
      ctx.beginPath();
      ctx.arc(e.x * sx, e.y * sy, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Player
    if (s.player) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(s.player.x * sx, s.player.y * sy, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  destroy() {
    clearTimeout(this._bannerT);
    this.root?.remove();
    this.touchEl?.remove();
    document.body.classList.remove('touch');
  }
}
