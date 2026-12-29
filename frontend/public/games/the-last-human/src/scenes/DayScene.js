// DayScene controller: daytime exploration, scavenging, loot replenishment, and dusk warning
import { STORY } from '../config.js';
import { Progression } from '../systems/Progression.js';
import { S } from '../systems/Services.js';
import { t, tLoot } from '../systems/I18n.js';

export class DayScene {
  constructor(gameScene) {
    this.s = gameScene;
  }

  enter(night) {
    const s = this.s;
    S.sound.setMood('day');
    s.enemyAI.endNight();
    s.buildings.empUntil = 0;

    // Replenish unlooted / partial world sites every few days so Endless never runs dry
    if (night > 1 && night % 3 === 1) {
      for (const loc of s.lootSites) {
        if (loc.looted && Math.random() < 0.65) {
          loc.looted = false;
          loc.marker?.setVisible(true);
        }
      }
      s.notify('New supply caches spotted across the city!', 'info');
    }

    const story = s.run.mode === 'story' ? STORY[night - 1] : null;
    const sub = story ? `${story.title} — ${t('daySubDefault')}` : t('daySubDefault');
    s.banner(t('dayN', { n: night }), 'amber', sub);
  }

  scavenge(loc) {
    const s = this.s;
    if (!loc || loc.looted) return;
    loc.looted = true;
    loc.marker?.setVisible(false);
    const gained = s.resources.rollLoot(loc.type);
    S.sound.play('loot');

    let dy = 0;
    let total = 0;
    for (const [k, amt] of Object.entries(gained)) {
      total += amt;
      s.floatText(loc.x, loc.y - 24 - dy * 18, `+${amt} ${k.toUpperCase()}`, '#58e08a');
      dy++;
    }
    s.spawnSparks(loc.x, loc.y, 8, 0xffb347);

    Progression.recordStat('collected', total);
    const b1 = Progression.addDaily('collect', total, (d) => s.notify(`Daily Done: ${d.desc} (+${d.reward} TP)`, 'ach'));
    const b2 = Progression.addDaily('search', 1, (d) => s.notify(`Daily Done: ${d.desc} (+${d.reward} TP)`, 'ach'));
    s.run.techPoints += b1 + b2;

    if (s.resources.totalCollected >= 500) {
      Progression.unlock('scavenger', (a) => s.notify(`Achievement: ${a.name}`, 'ach'));
    }
    s.notify(tLoot(loc.type));
    S.saveMeta();
  }
}
