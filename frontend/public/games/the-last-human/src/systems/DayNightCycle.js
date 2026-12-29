// Real-time Day / Night cycle state machine
import { CFG } from '../config.js';
import { clamp } from '../utils.js';

export class DayNightCycle {
  constructor(night = 1, phase = 'day', timeLeft = null) {
    this.night = night;
    this.phase = phase; // 'day' | 'night'
    this.duration = phase === 'day' ? CFG.DAY_SECONDS : CFG.NIGHT_SECONDS;
    this.timeLeft = timeLeft != null ? timeLeft : this.duration;
    this.warned = false;
    this.onWarning = null;
    this.onNightStart = null;
    this.onSunrise = null;
  }

  update(dt) {
    this.timeLeft = Math.max(0, this.timeLeft - dt);
    if (this.phase === 'day') {
      if (!this.warned && this.timeLeft <= CFG.WARN_SECONDS) {
        this.warned = true;
        if (this.onWarning) this.onWarning();
      }
      if (this.timeLeft <= 0) {
        this.beginNight();
      }
    } else if (this.timeLeft <= 0) {
      if (this.onSunrise) this.onSunrise();
    }
  }

  beginNight() {
    this.phase = 'night';
    this.duration = CFG.NIGHT_SECONDS;
    this.timeLeft = CFG.NIGHT_SECONDS;
    this.warned = false;
    if (this.onNightStart) this.onNightStart(this.night);
  }

  skipDay() {
    if (this.phase !== 'day') return false;
    if (!this.warned) {
      this.warned = true;
      if (this.onWarning) this.onWarning();
    }
    this.timeLeft = Math.min(this.timeLeft, 3);
    return true;
  }

  progress() {
    return clamp(1 - this.timeLeft / Math.max(1, this.duration), 0, 1);
  }

  // Returns atmospheric tint & darkness alpha (0 = bright day, ~0.78 = midnight)
  getAtmosphere(denseFog = false) {
    const p = this.progress();
    if (this.phase === 'day') {
      if (p < 0.15) {
        // Sunrise warm orange
        const t = p / 0.15;
        return { darkness: 0.34 * (1 - t) + 0.08 * t, tint: 0xff9a4a, tintAlpha: 0.16 * (1 - t) + 0.08 };
      }
      if (p > 0.78) {
        // Dusk crimson/purple ramp
        const t = (p - 0.78) / 0.22;
        return { darkness: 0.08 + t * 0.56, tint: t > 0.5 ? 0x16123a : 0xd95838, tintAlpha: 0.12 + t * 0.2 };
      }
      return { darkness: denseFog ? 0.24 : 0.08, tint: 0xffaa55, tintAlpha: 0.09 };
    }
    // Night: deep blue & purple
    const midnight = Math.sin(p * Math.PI);
    return {
      darkness: (denseFog ? 0.84 : 0.68) + midnight * 0.12,
      tint: 0x0b0e2a,
      tintAlpha: 0.45,
    };
  }
}
