/* ============================================================
   SmartGuard AI Agent — Driver Safety Agent
   ============================================================ */

import { CONFIG } from '../config.js';
import { eventBus, EVENTS } from '../core/event-bus.js';
import { db } from '../data/db.js';

export class DriverSafetyAgent {
  constructor() {
    this.id = 'driver-safety';
    this.name = 'Driver Safety';
    this.icon = '👁️';
    this.running = false;
    this.assessment = '';
    this.riskLevel = 0;
    this.readings = {};
    this.actionHistory = [];
    this.drowsinessHistory = [];
    this.maxHistory = 50;
  }

  init() {
    // No special init needed
  }

  start() { this.running = true; }
  stop() { this.running = false; }

  process(data) {
    if (!this.running || !data.driver) return;

    const d = data.driver;
    const speed = data.vehicle?.speed || 0;

    this.readings = {
      'Eye Closure': d.eyesClosed ? `${(d.eyeClosureDuration / 1000).toFixed(1)}s` : 'Open',
      'Blink Rate': `${d.blinkRate.toFixed(0)} /min`,
      'Yawn Count': `${d.yawnCount} (5 min)`,
      'Head Deviation': `${d.headPoseDeviation.toFixed(0)}°`,
      'Drowsiness': `${(d.drowsinessScore * 100).toFixed(0)}%`,
      'Distraction': `${(d.distractionScore * 100).toFixed(0)}%`,
      'Alcohol (BAC)': d.alcoholLevel.toFixed(3),
      'Phone Detected': d.phoneDetected ? 'Yes' : 'No'
    };

    // Track drowsiness over time
    this.drowsinessHistory.push({
      score: d.drowsinessScore,
      timestamp: data.timestamp
    });
    if (this.drowsinessHistory.length > 60) this.drowsinessHistory.shift();

    // Generate assessment
    this._generateAssessment(d, speed);
  }

  _generateAssessment(d, speed) {
    const C = CONFIG.DRIVER;
    const issues = [];
    let level = 0;

    if (d.drowsinessScore >= C.DROWSINESS_SCORE_CRITICAL) {
      level = 3;
      issues.push('• Severe drowsiness detected');
    } else if (d.drowsinessScore >= C.DROWSINESS_SCORE_WARN) {
      level = Math.max(level, 2);
      issues.push('• Moderate drowsiness detected');
    }

    if (d.eyesClosed && d.eyeClosureDuration >= C.EYE_CLOSURE_WARN_MS) {
      level = Math.max(level, 2);
      issues.push(`• Prolonged eye closure (${(d.eyeClosureDuration / 1000).toFixed(1)}s)`);
    }

    if (d.yawnCount >= C.YAWN_CRITICAL_COUNT) {
      level = Math.max(level, 2);
      issues.push(`• Frequent yawning (${d.yawnCount} times)`);
    } else if (d.yawnCount >= C.YAWN_WARN_COUNT) {
      level = Math.max(level, 1);
      issues.push(`• Repeated yawning (${d.yawnCount} times)`);
    }

    if (d.distractionScore >= C.DISTRACTION_SCORE_CRITICAL) {
      level = Math.max(level, 3);
      issues.push('• High distraction level');
    } else if (d.distractionScore >= C.DISTRACTION_SCORE_WARN) {
      level = Math.max(level, 2);
      issues.push('• Driver distraction detected');
    }

    if (d.phoneDetected) {
      level = Math.max(level, 2);
      issues.push('• Phone use while driving');
    }

    if (d.alcoholLevel >= C.ALCOHOL_CRITICAL_LEVEL) {
      level = 3;
      issues.push(`• Alcohol level elevated (BAC: ${d.alcoholLevel.toFixed(3)})`);
    } else if (d.alcoholLevel >= C.ALCOHOL_WARN_LEVEL) {
      level = Math.max(level, 2);
      issues.push(`• Alcohol detected (BAC: ${d.alcoholLevel.toFixed(3)})`);
    }

    if (d.headPoseDeviation >= C.HEAD_POSE_DEVIATION_CRITICAL) {
      level = Math.max(level, 2);
      issues.push(`• Looking away from road (${d.headPoseDeviation.toFixed(0)}° deviation)`);
    }

    if (issues.length === 0) {
      this.assessment = 'Driver attention is normal. No safety concerns detected.';
      this.riskLevel = 0;
    } else {
      const header = level >= 3
        ? 'Driver attention is critically impaired.'
        : level >= 2
          ? 'Driver attention has decreased.'
          : 'Minor driver attention change detected.';

      const action = level >= 3
        ? 'Audible warning activated. Owner notification sent.'
        : level >= 2
          ? 'Audible warning activated.'
          : 'Monitoring closely.';

      this.assessment = `${header}\n\nDetected:\n${issues.join('\n')}\n\nVehicle speed: ${speed.toFixed(0)} km/h\n\nAction:\n${action}`;
      this.riskLevel = level;

      // Log significant events
      if (level >= 2) {
        this._logAction(`${CONFIG.RISK_LABELS[level]}: ${issues[0]}`);
        this._recordEvent(level, issues);
      }
    }
  }

  _logAction(desc) {
    this.actionHistory.push({
      time: new Date().toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit' }),
      desc
    });
    if (this.actionHistory.length > this.maxHistory) this.actionHistory.shift();
  }

  async _recordEvent(level, issues) {
    try {
      await db.add(db.STORES.EVENTS, {
        type: 'driver_safety',
        agentId: this.id,
        level,
        description: issues.join('; '),
        timestamp: Date.now()
      });
    } catch (e) { /* silent */ }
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
      actionHistory: this.actionHistory.slice(-5),
      drowsinessHistory: this.drowsinessHistory
    };
  }

  reset() {
    this.assessment = '';
    this.riskLevel = 0;
    this.readings = {};
    this.actionHistory = [];
    this.drowsinessHistory = [];
  }
}
