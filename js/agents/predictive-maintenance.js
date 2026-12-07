/* ============================================================
   SmartGuard AI Agent — Predictive Maintenance Agent
   ============================================================ */

import { trendAnalyzer } from '../data/trend-analyzer.js';
import { db } from '../data/db.js';

export class PredictiveMaintenanceAgent {
  constructor() {
    this.id = 'predictive-maintenance';
    this.name = 'Predictive Maintenance';
    this.icon = '🔧';
    this.running = false;
    this.assessment = '';
    this.riskLevel = 0;
    this.readings = {};
    this.actionHistory = [];
    this.predictions = [];
    this.recordCounter = 0;
    this.analyzeCounter = 0;
  }

  init() {}
  start() { this.running = true; }
  stop() { this.running = false; }

  process(data) {
    if (!this.running) return;

    // Record sensor snapshot every 5 ticks (~5 sec)
    this.recordCounter++;
    if (this.recordCounter % 5 === 0) {
      trendAnalyzer.recordSnapshot(data);
    }

    // Run analysis every 15 ticks (~15 sec)
    this.analyzeCounter++;
    if (this.analyzeCounter % 15 === 0) {
      this._runAnalysis();
    }
  }

  async _runAnalysis() {
    try {
      const results = await trendAnalyzer.getFullAnalysis();
      this.predictions = results.filter(r => r.trend !== 'insufficient_data');

      const dangerous = results.filter(r => r.isDangerous);
      const anomalies = results.filter(r => r.anomaly);

      let level = 0;
      const issues = [];

      for (const d of dangerous) {
        level = Math.max(level, 2);
        issues.push(`${d.label} is ${d.trend} at a rate of ${d.rate} ${d.unit}/sec.`);
      }

      for (const a of anomalies) {
        level = Math.max(level, 1);
        issues.push(`Anomalous reading detected for ${a.label}.`);
      }

      this.riskLevel = level;
      this.readings = {};

      for (const r of this.predictions) {
        this.readings[r.label] = {
          value: `${r.trend} (${r.currentAvg || '—'} ${r.unit})`,
          status: r.isDangerous ? 'abnormal' : r.anomaly ? 'attention' : 'normal'
        };
      }

      if (issues.length === 0) {
        this.assessment = 'No concerning trends detected. All metrics are stable or within normal variation.\n\nHistorical analysis is active and monitoring for gradual changes.';
      } else {
        this.assessment = `Predictive analysis has identified ${issues.length} concern(s):\n\n${issues.map(i => `• ${i}`).join('\n')}\n\nRecommendation:\nSchedule inspection for the affected components before the next long trip.`;

        for (const issue of issues) {
          this._logAction(issue.substring(0, 60));
          this._recordMaintenance(issue);
        }
      }
    } catch (e) {
      // Analysis may fail with insufficient data early on
      this.assessment = 'Collecting sensor data for trend analysis. Results will appear after sufficient data is gathered.';
    }
  }

  _logAction(desc) {
    this.actionHistory.push({
      time: new Date().toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit' }),
      desc
    });
    if (this.actionHistory.length > 50) this.actionHistory.shift();
  }

  async _recordMaintenance(description) {
    try {
      await db.add(db.STORES.MAINTENANCE, {
        component: description.split(' ')[0],
        description,
        status: 'pending',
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
      predictions: this.predictions,
      actionHistory: this.actionHistory.slice(-5)
    };
  }

  reset() {
    this.assessment = '';
    this.riskLevel = 0;
    this.readings = {};
    this.predictions = [];
    this.actionHistory = [];
    this.recordCounter = 0;
    this.analyzeCounter = 0;
  }
}
