// Main Menu Scene: animated post-apocalyptic skyline + mode selection, settings, how-to-play, achievements
import { ACHIEVEMENTS, CFG, CHALLENGES } from '../config.js';
import { Progression } from '../systems/Progression.js';
import { DEFAULT_META, DEFAULT_SETTINGS, SaveSystem } from '../systems/SaveSystem.js';
import { Crazy } from '../systems/Crazy.js';
import { S } from '../systems/Services.js';
import { getLang, LANGUAGES, setLang, t, tMode } from '../systems/I18n.js';
import { btn, clearUI, h, uiRoot } from '../ui/UI.js';

export class MenuScene extends Phaser.Scene {
  constructor() {
    super('MenuScene');
  }

  create() {
    clearUI();
    S.sound.setMood('menu');
    this.buildAnimatedBg();
    this.buildMenuUI();
    this.scale.on('resize', this.onResize, this);
    this.events.once('shutdown', () => {
      this.scale.off('resize', this.onResize, this);
      clearUI();
    });
  }

  buildAnimatedBg() {
    const w = this.scale.width, h = this.scale.height;
    this.sky = this.add.image(w / 2, h / 2, 'menu_sky').setDisplaySize(w, h);
    this.layers = [
      this.add.tileSprite(w / 2, h - 180, w, 360, 'sil0').setAlpha(0.75),
      this.add.tileSprite(w / 2, h - 150, w, 360, 'sil1').setAlpha(0.88),
      this.add.tileSprite(w / 2, h - 120, w, 360, 'sil2'),
    ];
    this.scan = this.add.image(w * 0.72, h * 0.35, 'glow').setScale(3.5).setTint(0xff2a3d).setAlpha(0.28).setBlendMode(Phaser.BlendModes.ADD);
    this.embers = [];
    for (let i = 0; i < 28; i++) {
      this.embers.push({
        s: this.add.image(Math.random() * w, Math.random() * h, 'spark').setScale(0.35 + Math.random() * 0.5).setAlpha(0.5 + Math.random() * 0.4),
        vx: -12 - Math.random() * 20,
        vy: -14 - Math.random() * 25,
      });
    }
  }

  onResize(size) {
    const w = size.width, h = size.height;
    if (this.sky) this.sky.setPosition(w / 2, h / 2).setDisplaySize(w, h);
    if (this.layers) {
      this.layers[0].setPosition(w / 2, h - 180).setSize(w, 360);
      this.layers[1].setPosition(w / 2, h - 150).setSize(w, 360);
      this.layers[2].setPosition(w / 2, h - 120).setSize(w, 360);
    }
  }

  update(_, delta) {
    const dt = delta / 1000;
    const w = this.scale.width, h = this.scale.height;
    if (this.layers) {
      this.layers[0].tilePositionX += 6 * dt;
      this.layers[1].tilePositionX += 13 * dt;
      this.layers[2].tilePositionX += 24 * dt;
    }
    if (this.scan) {
      this.scan.alpha = 0.2 + Math.sin(this.time.now * 0.0025) * 0.1;
    }
    if (this.embers) {
      for (const e of this.embers) {
        e.s.x += e.vx * dt;
        e.s.y += e.vy * dt;
        if (e.s.y < -10) e.s.y = h + 10;
        if (e.s.x < -10) e.s.x = w + 10;
      }
    }
  }

  makeLangSelect(onAfterChange = null) {
    const sel = h('select', { class: 'langsel', 'aria-label': t('language') });
    for (const [code, label] of Object.entries(LANGUAGES)) {
      const opt = h('option', { value: code, text: label });
      if (getLang() === code) opt.selected = true;
      sel.appendChild(opt);
    }
    sel.addEventListener('change', () => {
      S.sound.play('ui');
      S.settings.lang = setLang(sel.value);
      S.saveSettings();
      this.buildMenuUI();
      if (onAfterChange) onAfterChange();
    });
    return sel;
  }

