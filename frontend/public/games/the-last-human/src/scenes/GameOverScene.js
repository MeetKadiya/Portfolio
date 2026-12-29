// GameOverScene: Victory or Defeat summary, best records, and Retry / Main Menu
import { Crazy } from '../systems/Crazy.js';
import { S } from '../systems/Services.js';
import { t, tMode } from '../systems/I18n.js';
import { btn, clearUI, h, uiRoot } from '../ui/UI.js';

export class GameOverScene extends Phaser.Scene {
  constructor() {
    super('GameOverScene');
  }

  init(data) {
    this.info = data;
  }

  create() {
    clearUI();
    S.sound.setMood('menu');
    const w = this.scale.width, hgt = this.scale.height;
    this.add.image(w / 2, hgt / 2, 'menu_sky').setDisplaySize(w, hgt).setAlpha(0.75);

    const { victory, reason, night, kills, mode, collected } = this.info;
    const panel = h('div', { class: 'panel narrow' }, [
      h('header', {}, [
        h('h2', { html: victory ? t('victoryTitle') : t('lostTitle') }),
      ]),
      h('div', { class: 'body center' }, [
        h('h1', {
          class: 'title-xl',
          style: `color:${victory ? 'var(--green)' : 'var(--red)'};margin-bottom:8px`,
          text: victory ? t('missionComplete') : t('youDied'),
        }),
        h('p', { class: 'muted', text: reason }),
        h('div', { style: 'margin-top:14px' }, [
          h('div', { class: 'stat' }, [h('span', { text: t('modeLbl') }), h('b', { text: tMode(mode) })]),
          h('div', { class: 'stat' }, [h('span', { text: t('nightReached') }), h('b', { text: String(night) })]),
          h('div', { class: 'stat' }, [h('span', { text: t('robotsDestroyed') }), h('b', { text: String(kills) })]),
          h('div', { class: 'stat' }, [h('span', { text: t('resGathered') }), h('b', { text: String(collected) })]),
          h('div', { class: 'stat' }, [h('span', { text: t('bestEndless') }), h('b', { text: String(S.meta.best.endless || 0) })]),
        ]),
      ]),
      h('footer', {}, [
        btn(t('mainMenu'), async () => {
          await Crazy.requestMidgame();
          this.scene.start('MenuScene');
        }, 'primary'),
      ]),
    ]);
    uiRoot().appendChild(h('div', { class: 'overlay' }, [panel]));
    this.events.once('shutdown', () => clearUI());
  }
}
