/* ============================================================
   SmartGuard AI Agent — Accident Response Agent
   ============================================================ */

import { CONFIG } from '../config.js';
import { eventBus, EVENTS } from '../core/event-bus.js';
import { db } from '../data/db.js';

export class AccidentResponseAgent {
  constructor() {
    this.id = 'accident-response';
    this.name = 'Accident Response';
    this.icon = '🚨';
    this.running = false;
    this.assessment = '';
    this.riskLevel = 0;
    this.readings = {};
    this.actionHistory = [];

    // Accident state
    this.accidentDetected = false;
    this.countdownActive = false;
    this.countdownSeconds = 0;
    this.countdownInterval = null;
    this.impactData = null;

    // Sudden braking filter
    this.speedHistory = [];
    this.maxSpeedHistory = 10;
  }

  init() {
    eventBus.on(EVENTS.ACCIDENT_CANCELLED, () => {
      this._cancelCountdown();
    });
  }

  start() { this.running = true; }
  stop() {
    this.running = false;
    this._cancelCountdown();
  }

  process(data) {
    if (!this.running || !data.vehicle) return;

    const v = data.vehicle;

    // Track speed history for sudden-change detection
    this.speedHistory.push(v.speed);
    if (this.speedHistory.length > this.maxSpeedHistory) this.speedHistory.shift();

    this.readings = {
      'Acceleration': `${v.accelerometerMagnitude.toFixed(1)}g`,
      'Speed': `${v.speed.toFixed(0)} km/h`,
      'Vibration': `${v.vibration.toFixed(2)}g`,
      'Accident Status': this.accidentDetected ? 'DETECTED' : 'None',
      'Countdown': this.countdownActive ? `${this.countdownSeconds}s` : '—'
    };

    if (this.countdownActive) {
      this.riskLevel = 3;
      return; // Don't re-evaluate during countdown
    }

    // Evaluate impact
    const gForce = v.accelerometerMagnitude;
    const speed = v.speed;
    const C = CONFIG.ACCIDENT;

    if (gForce >= C.IMPACT_THRESHOLD_G && speed >= C.MIN_SPEED_FOR_ACCIDENT) {
      // Check if this is sudden braking vs real impact
      const isSuddenBrake = this._isSuddenBraking();
      const speedDrop = this._getSpeedDrop();

      if (gForce >= C.IMPACT_CRITICAL_G || (gForce >= C.IMPACT_THRESHOLD_G && speedDrop >= C.SPEED_CHANGE_THRESHOLD)) {
        if (!isSuddenBrake || gForce >= C.IMPACT_CRITICAL_G) {
          this._detectAccident(gForce, speed, data.environment?.gps);
        }
      }
    }

    if (!this.accidentDetected && !this.countdownActive) {
      this.assessment = 'No accident indicators detected. Monitoring accelerometer, gyroscope, and speed patterns.';
      this.riskLevel = 0;
    }
  }

  _isSuddenBraking() {
    if (this.speedHistory.length < 3) return false;
    const recentSpeeds = this.speedHistory.slice(-3);
    // Sudden braking: gradual deceleration pattern
    return recentSpeeds[0] > recentSpeeds[1] && recentSpeeds[1] > recentSpeeds[2] &&
           (recentSpeeds[0] - recentSpeeds[2]) < CONFIG.ACCIDENT.SPEED_CHANGE_THRESHOLD;
  }

  _getSpeedDrop() {
    if (this.speedHistory.length < 3) return 0;
    const max = Math.max(...this.speedHistory.slice(-5));
    const min = Math.min(...this.speedHistory.slice(-2));
    return max - min;
  }

  _detectAccident(gForce, speed, gps) {
    this.accidentDetected = true;
    this.impactData = { gForce, speed, gps, timestamp: Date.now() };

    this.assessment = `⚠️ POSSIBLE ACCIDENT DETECTED\n\nImpact: ${gForce.toFixed(1)}g\nSpeed at impact: ${speed.toFixed(0)} km/h\nLocation: ${gps ? `${gps.lat.toFixed(6)}, ${gps.lng.toFixed(6)}` : 'Unknown'}\n\nCancellation countdown started (${CONFIG.ACCIDENT.CANCELLATION_COUNTDOWN_SEC} seconds).\nPress CANCEL if this is a false alarm.`;
    this.riskLevel = 3;

    this._logAction(`Accident detected: ${gForce.toFixed(1)}g impact`);

    // Start countdown
    this._startCountdown();

    eventBus.emit(EVENTS.ACCIDENT_DETECTED, this.impactData);
  }

