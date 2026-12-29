// CrazyGames SDK v3 wrapper aligned with official HTML5 SDK v3 lifecycle, settings, and ad callbacks.
// Rewards are only ever granted from the SDK's adFinished callback - never simulated.
const SDK_URL = 'https://sdk.crazygames.com/crazygames-sdk-v3.js';

function loadScript(src, timeout = 3500) {
  return new Promise((resolve) => {
    const existing = document.querySelector(`script[src="${src}"]`);
    if (existing) {
      if (window.CrazyGames && window.CrazyGames.SDK) return resolve(true);
      const t = setTimeout(() => resolve(false), timeout);
      existing.addEventListener('load', () => { clearTimeout(t); resolve(true); }, { once: true });
      existing.addEventListener('error', () => { clearTimeout(t); resolve(false); }, { once: true });
      return;
    }
    const s = document.createElement('script');
    const t = setTimeout(() => resolve(false), timeout);
    s.src = src; s.async = true;
    s.onload = () => { clearTimeout(t); resolve(true); };
    s.onerror = () => { clearTimeout(t); resolve(false); };
    document.head.appendChild(s);
  });
}
const withTimeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);

export const Crazy = {
  sdk: null,
  ready: false,
  adBusy: false,
  gameplayActive: false,
  platformMute: false,
  onAdStart: null,    // () => void (pause + mute)
  onAdEnd: null,      // () => void (resume + unmute if allowed)
  onMuteChange: null, // (muted: boolean) => void
  _queuedLoadingStart: false,
  _queuedLoadingStop: false,
  _lastMidgameAt: 0,

  isMuted() {
    return this.platformMute || this.adBusy;
  },

  _applyMute(muted) {
    this.platformMute = !!muted;
    try { this.onMuteChange && this.onMuteChange(this.platformMute); } catch (e) { /* ignore */ }
  },

  async init() {
    try {
      const params = new URLSearchParams(typeof location !== 'undefined' ? location.search : '');
      if (params.get('muteAudio') === 'true') this._applyMute(true);
      if (params.has('nosdk')) return;

      if (!window.CrazyGames || !window.CrazyGames.SDK) await loadScript(SDK_URL);
      const sdk = window.CrazyGames && window.CrazyGames.SDK;
      if (!sdk) return;

      await withTimeout(sdk.init(), 4500);
      if (sdk.environment && sdk.environment !== 'disabled') {
        this.sdk = sdk;
        this.ready = true;

        // Apply initial platform muteAudio setting & subscribe to live changes
        const initMute = !!(sdk.game && sdk.game.settings && sdk.game.settings.muteAudio);
        if (initMute || params.get('muteAudio') === 'true') this._applyMute(true);
        if (sdk.game && typeof sdk.game.addSettingsChangeListener === 'function') {
          sdk.game.addSettingsChangeListener((newSettings) => {
            this._applyMute(!!(newSettings && newSettings.muteAudio));
          });
        }

        // Flush any loading lifecycle calls triggered before SDK init completed
        if (this._queuedLoadingStart) this._call((s) => s.game.loadingStart());
        if (this._queuedLoadingStop) this._call((s) => s.game.loadingStop());
      }
    } catch (e) { /* SDK unavailable - game runs cleanly in standalone mode */ }
  },

  _call(fn) { try { if (this.sdk) fn(this.sdk); } catch (e) { /* ignore */ } },

  loadingStart() {
    this._queuedLoadingStart = true;
    this._call((s) => s.game.loadingStart());
  },

  loadingStop() {
    this._queuedLoadingStop = true;
    this._call((s) => s.game.loadingStop());
  },

  gameplayStart() {
    if (this.gameplayActive) return;
    this.gameplayActive = true;
    this._call((s) => s.game.gameplayStart());
  },

  gameplayStop() {
    if (!this.gameplayActive) return;
    this.gameplayActive = false;
    this._call((s) => s.game.gameplayStop());
  },

  happytime() { this._call((s) => s.game.happytime()); },
  rewardedAvailable() { return !!this.sdk && !this.adBusy; },

  _requestAd(type) {
    return new Promise((resolve) => {
      if (!this.sdk || this.adBusy) return resolve(false);
      this.adBusy = true;
      let settled = false;
      const finish = (ok) => {
        if (settled) return;
        settled = true;
        this.adBusy = false;
        try { this.onAdEnd && this.onAdEnd(); } catch (e) { /* ignore */ }
        resolve(ok);
      };
      try {
        this.sdk.ad.requestAd(type, {
          adStarted: () => { try { this.onAdStart && this.onAdStart(); } catch (e) { /* ignore */ } },
          adFinished: () => finish(true),
          adError: () => finish(false),
        });
      } catch (e) { finish(false); }
    });
  },

  // Resolves true only if the SDK reports the rewarded ad finished.
  requestRewarded() {
    return this._requestAd('rewarded');
  },

  // Midgame ad with built-in 90s cooldown to avoid intrusive ad frequency.
  requestMidgame() {
    const now = Date.now();
    if (!this.sdk || this.adBusy || now - this._lastMidgameAt < 90000) return Promise.resolve(false);
    this._lastMidgameAt = now;
    return this._requestAd('midgame');
  },
};
