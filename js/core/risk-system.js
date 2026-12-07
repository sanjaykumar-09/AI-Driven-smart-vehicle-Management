/* ============================================================
   SmartGuard AI Agent — Risk System
   ============================================================ */

import { CONFIG } from '../config.js';
import { eventBus, EVENTS } from './event-bus.js';

class RiskSystem {
  constructor() {
    this.currentLevel = 0;
    this.previousLevel = 0;
    this.reasons = [];
    this.agentRisks = new Map(); // agent -> { level, reasons }
    this.history = [];
    this.maxHistory = 100;
  }

  /**
   * Update risk assessment from a specific agent
   */
  updateAgentRisk(agentId, level, reasons = []) {
    this.agentRisks.set(agentId, {
      level: Math.min(level, 3),
      reasons,
      timestamp: Date.now()
    });

    this._recalculate();
  }

  /**
   * Clear risk for a specific agent
   */
  clearAgentRisk(agentId) {
    this.agentRisks.set(agentId, {
      level: 0,
      reasons: [],
      timestamp: Date.now()
    });
    this._recalculate();
  }

  /**
   * Recalculate the overall risk level from all agents
   */
  _recalculate() {
    this.previousLevel = this.currentLevel;

    // Overall risk = maximum risk from any agent
    let maxLevel = 0;
    const allReasons = [];

    for (const [agentId, risk] of this.agentRisks) {
      if (risk.level > maxLevel) {
        maxLevel = risk.level;
      }
      if (risk.level > 0 && risk.reasons.length > 0) {
        allReasons.push(...risk.reasons.map(r => ({
          agent: agentId,
          text: r,
          level: risk.level
        })));
      }
    }

    // Count agents with elevated risk for compound escalation
    let elevatedCount = 0;
    for (const [, risk] of this.agentRisks) {
      if (risk.level >= 1) elevatedCount++;
    }

    // If multiple agents are at WARNING, escalate to CRITICAL
    if (elevatedCount >= 3 && maxLevel >= 2) {
      maxLevel = 3;
      allReasons.push({
        agent: 'system',
        text: 'Multiple vehicle subsystems showing abnormal readings.',
        level: 3
      });
    }

    this.currentLevel = maxLevel;
    this.reasons = allReasons;

    // Check if level changed
    if (this.currentLevel !== this.previousLevel) {
      const changeEntry = {
        from: this.previousLevel,
        to: this.currentLevel,
        reasons: [...allReasons],
        timestamp: Date.now()
      };

      this.history.push(changeEntry);
      if (this.history.length > this.maxHistory) {
        this.history.shift();
      }

      // Emit risk change event
      eventBus.emit(EVENTS.RISK_CHANGE, {
        level: this.currentLevel,
        previousLevel: this.previousLevel,
        label: CONFIG.RISK_LABELS[this.currentLevel],
        reasons: allReasons,
        explanation: this.getExplanation()
      });

      if (this.currentLevel > this.previousLevel) {
        eventBus.emit(EVENTS.RISK_ESCALATE, changeEntry);
      } else {
        eventBus.emit(EVENTS.RISK_DEESCALATE, changeEntry);
      }
    }
  }

  /**
   * Get human-readable explanation for current risk level
   */
  getExplanation() {
    if (this.currentLevel === 0) {
      return CONFIG.RISK_DESCRIPTIONS[0];
    }

    const label = CONFIG.RISK_LABELS[this.currentLevel];
    const reasonTexts = this.reasons
      .filter(r => r.level >= this.currentLevel - 1)
      .map(r => r.text);

    const uniqueReasons = [...new Set(reasonTexts)];

    return `Risk Level: ${label}\n\nReason:\n${uniqueReasons.join('\n')}\n\nRecommended action:\n${this._getRecommendation()}`;
  }

  _getRecommendation() {
    switch (this.currentLevel) {
      case 1: return 'Monitor the situation. No immediate action required.';
      case 2: return 'Address the issue when safe. Consider reducing speed and pulling over if the situation worsens.';
      case 3: return 'Immediate action required. Pull over safely as soon as possible.';
      default: return 'Continue driving safely.';
    }
  }

  /**
   * Get current state summary
   */
  getState() {
    return {
      level: this.currentLevel,
      label: CONFIG.RISK_LABELS[this.currentLevel],
      icon: CONFIG.RISK_ICONS[this.currentLevel],
      reasons: [...this.reasons],
      agentRisks: Object.fromEntries(this.agentRisks),
      explanation: this.getExplanation()
    };
  }

  /**
   * Get risk history
   */
  getHistory(limit = 20) {
    return this.history.slice(-limit);
  }

  /**
   * Reset all risk
   */
  reset() {
    this.currentLevel = 0;
    this.previousLevel = 0;
    this.reasons = [];
    this.agentRisks.clear();
    this.history = [];

    eventBus.emit(EVENTS.RISK_CHANGE, {
      level: 0,
      previousLevel: 0,
      label: 'NORMAL',
      reasons: [],
      explanation: CONFIG.RISK_DESCRIPTIONS[0]
    });
  }
}

export const riskSystem = new RiskSystem();
export default riskSystem;
