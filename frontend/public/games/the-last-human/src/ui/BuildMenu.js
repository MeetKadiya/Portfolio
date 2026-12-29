// Grid building bar and selected-structure upgrade/repair/dismantle popover
import { STRUCTS, STRUCT_MAX_LEVEL, STRUCT_ORDER } from '../config.js';
import { S } from '../systems/Services.js';
import { t, tStruct } from '../systems/I18n.js';
import { btn, costBadges, h, iconImg, uiRoot } from './UI.js';

export class BuildMenu {
  constructor(scene) {
    this.scene = scene;
    this.open = false;
    this.bar = null;
    this.selBox = null;
  }

  toggle() {
    if (this.scene.run.noBuild) {
      this.scene.notify('Building is disabled in Bare Hands challenge!', 'red');
      S.sound.play('deny');
      return;
    }
    if (this.open) this.close();
    else this.show();
  }

  show() {
    this.close();
    this.open = true;
    const b = this.scene.buildings;
    if (!b.activeType) b.activeType = 'barricade';

    this.itemsRow = h('div', { class: 'items' });
    this.infoRow = h('div', { class: 'info' });
    this.bar = h('div', { class: 'buildbar' }, [this.itemsRow, this.infoRow]);
    uiRoot().appendChild(this.bar);
    this.refresh();
  }

  refresh() {
    if (!this.open || !this.bar) return;
    const s = this.scene;
    const b = s.buildings;
    const night = s.cycle.night;

    this.itemsRow.innerHTML = '';
    for (const type of STRUCT_ORDER) {
      const def = STRUCTS[type];
      const unlocked = night - 1 >= def.reqNight;
      const afford = s.resources.canAfford(def.cost);
      const selected = b.activeType === type;

      const cs = h('div', { class: 'cs' });
      for (const [k, amt] of Object.entries(def.cost)) {
        cs.appendChild(h('span', { class: s.resources.get(k) >= amt ? '' : 'no' }, [iconImg('ic_' + k), `${amt}`]));
      }

      const item = h('div', {
        class: `bitem ${selected ? 'on' : ''} ${!unlocked ? 'lock' : !afford ? 'no' : ''}`,
        onClick: (e) => {
          e.stopPropagation();
          S.sound.play('ui');
          b.activeType = type;
          b.selected = null;
          this.refresh();
        },
      }, [
        iconImg('st_' + type),
        h('div', { class: 'nm', text: tStruct(type) }),
        cs,
      ]);
      this.itemsRow.appendChild(item);
    }

    const cur = STRUCTS[b.activeType];
    this.infoRow.innerHTML = '';
    this.infoRow.appendChild(h('span', {
      text: cur ? `${tStruct(b.activeType)}: ${cur.desc} (${b.rot}°)` : t('inspectHint'),
    }));
    this.infoRow.appendChild(h('div', { class: 'row' }, [
      btn(t('rotateR'), () => { b.rot = (b.rot + 90) % 360; S.sound.play('ui'); this.refresh(); }, 'small cyan'),
      btn(t('inspectMode'), () => { b.activeType = null; S.sound.play('ui'); this.refresh(); }, 'small'),
      btn(t('closeB'), () => this.close(), 'small primary'),
    ]));

    this.refreshSelected();
  }

  refreshSelected() {
    this.selBox?.remove();
    this.selBox = null;
    const st = this.scene.buildings.selected;
    if (!st || st.hp <= 0) return;

    const b = this.scene.buildings;
    const upCost = st.level < STRUCT_MAX_LEVEL ? b.upgradeCost(st) : null;
    const repCost = b.repairCost(st);

    this.selBox = h('div', { class: 'selbox', onClick: (e) => e.stopPropagation() }, [
      h('div', { class: 'row sp' }, [
        h('h4', { text: `${tStruct(st.type)} (Lv.${st.level}/${STRUCT_MAX_LEVEL})` }),
        h('button', { class: 'x', style: 'font-size:18px', text: '×', onClick: () => { b.selected = null; this.refreshSelected(); } }),
      ]),
      h('p', { class: 'muted', style: 'margin:0 0 8px;font-size:12px', text: `HP: ${Math.ceil(st.hp)} / ${st.maxHp}` }),
      upCost ? h('div', { style: 'margin-bottom:6px' }, [h('span', { class: 'muted', style: 'font-size:11px', text: t('upgradeCost') }), costBadges(upCost, this.scene.resources)]) : null,
      h('div', { class: 'row' }, [
        upCost ? btn(t('upgradeBtn'), () => { if (b.upgrade(st)) this.refresh(); }, 'small cyan') : h('span', { class: 'badge g', text: t('maxLvl') }),
        repCost ? btn(t('repairBtn'), () => { if (b.repair(st)) this.refresh(); }, 'small green') : null,
        btn(t('salvageBtn'), () => { b.dismantle(st); this.refresh(); }, 'small primary'),
      ]),
    ]);
    uiRoot().appendChild(this.selBox);
  }

  close() {
    this.open = false;
    this.scene.buildings.activeType = null;
    this.scene.buildings.selected = null;
    this.bar?.remove();
    this.bar = null;
    this.selBox?.remove();
    this.selBox = null;
  }
}
