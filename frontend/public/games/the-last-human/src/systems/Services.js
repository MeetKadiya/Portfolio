// Global singletons shared between scenes and UI modules
import { SaveSystem } from './SaveSystem.js';
import { SoundManager } from './SoundManager.js';
import { setLang } from './I18n.js';

export const S = {
  settings: SaveSystem.loadSettings(),
  meta: SaveSystem.loadMeta(),
  sound: new SoundManager(),
  touch: false,
  game: null,
  saveMeta() { SaveSystem.saveMeta(this.meta); },
  saveSettings() { SaveSystem.saveSettings(this.settings); },
};
setLang(S.settings.lang);
S.sound.setVolumes(S.settings);
