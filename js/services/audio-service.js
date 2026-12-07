/* ============================================================
   SmartGuard AI Agent — Audio Service
   ============================================================ */

class AudioService {
  constructor() {
    this.audioContext = null;
    this.enabled = true;
    this.volume = 0.5;
  }

  _getContext() {
    if (!this.audioContext) {
      this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
    }
    return this.audioContext;
  }

  /**
   * Play a warning tone based on risk level
   */
  playWarning(level = 2) {
    if (!this.enabled) return;

    try {
      const ctx = this._getContext();
      const oscillator = ctx.createOscillator();
      const gainNode = ctx.createGain();

      oscillator.connect(gainNode);
      gainNode.connect(ctx.destination);

      gainNode.gain.setValueAtTime(this.volume * 0.3, ctx.currentTime);

      switch (level) {
        case 1: // Attention - gentle double beep
          oscillator.frequency.setValueAtTime(880, ctx.currentTime);
          oscillator.type = 'sine';
          gainNode.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.3);
          oscillator.start(ctx.currentTime);
          oscillator.stop(ctx.currentTime + 0.3);
          break;

        case 2: // Warning - rising tone
          oscillator.frequency.setValueAtTime(660, ctx.currentTime);
          oscillator.frequency.linearRampToValueAtTime(1100, ctx.currentTime + 0.4);
          oscillator.type = 'triangle';
          gainNode.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.5);
          oscillator.start(ctx.currentTime);
          oscillator.stop(ctx.currentTime + 0.5);
          break;

        case 3: // Critical - urgent pulsing
          oscillator.frequency.setValueAtTime(1100, ctx.currentTime);
          oscillator.type = 'square';
          // Pulse effect
          for (let i = 0; i < 4; i++) {
            const t = ctx.currentTime + i * 0.2;
            gainNode.gain.setValueAtTime(this.volume * 0.25, t);
            gainNode.gain.exponentialRampToValueAtTime(0.01, t + 0.15);
          }
          oscillator.start(ctx.currentTime);
          oscillator.stop(ctx.currentTime + 0.8);
          break;

        default:
          oscillator.frequency.setValueAtTime(440, ctx.currentTime);
          oscillator.type = 'sine';
          gainNode.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.2);
          oscillator.start(ctx.currentTime);
          oscillator.stop(ctx.currentTime + 0.2);
      }
    } catch (e) {
      console.warn('[AudioService] Failed to play warning:', e);
    }
  }

  /**
   * Play a notification sound
   */
  playNotification() {
    if (!this.enabled) return;

    try {
      const ctx = this._getContext();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.frequency.setValueAtTime(523, ctx.currentTime); // C5
      osc.frequency.setValueAtTime(659, ctx.currentTime + 0.1); // E5
      osc.type = 'sine';
      gain.gain.setValueAtTime(this.volume * 0.2, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.25);

      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.25);
    } catch (e) {
      console.warn('[AudioService] Notification sound failed:', e);
    }
  }

  setEnabled(enabled) { this.enabled = enabled; }
  setVolume(vol) { this.volume = Math.max(0, Math.min(1, vol)); }

  /**
   * Resume AudioContext (needed after user interaction)
   */
  resume() {
    if (this.audioContext && this.audioContext.state === 'suspended') {
      this.audioContext.resume();
    }
  }
}

export const audioService = new AudioService();
export default audioService;
