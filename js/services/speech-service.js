/* ============================================================
   SmartGuard AI Agent — Speech Service
   ============================================================ */

class SpeechService {
  constructor() {
    this.enabled = true;
    this.rate = 1.0;
    this.queue = [];
    this.speaking = false;
    this.synth = window.speechSynthesis || null;
    this.lastSpokenKey = '';
    this.lastSpokenTime = 0;
    this.cooldownMs = 8000; // Don't repeat same message within 8 sec
  }

  /**
   * Speak a message (queued)
   */
  speak(text, priority = 1) {
    if (!this.enabled || !this.synth) return;

    // Deduplicate within cooldown
    const key = text.substring(0, 50);
    const now = Date.now();
    if (key === this.lastSpokenKey && (now - this.lastSpokenTime) < this.cooldownMs) {
      return;
    }
    this.lastSpokenKey = key;
    this.lastSpokenTime = now;

    // High priority: cancel current speech
    if (priority >= 3) {
      this.synth.cancel();
      this.queue = [];
    }

    this.queue.push({ text, priority });

    if (!this.speaking) {
      this._processQueue();
    }
  }

  _processQueue() {
    if (this.queue.length === 0) {
      this.speaking = false;
      return;
    }

    this.speaking = true;

    // Sort by priority (highest first)
    this.queue.sort((a, b) => b.priority - a.priority);
    const item = this.queue.shift();

    const utterance = new SpeechSynthesisUtterance(item.text);
    utterance.rate = this.rate;
    utterance.pitch = 1.0;
    utterance.volume = 0.8;

    // Try to use a natural voice
    const voices = this.synth.getVoices();
    const preferred = voices.find(v =>
      v.lang.startsWith('en') && (v.name.includes('Google') || v.name.includes('Natural') || v.name.includes('Samantha'))
    ) || voices.find(v => v.lang.startsWith('en'));

    if (preferred) {
      utterance.voice = preferred;
    }

    utterance.onend = () => {
      this._processQueue();
    };

    utterance.onerror = () => {
      this._processQueue();
    };

    this.synth.speak(utterance);
  }

  /**
   * Stop all speech
   */
  stop() {
    if (this.synth) {
      this.synth.cancel();
    }
    this.queue = [];
    this.speaking = false;
  }

  setEnabled(enabled) { this.enabled = enabled; }
  setRate(rate) { this.rate = Math.max(0.5, Math.min(2, rate)); }
}

export const speechService = new SpeechService();
export default speechService;
