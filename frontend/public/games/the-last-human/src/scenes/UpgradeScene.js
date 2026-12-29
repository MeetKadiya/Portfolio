// UpgradeScene: sunrise progression summary, permanent upgrades, core repair, and next-day launch
import { CFG, STORY } from '../config.js';
import { ResourceManager } from '../systems/ResourceManager.js';
import { Inventory } from '../systems/Inventory.js';
import { CraftingSystem } from '../systems/CraftingSystem.js';
import { SaveSystem } from '../systems/SaveSystem.js';
import { Crazy } from '../systems/Crazy.js';
import { S } from '../systems/Services.js';
import { t } from '../systems/I18n.js';
import { buildUpgradeGrid } from '../ui/UpgradeMenu.js';
import { btn, clearUI, h, uiRoot } from '../ui/UI.js';

export class UpgradeScene extends Phaser.Scene {
  constructor() {
    super('UpgradeScene');
  }

  init(data) {
    this.run = data.run;
    this.completedNight = data.completedNight || 1;
    this.tpReward = data.tpReward || 2;
    this.adUsed = false;
  }

  create() {
    clearUI();
    S.sound.setMood('day');
    const w = this.scale.width, hgt = this.scale.height;
    this.add.image(w / 2, hgt / 2, 'menu_sky').setDisplaySize(w, hgt).setAlpha(0.7);
    this.render();
    this.events.once('shutdown', () => clearUI());
  }

  render() {
    clearUI();
    const res = new ResourceManager(this.run, this.run.upgrades);
    const inv = new Inventory(this.run, res, this.run.upgrades);
    const crafting = new CraftingSystem(this.run, res, inv);
    const nextStory = this.run.mode === 'story' ? STORY[this.run.night - 1] : null;
    const defMult = 1 + (this.run.upgrades.defense || 0) * 0.15;
    const maxCore = Math.round(CFG.CORE_HP * defMult);

    const footerBtns = [
      btn(t('saveMenu'), () => {
        SaveSystem.saveRun(this.run.mode, this.run);
        this.scene.start('MenuScene');
      }, 'small'),
    ];

    // Only offer rewarded ad button when real CrazyGames SDK reports an ad is available
    if (Crazy.rewardedAvailable() && !this.adUsed) {
      footerBtns.push(btn(t('watchAdTp'), async () => {
        const ok = await Crazy.requestRewarded();
        if (ok) {
          this.adUsed = true;
          this.run.techPoints += 3;
          SaveSystem.saveRun(this.run.mode, this.run);
          this.render();
        }
      }, 'cyan'));
    }

    footerBtns.push(btn(t('continueDayBtn', { n: this.run.night }), () => {
      this.run.res = res.serialize();
      SaveSystem.saveRun(this.run.mode, this.run);
      this.scene.start('GameScene', { run: this.run });
    }, 'primary'));

    const body = [
      h('div', { class: 'row sp', style: 'margin-bottom:10px' }, [
        h('span', { class: 'badge g', text: t('nightSurvivedTp', { n: this.completedNight, tp: this.tpReward }) }),
        h('b', { style: 'color:var(--cyan)', text: t('availTp', { tp: this.run.techPoints }) }),
      ]),
      nextStory ? h('div', { class: 'card', style: 'margin-bottom:12px' }, [
        h('h4', { text: t('upcomingNight', { n: this.run.night, title: nextStory.title }) }),
        h('p', { text: nextStory.lore }),
      ]) : null,
      h('div', { class: 'row sp', style: 'margin-bottom:10px' }, [
        h('span', { text: t('shelterCoreHp', { hp: this.run.coreHp, max: maxCore }) }),
        this.run.coreHp < maxCore ? btn(t('repairCoreBtn'), () => {
          if (res.spend({ metal: 10 })) {
            this.run.coreHp = Math.min(maxCore, this.run.coreHp + 200);
            this.run.res = res.serialize();
            S.sound.play('build');
            this.render();
          } else S.sound.play('deny');
        }, 'small green') : h('span', { class: 'badge g', text: t('coreFullHp') }),
      ]),
      h('h3', { class: 'sec', text: t('permUpgrades') }),
      buildUpgradeGrid(this.run, crafting, () => {
        SaveSystem.saveRun(this.run.mode, this.run);
        this.render();
      }),
    ];

    const panel = h('div', { class: 'panel' }, [
      h('header', {}, [h('h2', { html: t('sunriseTitle', { n: this.run.night }) })]),
      h('div', { class: 'body' }, body),
      h('footer', {}, footerBtns),
    ]);
    uiRoot().appendChild(h('div', { class: 'overlay' }, [panel]));
  }
}
