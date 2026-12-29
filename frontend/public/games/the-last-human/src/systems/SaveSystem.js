// LocalStorage persistence with graceful fallback (corrupted JSON, blocked storage, quota errors)
import { todayKey } from '../utils.js';

const KEY = {
  meta: 'tlh_meta_v1', settings: 'tlh_settings_v1', last: 'tlh_last_mode_v1',
  run: (m) => 'tlh_run_' + m + '_v1',
};
const mem = {};
const store = {
  get(k) { try { return window.localStorage.getItem(k); } catch (e) { return Object.prototype.hasOwnProperty.call(mem, k) ? mem[k] : null; } },
  set(k, v) { try { window.localStorage.setItem(k, v); } catch (e) { mem[k] = v; } },
  del(k) { try { window.localStorage.removeItem(k); } catch (e) { delete mem[k]; } },
};

export const DEFAULT_SETTINGS = { master: 0.8, music: 0.5, sfx: 0.85, shake: true, lowfx: false, minimap: true, lang: '' };
export const DEFAULT_META = () => ({
  best: { endless: 0, story: 0, endlessKills: 0 },
  stats: { kills: 0, nights: 0, collected: 0, deaths: 0, built: 0, crafted: 0, boss: 0, playSeconds: 0, runs: 0 },
  achievements: {},
  daily: { date: '', prog: {}, done: {}, goals: {} },
  seenIntro: false,
});

function readJSON(key) {
  try {
    const raw = store.get(key);
    if (!raw) return null;
    const o = JSON.parse(raw);
    return o && typeof o === 'object' ? o : null;
  } catch (e) { console.warn('[save] corrupted data for', key, '- using defaults'); return null; }
}
// Copy only keys that exist in defaults and match their types
function mergeTyped(def, src) {
  const out = Array.isArray(def) ? [] : {};
  for (const k of Object.keys(def)) {
    const d = def[k], s = src ? src[k] : undefined;
    if (d && typeof d === 'object' && !Array.isArray(d)) {
      if (k === 'achievements' || k === 'prog' || k === 'done' || k === 'goals') out[k] = (s && typeof s === 'object') ? { ...s } : { ...d };
      else out[k] = mergeTyped(d, s && typeof s === 'object' ? s : null);
    } else out[k] = typeof s === typeof d ? s : d;
  }
  return out;
}

export const SaveSystem = {
  loadSettings() { return mergeTyped(DEFAULT_SETTINGS, readJSON(KEY.settings)); },
  saveSettings(s) { try { store.set(KEY.settings, JSON.stringify(s)); } catch (e) { /* ignore */ } },
  loadMeta() {
    const m = mergeTyped(DEFAULT_META(), readJSON(KEY.meta));
    if (m.daily.date !== todayKey()) m.daily = { date: todayKey(), prog: {}, done: {}, goals: {} };
    return m;
  },
  saveMeta(m) { try { store.set(KEY.meta, JSON.stringify(m)); } catch (e) { /* ignore */ } },
  loadRun(mode) {
    const r = readJSON(KEY.run(mode));
    if (!r) return null;
    if (typeof r.night !== 'number' || typeof r.res !== 'object' || !r.res || r.mode !== mode) { console.warn('[save] invalid run data discarded'); return null; }
    return r;
  },
  saveRun(mode, run) {
    try { store.set(KEY.run(mode), JSON.stringify(run)); store.set(KEY.last, mode); return true; } catch (e) { console.warn('[save] could not save run', e); return false; }
  },
  clearRun(mode) { store.del(KEY.run(mode)); if (store.get(KEY.last) === mode) store.del(KEY.last); },
  lastMode() {
    const m = store.get(KEY.last);
    if (m && this.loadRun(m)) return m;
    for (const k of ['story', 'endless', 'challenge']) if (this.loadRun(k)) return k;
    return null;
  },
  hasAnyRun() { return !!this.lastMode(); },
  resetAll() { for (const k of ['story', 'endless', 'challenge']) store.del(KEY.run(k)); store.del(KEY.meta); store.del(KEY.last); },
};
