// StoryScene: atmospheric typewriter narrative before Story Mode begins
import { S } from '../systems/Services.js';
import { t } from '../systems/I18n.js';
import { btn, clearUI, h, uiRoot } from '../ui/UI.js';

export class StoryScene extends Phaser.Scene {
  constructor() {
    super('StoryScene');
  }

  init(data) {
    this.runData = data.run;
  }

  create() {
    clearUI();
    S.sound.setMood('menu');
    const w = this.scale.width, hgt = this.scale.height;
    this.add.image(w / 2, hgt / 2, 'menu_sky').setDisplaySize(w, hgt).setAlpha(0.55);

    const p = h('p');
    const nextBtn = btn(t('beginSurvival'), () => this.go(), 'primary');
    const skipBtn = btn(t('skipIntro'), () => this.go(), 'small');
    const card = h('div', { class: 'story-card' }, [
      p,
      h('div', { class: 'row', style: 'justify-content:center;gap:10px' }, [nextBtn, skipBtn]),
    ]);
    const wrap = h('div', { class: 'story-text' }, [card]);
    uiRoot().appendChild(wrap);

    const lines = t('storyLines');
    const full = Array.isArray(lines) ? lines.join('\n') : String(lines);
    let idx = 0;
    p.style.whiteSpace = 'pre-line';
    const timer = this.time.addEvent({
      delay: 24,
      repeat: full.length,
      callback: () => {
        idx++;
        p.textContent = full.slice(0, idx);
        if (idx % 5 === 0) S.sound.play('ui', 0.25);
      },
    });

    this.events.once('shutdown', () => {
      timer.remove();
      clearUI();
    });
  }

  go() {
    S.sound.unlock();
    this.scene.start('GameScene', { run: this.runData });
  }
}
