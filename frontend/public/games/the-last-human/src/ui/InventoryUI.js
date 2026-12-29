// Tabbed modal for Inventory/Supplies, Weapon Crafting, and Achievements/Daily Challenges
import { ACHIEVEMENTS, RES_KEYS, WEAPONS, WEAPON_ORDER } from '../config.js';
import { Progression } from '../systems/Progression.js';
import { S } from '../systems/Services.js';
import { t, tRes, tWep } from '../systems/I18n.js';
import { btn, costBadges, h, iconImg, uiRoot } from './UI.js';
import { buildUpgradeGrid } from './UpgradeMenu.js';

export class InventoryUI {
  constructor(scene) {
    this.scene = scene;
    this.open = false;
    this.tab = 'craft'; // 'inv' | 'craft' | 'ach'
    this.overlay = null;
  }

  toggle(forceTab = null) {
    if (forceTab) this.tab = forceTab;
    if (this.open && !forceTab) this.close();
    else this.show();
  }

  show() {
    this.close();
    this.open = true;
    this.scene.setModalPaused(true);

    const panel = h('div', { class: 'panel' });
    const header = h('header', {}, [
      h('h2', { html: t('terminalTitle') }),
      h('button', { class: 'x', text: '×', onClick: () => this.close() }),
    ]);

    const tabs = h('div', { class: 'tabs' }, [
      this._tabBtn('craft', t('tabCraft')),
      this._tabBtn('upg', t('tabUpg')),
      this._tabBtn('inv', t('tabInv')),
      this._tabBtn('ach', t('tabAch')),
    ]);

    this.body = h('div', { class: 'body' });
    const footer = h('footer', {}, [btn(t('resumeEsc'), () => this.close(), 'primary')]);

    panel.append(header, tabs, this.body, footer);
    this.overlay = h('div', { class: 'overlay', onClick: (e) => { if (e.target === this.overlay) this.close(); } }, [panel]);
    uiRoot().appendChild(this.overlay);
    this.renderBody();
  }

  _tabBtn(id, label) {
    return h('div', {
      class: `tab ${this.tab === id ? 'on' : ''}`,
      text: label,
      onClick: () => {
        S.sound.play('ui');
        this.tab = id;
        this.show();
      },
    });
  }

  renderBody() {
    if (!this.body) return;
    this.body.innerHTML = '';
    const s = this.scene;

    if (this.tab === 'inv') {
      const cap = s.resources.getCap();
      this.body.appendChild(h('div', { class: 'row sp', style: 'margin-bottom:10px' }, [
        h('span', { text: t('storageCap', { cap }) }),
        h('div', { class: 'row' }, [
          btn(t('eatFoodBtn', { n: s.resources.get('food') }), () => { s.useFood(); this.renderBody(); }, 'small cyan'),
          btn(t('useMedBtn', { n: s.resources.get('medkits') }), () => { s.useMedkit(); this.renderBody(); }, 'small green'),
        ]),
      ]));
      const grid = h('div', { class: 'grid' });
      for (const k of RES_KEYS) {
        const amt = s.resources.get(k);
        grid.appendChild(h('div', { class: 'card' }, [
          h('h4', {}, [iconImg('ic_' + k), tRes(k)]),
          h('div', { class: 'stat' }, [h('span', { text: t('stored') }), h('b', { text: `${amt} / ${cap}` })]),
        ]));
      }
      this.body.appendChild(grid);
      return;
    }

    if (this.tab === 'upg') {
      this.body.appendChild(h('div', { class: 'row sp', style: 'margin-bottom:10px' }, [
        h('span', { class: 'muted', text: t('upgHint') }),
        h('b', { style: 'color:var(--cyan)', text: t('availTp', { tp: s.run.techPoints }) }),
      ]));
      this.body.appendChild(buildUpgradeGrid(s.run, s.crafting, () => {
        s.player?.syncStatsFromUpgrades();
        this.renderBody();
      }));
      return;
    }

    if (this.tab === 'craft') {
      const grid = h('div', { class: 'grid' });
      const night = s.cycle.night;
      const rangeMult = 1 + (s.run.upgrades.range || 0) * 0.2;
      for (const id of WEAPON_ORDER) {
        const w = WEAPONS[id];
        const owned = s.inv.has(id);
        const equipped = s.inv.equipped === id;
        const chk = s.crafting.canCraftWeapon(id, night);
        const rng = w.type === 'ranged' ? Math.round(((w.speed * w.life) / 1000) * rangeMult) : w.range;

        const card = h('div', { class: `card ${equipped ? 'on' : !owned && !chk.ok ? 'locked' : ''}` }, [
          h('h4', {}, [iconImg('w_' + id, 'big'), tWep(id)]),
          h('p', { text: w.desc }),
          h('div', { class: 'row sp' }, [
            h('span', { class: 'badge', text: w.type.toUpperCase() }),
            h('span', { class: 'muted', text: `DMG ${w.dmg}${w.pellets > 1 ? '×' + w.pellets : ''} • RNG ${rng}` }),
          ]),
          !owned ? costBadges(w.cost, s.resources) : null,
        ]);

        if (equipped) {
          card.appendChild(h('span', { class: 'badge g', text: t('equipped') }));
        } else if (owned) {
          card.appendChild(btn(t('equip'), () => { s.inv.equip(id); this.renderBody(); }, 'small cyan'));
        } else if (chk.ok) {
          card.appendChild(btn(t('craftEquip'), () => {
            if (s.crafting.craftWeapon(id, night, (msg, k) => s.notify(msg, k))) this.renderBody();
          }, 'small green'));
        } else {
          card.appendChild(btn(chk.reason, null, 'small disabled'));
        }
        grid.appendChild(card);
      }
      this.body.appendChild(grid);
      return;
    }

    if (this.tab === 'ach') {
      this.body.appendChild(h('h3', { class: 'sec', text: t('todaysChallenges') }));
      const dGrid = h('div', { class: 'grid' });
      for (const d of Progression.getDailies()) {
        dGrid.appendChild(h('div', { class: `card ${d.done ? 'on' : ''}` }, [
          h('h4', { text: d.desc }),
          h('div', { class: 'stat' }, [
            h('span', { text: `${d.prog} / ${d.goal}` }),
            h('span', { class: `badge ${d.done ? 'g' : ''}`, text: d.done ? t('completed') : `+${d.reward} TP` }),
          ]),
        ]));
      }
      this.body.appendChild(dGrid);

      this.body.appendChild(h('h3', { class: 'sec', text: t('achievements') }));
      const aGrid = h('div', { class: 'grid' });
      for (const a of ACHIEVEMENTS) {
        const done = !!S.meta.achievements[a.id];
        aGrid.appendChild(h('div', { class: `card ${done ? 'on' : 'locked'}` }, [
          h('h4', { text: a.name }),
          h('p', { text: a.desc }),
          h('span', { class: `badge ${done ? 'g' : ''}`, text: done ? t('unlocked') : t('locked') }),
        ]));
      }
      this.body.appendChild(aGrid);
    }
  }

  close() {
    const wasOpen = this.open;
    this.open = false;
    this.overlay?.remove();
    this.overlay = null;
    if (wasOpen) this.scene.setModalPaused(false);
  }
}
