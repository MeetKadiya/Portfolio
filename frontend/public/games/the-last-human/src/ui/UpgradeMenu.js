// Permanent Upgrade Cards builder (used in UpgradeScene and Shelter Workbench)
import { UPGRADES } from '../config.js';
import { t, tUpg } from '../systems/I18n.js';
import { btn, h } from './UI.js';

export function buildUpgradeGrid(runState, crafting, onBought) {
  const grid = h('div', { class: 'grid' });
  for (const [id, u] of Object.entries(UPGRADES)) {
    const lvl = runState.upgrades[id] || 0;
    const maxed = lvl >= u.max;
    const cost = maxed ? 0 : u.cost(lvl);
    const can = !maxed && runState.techPoints >= cost;

    const pips = h('div', { class: 'pips' });
    for (let i = 0; i < u.max; i++) pips.appendChild(h('i', { class: i < lvl ? 'on' : '' }));

    const card = h('div', { class: `card ${maxed ? 'on' : ''}` }, [
      h('h4', { text: tUpg(id) }),
      pips,
      h('p', { text: u.desc }),
      maxed
        ? h('span', { class: 'badge g', text: t('maxLvl') })
        : btn(t('upgBtn', { cost }), () => {
            if (crafting.buyUpgrade(id) && onBought) onBought(id);
          }, `small ${can ? 'cyan' : 'disabled'}`),
    ]);
    grid.appendChild(card);
  }
  return grid;
}