  buildMenuUI() {
    clearUI();
    const lastMode = SaveSystem.lastMode();
    const lastRun = lastMode ? SaveSystem.loadRun(lastMode) : null;

    const col = h('div', { class: 'col' });
    if (lastRun) {
      col.appendChild(btn(
        t('continueDay', { n: lastRun.night }),
        () => this.startRun(lastMode, lastRun),
        'primary wide pulse'
      ));
    }
    col.appendChild(btn(t('storyBtn'), () => this.launchNew('story'), lastRun ? 'cyan wide' : 'primary wide'));
    col.appendChild(h('div', { class: 'row2' }, [
      btn(t('endlessBtn'), () => this.launchNew('endless'), 'wide'),
      btn(t('challengesBtn'), () => this.openChallenges(), 'wide'),
    ]));
    col.appendChild(h('div', { class: 'row4' }, [
      btn(t('statsBtn'), () => this.openStats(), 'small'),
      btn(t('guideBtn'), () => this.openHelp(), 'small'),
      btn(t('settingsBtn'), () => this.openSettings(), 'small'),
      btn(t('creditsBtn'), () => this.openCredits(), 'small'),
    ]));

    const bestText = t('bestFooter', { s: S.meta.best.story || 0, e: S.meta.best.endless || 0, k: S.meta.stats.kills || 0 });
    const menu = h('div', { class: 'menu' }, [
      h('div', { class: 'langpick' }, [this.makeLangSelect()]),
      h('div', { class: 'kicker', text: t('kicker') }),
      h('div', { class: 'logo', html: 'THE LAST <span>HUMAN</span>' }),
      h('div', { class: 'tag', text: t('tagline') }),
      col,
      h('div', { class: 'foot', text: bestText }),
    ]);
    uiRoot().appendChild(menu);
  }

  launchNew(mode, challenge = null) {
    const existing = SaveSystem.loadRun(mode);
    if (existing && mode !== 'challenge') {
      this.confirmOverwrite(mode, existing);
      return;
    }
    const run = this.createFreshRun(mode, challenge);
    if (mode === 'story' && !S.meta.seenIntro) {
      S.meta.seenIntro = true;
      S.saveMeta();
      this.scene.start('StoryScene', { run });
    } else {
      this.startRun(mode, run);
    }
  }

  createFreshRun(mode, challenge = null) {
    const startRes = { ...CFG.START_RES };
    if (challenge?.start) {
      for (const k of Object.keys(startRes)) startRes[k] = challenge.start[k] ?? 0;
    }
    return {
      mode,
      challengeId: challenge?.id || null,
      challenge: challenge || null,
      noBuild: !!challenge?.noBuild,
      allowedWeapons: challenge?.weapons || null,
      night: 1,
      phase: 'day',
      coreHp: CFG.CORE_HP,
      hp: CFG.PLAYER.hp,
      hunger: CFG.PLAYER.hunger,
      res: startRes,
      weapons: ['pipe'],
      equipped: 'pipe',
      mags: {},
      upgrades: {},
      structs: [],
      techPoints: 0,
      kills: 0,
      totalCollected: 0,
      lootedIds: [],
    };
  }

  startRun(mode, run) {
    S.sound.unlock();
    Progression.recordStat('runs', 1);
    S.saveMeta();
    this.scene.start('GameScene', { run });
  }

  confirmOverwrite(mode, existing) {
    this.modal(t('existingSave'), [
      h('p', { text: t('existingSaveMsg', { mode: tMode(mode), day: existing.night }) }),
    ], [
      btn(t('resumeSave'), () => this.startRun(mode, existing), 'cyan'),
      btn(t('newRun'), () => {
        SaveSystem.clearRun(mode);
        const run = this.createFreshRun(mode);
        if (mode === 'story') this.scene.start('StoryScene', { run });
        else this.startRun(mode, run);
      }, 'primary'),
    ]);
  }

  openChallenges() {
    const grid = h('div', { class: 'grid' });
    for (const ch of CHALLENGES) {
      grid.appendChild(h('div', { class: 'card' }, [
        h('h4', { text: ch.name }),
        h('p', { text: ch.desc }),
        h('span', { class: 'badge', text: t('surviveNights', { n: ch.nights }) }),
        btn(t('startChallenge'), () => {
          SaveSystem.clearRun('challenge');
          const run = this.createFreshRun('challenge', ch);
          this.startRun('challenge', run);
        }, 'small primary'),
      ]));
    }
    this.modal(t('challengeTitle'), [grid]);
  }

  openStats() {
    const dailies = Progression.getDailies();
    const dGrid = h('div', { class: 'grid' });
    for (const d of dailies) {
      dGrid.appendChild(h('div', { class: `card ${d.done ? 'on' : ''}` }, [
        h('h4', { text: d.desc }),
        h('div', { class: 'stat' }, [
          h('span', { text: `${d.prog} / ${d.goal}` }),
          h('span', { class: `badge ${d.done ? 'g' : ''}`, text: d.done ? t('completed') : `+${d.reward} TP` }),
        ]),
      ]));
    }
    const st = S.meta.stats;
    const statsBox = h('div', {}, [
      h('div', { class: 'stat' }, [h('span', { text: t('robotsDestroyed') }), h('b', { text: String(st.kills || 0) })]),
      h('div', { class: 'stat' }, [h('span', { text: t('nightsSurvived') }), h('b', { text: String(st.nights || 0) })]),
      h('div', { class: 'stat' }, [h('span', { text: t('guardiansDefeated') }), h('b', { text: String(st.boss || 0) })]),
      h('div', { class: 'stat' }, [h('span', { text: t('structuresBuilt') }), h('b', { text: String(st.built || 0) })]),
    ]);
    const aGrid = h('div', { class: 'grid' });
    for (const a of ACHIEVEMENTS) {
      const ok = !!S.meta.achievements[a.id];
      aGrid.appendChild(h('div', { class: `card ${ok ? 'on' : 'locked'}` }, [
        h('h4', { text: a.name }),
        h('p', { text: a.desc }),
      ]));
    }
    this.modal(t('statsTitle'), [
      h('h3', { class: 'sec', text: t('todaysChallenges') }), dGrid,
      h('h3', { class: 'sec', text: t('lifetimeStats') }), statsBox,
      h('h3', { class: 'sec', text: t('achievements') }), aGrid,
    ]);
  }

