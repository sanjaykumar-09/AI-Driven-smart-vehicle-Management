/* ============================================================
   SmartGuard AI Agent — Road Intelligence Agent
   ============================================================ */

import { eventBus, EVENTS } from '../core/event-bus.js';
import { db } from '../data/db.js';

export class RoadIntelligenceAgent {
  constructor() {
    this.id = 'road-intelligence';
    this.name = 'Road Intelligence';
    this.icon = '🛣️';
    this.running = false;
    this.assessment = '';
    this.riskLevel = 0;
    this.readings = {};
    this.actionHistory = [];
    this.hazardMap = []; // In-memory hazard map
    this.maxHazards = 200;
    this.lastHazardType = null;
  }

  init() {
    eventBus.on(EVENTS.ROAD_HAZARD, (data) => {
      this._recordHazard(data);
    });
  }

  start() { this.running = true; }
  stop() { this.running = false; }

  process(data) {
    if (!this.running) return;

    const env = data.environment;
    const gps = env?.gps;

    this.readings = {
      'Traffic': env?.traffic || '—',
      'Weather': env?.weather || '—',
      'Hazards Logged': this.hazardMap.length.toString(),
      'Current Hazard': env?.hazard?.active ? env.hazard.type : 'None'
    };

    if (env?.hazard?.active) {
      const h = env.hazard;

      if (h.type !== this.lastHazardType) {
        this.lastHazardType = h.type;

        const severityLabel = h.severity === 'high' ? '⚠️ HIGH' : h.severity === 'medium' ? '🟡 MEDIUM' : '🟢 LOW';

        this.assessment = `Road hazard detected ahead.\n\nType: ${h.type}\nSeverity: ${severityLabel}\nLocation: ${gps ? `${gps.lat.toFixed(6)}, ${gps.lng.toFixed(6)}` : 'Current position'}\n\nAction:\n• Driver notified\n• Hazard recorded to road database\n• GPS location captured`;
        this.riskLevel = h.severity === 'high' ? 2 : 1;

        this._logAction(`Hazard: ${h.type} (${h.severity})`);

        // Add to hazard map
        if (gps) {
          this._addToHazardMap(h.type, h.severity, gps);
        }
      }
    } else {
      this.lastHazardType = null;

      // Check if any known hazards are nearby
      const nearby = this._checkNearbyHazards(gps);
      if (nearby.length > 0) {
        this.assessment = `No current hazards detected.\n\n${nearby.length} known hazard(s) in the area:\n${nearby.map(h => `• ${h.type} (${h.severity}) — ${h.distanceM.toFixed(0)}m away`).join('\n')}`;
        this.riskLevel = 0;
      } else {
        this.assessment = 'Road conditions appear clear. No hazards detected.\n\nContinuously monitoring for potholes, debris, obstacles, flooded roads, and construction zones.';
        this.riskLevel = 0;
      }
    }
  }

  _addToHazardMap(type, severity, gps) {
    const hazard = {
      type,
      severity,
      lat: gps.lat,
      lng: gps.lng,
      timestamp: Date.now(),
      reportCount: 1
    };

    // Check if similar hazard already exists nearby
    const existing = this.hazardMap.find(h =>
      h.type === type && this._distance(h, gps) < 50
    );

    if (existing) {
      existing.reportCount++;
      existing.timestamp = Date.now();
    } else {
      this.hazardMap.push(hazard);
      if (this.hazardMap.length > this.maxHazards) {
        this.hazardMap.shift();
      }
    }

    this._saveHazard(hazard);
  }

  _checkNearbyHazards(gps) {
    if (!gps) return [];

    return this.hazardMap
      .map(h => ({
        ...h,
        distanceM: this._distance(h, gps)
      }))
      .filter(h => h.distanceM < 500)
      .sort((a, b) => a.distanceM - b.distanceM)
      .slice(0, 5);
  }

  _distance(point1, point2) {
    // Haversine formula (simplified for short distances)
    const R = 6371000; // Earth radius in meters
    const dLat = (point2.lat - point1.lat) * Math.PI / 180;
    const dLng = (point2.lng - point1.lng) * Math.PI / 180;
    const a = Math.sin(dLat / 2) ** 2 +
              Math.cos(point1.lat * Math.PI / 180) * Math.cos(point2.lat * Math.PI / 180) *
              Math.sin(dLng / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  async _saveHazard(hazard) {
    try {
      await db.add(db.STORES.HAZARDS, {
        type: hazard.type,
        severity: hazard.severity,
        lat: hazard.lat,
        lng: hazard.lng,
        timestamp: hazard.timestamp
      });
    } catch (e) { /* silent */ }
  }

  async _recordHazard(data) {
    if (data.gps) {
      this._addToHazardMap(data.hazard, data.severity, data.gps);
    }
  }

  getHazardMap() {
    return [...this.hazardMap];
  }

  _logAction(desc) {
    this.actionHistory.push({
      time: new Date().toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit' }),
      desc
    });
    if (this.actionHistory.length > 50) this.actionHistory.shift();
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
      hazardMap: this.hazardMap,
      actionHistory: this.actionHistory.slice(-5)
    };
  }

  reset() {
    this.assessment = '';
    this.riskLevel = 0;
    this.readings = {};
    this.actionHistory = [];
    this.hazardMap = [];
    this.lastHazardType = null;
  }
}