  _startCountdown() {
    this.countdownActive = true;
    this.countdownSeconds = CONFIG.ACCIDENT.CANCELLATION_COUNTDOWN_SEC;

    this.countdownInterval = setInterval(() => {
      this.countdownSeconds--;

      eventBus.emit(EVENTS.ACCIDENT_COUNTDOWN, {
        seconds: this.countdownSeconds,
        impactData: this.impactData
      });

      if (this.countdownSeconds <= 0) {
        this._confirmAccident();
      }
    }, 1000);
  }

  _confirmAccident() {
    clearInterval(this.countdownInterval);
    this.countdownActive = false;

    this.assessment = `🚨 ACCIDENT CONFIRMED — EMERGENCY ALERT SENT\n\nImpact: ${this.impactData.gForce.toFixed(1)}g\nSpeed at impact: ${this.impactData.speed.toFixed(0)} km/h\nLocation: ${this.impactData.gps ? `${this.impactData.gps.lat.toFixed(6)}, ${this.impactData.gps.lng.toFixed(6)}` : 'Unknown'}\n\nActions taken:\n• Emergency notification sent\n• GPS location shared\n• Event data recorded`;

    this._logAction('Accident confirmed. Emergency alert dispatched.');
    this._recordAccident();

    eventBus.emit(EVENTS.ACCIDENT_CONFIRMED, this.impactData);
    eventBus.emit(EVENTS.TOAST_SHOW, {
      title: '🚨 Emergency Alert Sent',
      message: 'Accident confirmed. Emergency services notified with GPS location.',
      level: 3
    });
  }

  _cancelCountdown() {
    if (this.countdownInterval) {
      clearInterval(this.countdownInterval);
      this.countdownInterval = null;
    }
    this.countdownActive = false;
    this.accidentDetected = false;
    this.countdownSeconds = 0;
    this.impactData = null;
    this.riskLevel = 0;
    this.assessment = 'Accident alert cancelled. Resuming normal monitoring.';
    this._logAction('Accident alert cancelled by driver.');

    eventBus.emit(EVENTS.TOAST_SHOW, {
      title: 'Alert Cancelled',
      message: 'Accident alert has been cancelled.',
      level: 0
    });
  }

  async _recordAccident() {
    try {
      await db.add(db.STORES.EVENTS, {
        type: 'accident',
        agentId: this.id,
        level: 3,
        description: `Accident confirmed. Impact: ${this.impactData.gForce.toFixed(1)}g`,
        gps: this.impactData.gps,
        speed: this.impactData.speed,
        timestamp: Date.now()
      });
    } catch (e) { /* silent */ }
  }

  cancelAccident() {
    this._cancelCountdown();
    eventBus.emit(EVENTS.ACCIDENT_CANCELLED);
  }

  getStatus() {
    return {
      id: this.id,
      name: this.name,
      icon: this.icon,
      running: this.running,
      riskLevel: this.riskLevel,
      assessment: this.assessment,
      readings: this.readings,
      accidentDetected: this.accidentDetected,
      countdownActive: this.countdownActive,
      countdownSeconds: this.countdownSeconds,
      actionHistory: this.actionHistory.slice(-5)
    };
  }

  _logAction(desc) {
    this.actionHistory.push({
      time: new Date().toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit' }),
      desc
    });
    if (this.actionHistory.length > 50) this.actionHistory.shift();
  }

  reset() {
    this._cancelCountdown();
    this.assessment = '';
    this.riskLevel = 0;
    this.readings = {};
    this.actionHistory = [];
    this.accidentDetected = false;
    this.impactData = null;
    this.speedHistory = [];
  }
}