  openHelp() {
    const tbl = h('table', { class: 'keytbl' }, [
      ['WASD / Arrows', 'Move / Mover / Déplacer'],
      ['SHIFT', t('stamina')],
      ['Mouse / SPACE', 'Attack / Fire'],
      ['E', t('promptBench')],
      ['R', t('rotateR')],
      ['1 - 6', t('tabCraft')],
      ['I / B', `${t('bag')} / ${t('build')}`],
      ['F / Q', `${t('eat')} / ${t('heal')}`],
      ['ESC', t('pause')],
    ].map(([k, d]) => h('tr', {}, [h('td', {}, [h('kbd', { text: k })]), h('td', { text: d })])));

    const tips = h('div', { style: 'margin-top:12px' }, [
      h('h3', { class: 'sec', text: t('survivalGuide') }),
      h('p', { class: 'muted', text: t('guideP1') }),
      h('p', { class: 'muted', text: t('guideP2') }),
    ]);
    this.modal(t('helpTitle'), [tbl, tips]);
  }

  openSettings() {
    const st = S.settings;
    const slider = (label, key) => {
      const inp = h('input', { type: 'range', min: 0, max: 1, step: 0.05, value: st[key] });
      const val = h('span', { style: 'width:40px;text-align:right', text: `${Math.round(st[key] * 100)}%` });
      inp.addEventListener('input', () => {
        st[key] = Number(inp.value);
        val.textContent = `${Math.round(st[key] * 100)}%`;
        S.sound.setVolumes(st);
        S.saveSettings();
      });
      return h('div', { class: 'slider' }, [h('label', { text: label }), inp, val]);
    };
    const chk = (label, key) => {
      const inp = h('input', { type: 'checkbox' });
      inp.checked = !!st[key];
      inp.addEventListener('change', () => { st[key] = inp.checked; S.saveSettings(); });
      return h('label', { class: 'chk' }, [inp, label]);
    };

    const resetBtn = btn(t('resetSave'), () => {
      SaveSystem.resetAll();
      S.meta = DEFAULT_META();
      Object.assign(S.settings, DEFAULT_SETTINGS);
      S.sound.setVolumes(S.settings);
      this.buildMenuUI();
    }, 'small primary');

    this.modal(t('settingsTitle'), [
      Crazy.platformMute ? h('p', { class: 'badge r', text: t('platformMuted') }) : null,
      h('div', { class: 'slider' }, [h('label', { text: t('language') }), this.makeLangSelect(() => this.openSettings())]),
      slider(t('master'), 'master'),
      slider(t('music'), 'music'),
      slider(t('sfx'), 'sfx'),
      chk(t('shake'), 'shake'),
      chk(t('lowfx'), 'lowfx'),
      chk(t('minimap'), 'minimap'),
      h('div', { style: 'margin-top:14px' }, [resetBtn]),
    ]);
  }

  openCredits() {
    this.modal(t('creditsTitle'), [
      h('h3', { class: 'sec', text: 'THE LAST HUMAN' }),
      h('p', { text: t('creditsP1') }),
      h('p', { class: 'muted', text: t('creditsP2') }),
      h('p', { class: 'muted', text: t('creditsP3') }),
    ]);
  }

  modal(title, bodyEls, extraBtns = []) {
    const existing = uiRoot().querySelector('.overlay');
    if (existing) existing.remove();
    const close = () => ov.remove();
    const panel = h('div', { class: 'panel' }, [
      h('header', {}, [h('h2', { text: title }), h('button', { class: 'x', text: '×', onClick: close })]),
      h('div', { class: 'body' }, bodyEls),
      h('footer', {}, [...extraBtns, btn(t('close'), close, 'primary')]),
    ]);
    const ov = h('div', { class: 'overlay', onClick: (e) => { if (e.target === ov) close(); } }, [panel]);
    uiRoot().appendChild(ov);
  }
}
