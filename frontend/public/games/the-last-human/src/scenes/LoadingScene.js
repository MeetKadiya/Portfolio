// LoadingScene: runs procedural texture/animation generation and updates the DOM progress bar
import { buildTasks, createAnimations } from '../art.js';
import { Crazy } from '../systems/Crazy.js';

export class LoadingScene extends Phaser.Scene {
  constructor() {
    super('LoadingScene');
  }

  create() {
    const tasks = buildTasks(this);
    const fill = document.getElementById('load-fill');
    const txt = document.getElementById('load-text');
    const loadingEl = document.getElementById('loading');

    let idx = 0;
    const step = () => {
      if (idx < tasks.length) {
        const t = tasks[idx];
        if (txt) txt.textContent = t.label;
        if (fill) fill.style.width = `${Math.round(((idx + 0.5) / tasks.length) * 100)}%`;
        t.fn();
        idx++;
        if (fill) fill.style.width = `${Math.round((idx / tasks.length) * 100)}%`;
        this.time.delayedCall(25, step);
        return;
      }

      createAnimations(this);
      Crazy.loadingStop();
      if (txt) txt.textContent = 'NEXUS LINK READY';
      if (loadingEl) {
        loadingEl.classList.add('done');
        this.time.delayedCall(500, () => { loadingEl.style.display = 'none'; });
      }
      this.scene.start('MenuScene');
    };

    this.time.delayedCall(20, step);
  }
}
