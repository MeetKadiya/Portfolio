// NightScene controller: warning alert, wave escalation, survival rewards, sunrise transition
import { CFG, MODS } from '../config.js';
import { Progression } from '../systems/Progression.js';
import { SaveSystem } from '../systems/SaveSystem.js';
import { S } from '../systems/Services.js';
import { Crazy } from '../systems/Crazy.js';
import { t } from '../systems/I18n.js';

export class NightScene {
  constructor(gameScene) {
    this.s = gameScene;
  }

  onWarning() {
    S.sound.play('warning');
    this.s.banner(t('warnTitle'), 'red', t('warnSub'));
  }

  enter(night) {
    const s = this.s;
    S.sound.setMood('night');
    if (s.player) s.player.tookDamageThisNight = false;
    s.enemyAI.startNight(night);

    const mod = MODS[s.enemyAI.activeMod];
    const sub = mod?.label ? `MODIFIER: ${mod.label}` : t('nightSubDefault');
    s.banner(t('nightN', { n: night }), 'red', sub);
  }

  onSunrise() {
    const s = this.s;
    S.sound.play('sunrise');
    s.enemyAI.endNight();

    const completedNight = s.cycle.night;
    const tpReward = 2 + Math.floor(completedNight / 3) + (completedNight % 5 === 0 ? 2 : 0);
    s.run.techPoints += tpReward;
    s.resources.add('wood', 4);
    s.resources.add('metal', 6);
    s.coreHp = Math.min(s.coreMaxHp, s.coreHp + 50);

    // Record progression & achievements
    Progression.recordStat('nights', 1);
    const dailyBonus = Progression.addDaily('nights', 1, (d) => s.notify(`Daily Done: ${d.desc} (+${d.reward} TP)`, 'ach'));
    s.run.techPoints += dailyBonus;

    if (completedNight >= 1) Progression.unlock('survivor');
    if (completedNight >= 5) Progression.unlock('night5');
    if (completedNight >= 10) Progression.unlock('night10');
    if (s.player && !s.player.tookDamageThisNight) Progression.unlock('untouched');
    if (s.run.mode === 'endless' && completedNight >= 10) Progression.unlock('endless10');
    if (s.run.mode === 'story' && completedNight > (S.meta.best.story || 0)) S.meta.best.story = completedNight;
    if (s.run.mode === 'endless' && completedNight > (S.meta.best.endless || 0)) S.meta.best.endless = completedNight;
    S.saveMeta();
    Crazy.happytime();

    // Challenge Victory check
    if (s.run.mode === 'challenge' && s.run.challenge && completedNight >= s.run.challenge.nights) {
      SaveSystem.clearRun('challenge');
      s.finishToGameOver(true, `${s.run.challenge.name} Completed!`);
      return;
    }

    // Story Night 30 Victory check (if timer survived even if boss died earlier)
    if (s.run.mode === 'story' && completedNight >= CFG.STORY_NIGHTS) {
      Progression.unlock('victory');
      SaveSystem.clearRun('story');
      s.finishToGameOver(true, t('primeVictoryReason'));
      return;
    }

    // Advance to next day and open UpgradeScene
    s.run.night = completedNight + 1;
    s.run.phase = 'day';
    const snapshot = s.exportRunState(true);
    SaveSystem.saveRun(s.run.mode, snapshot);

    Crazy.gameplayStop();
    s.scene.start('UpgradeScene', {
      run: snapshot,
      completedNight,
      tpReward,
    });
  }
}
