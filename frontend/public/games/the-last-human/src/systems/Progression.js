// Achievements, daily challenges, and lifetime statistics
import { ACHIEVEMENTS, DAILY_POOL } from '../config.js';
import { hashStr, mulberry32, todayKey } from '../utils.js';
import { S } from './Services.js';

export const Progression = {
  getDailies() {
    const m = S.meta;
    const key = todayKey();
    if (!m.daily || m.daily.date !== key) {
      m.daily = { date: key, prog: {}, done: {}, goals: {} };
    }
    const rnd = mulberry32(hashStr('tlh_daily_' + key));
    const pool = [...DAILY_POOL];
    const picked = [];
    while (picked.length < 3 && pool.length) {
      const idx = Math.floor(rnd() * pool.length);
      const item = pool.splice(idx, 1)[0];
      const goal = item.goals[Math.floor(rnd() * item.goals.length)];
      if (!m.daily.goals[item.id]) m.daily.goals[item.id] = goal;
      const target = m.daily.goals[item.id];
      picked.push({
        id: item.id,
        desc: item.desc.replace('{n}', target),
        goal: target,
        prog: Math.min(target, m.daily.prog[item.id] || 0),
        done: !!m.daily.done[item.id],
        reward: item.reward,
      });
    }
    return picked;
  },

  addDaily(id, amount = 1, onComplete = null) {
    const list = this.getDailies();
    const d = list.find((x) => x.id === id);
    if (!d || d.done) return 0;
    const m = S.meta;
    m.daily.prog[id] = Math.min(d.goal, (m.daily.prog[id] || 0) + amount);
    let reward = 0;
    if (m.daily.prog[id] >= d.goal && !m.daily.done[id]) {
      m.daily.done[id] = true;
      reward = d.reward;
      if (onComplete) onComplete(d);
    }
    S.saveMeta();
    return reward;
  },

  unlock(id, onUnlock = null) {
    const m = S.meta;
    if (m.achievements[id]) return false;
    const def = ACHIEVEMENTS.find((a) => a.id === id);
    if (!def) return false;
    m.achievements[id] = Date.now();
    S.saveMeta();
    if (onUnlock) onUnlock(def);
    return true;
  },

  recordStat(key, delta = 1) {
    S.meta.stats[key] = (S.meta.stats[key] || 0) + delta;
  },
};
