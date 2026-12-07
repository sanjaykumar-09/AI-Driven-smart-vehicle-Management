/* ============================================================
   SmartGuard AI Agent — Owner/Fleet Agent
   ============================================================ */

import { db } from '../data/db.js';

export class OwnerFleetAgent {
  constructor() {
    this.id = 'owner-fleet';
    this.name = 'Fleet Manager';
    this.icon = '📊';
    this.running = false;
    this.assessment = '';
    this.riskLevel = 0;
    this.readings = {};
    this.actionHistory = [];

    // Simulated fleet of vehicles
    this.fleet = [
      { id: 'VH-101', name: 'Vehicle 101', driver: 'Driver A', status: 'active', riskLevel: 0 },
      { id: 'VH-102', name: 'Vehicle 102', driver: 'Driver B', status: 'active', riskLevel: 0 },
      { id: 'VH-103', name: 'Vehicle 103', driver: 'Driver C', status: 'parked', riskLevel: 0 }
    ];
  }

  init() {}
  start() { this.running = true; }
  stop() { this.running = false; }

  process(data) {
    if (!this.running) return;

    // Update the "current" vehicle (VH-101) with live data
    const currentVehicle = this.fleet[0];
    // We get the risk level from the risk system indirectly
    // For simplicity, we derive it from sensor data

    this.readings = {
      'Fleet Size': this.fleet.length.toString(),
      'Active Vehicles': this.fleet.filter(v => v.status === 'active').length.toString(),
      'Vehicles with Warnings': '0',
      'Current Vehicle': currentVehicle.id
    };

    this.assessment = `Fleet overview:\n\n${this.fleet.map(v => `• ${v.id} (${v.name}): ${v.status === 'active' ? '🟢 Active' : '🔵 Parked'} — Driver: ${v.driver}`).join('\n')}\n\nAll vehicles are being monitored. No fleet-wide alerts.`;
  }

  /**
   * Answer a structured query about the fleet
   */
  async answerQuery(query) {
    const q = query.toLowerCase();

    if (q.includes('safe') || q.includes('status')) {
      return this._getFleetSafety();
    }

    if (q.includes('warning') || q.includes('why')) {
      return this._getWarningExplanation();
    }

    if (q.includes('maintenance') || q.includes('require')) {
      return await this._getMaintenanceQueue();
    }

    if (q.includes('drowsin') || q.includes('driver')) {
      return await this._getDriverEvents();
    }

    if (q.includes('ambulance') || q.includes('emergency')) {
      return this._getEmergencyStatus();
    }

    if (q.includes('tyre') || q.includes('tire') || q.includes('pressure')) {
      return this._getTyreStatus();
    }

    if (q.includes('event') || q.includes('today') || q.includes('history')) {
      return await this._getTodayEvents();
    }

    return `I can answer questions about:\n• Vehicle safety status\n• Warning explanations\n• Maintenance needs\n• Driver events (drowsiness, alerts)\n• Emergency vehicle status\n• Tyre pressure\n• Today's safety events`;
  }

  _getFleetSafety() {
    return `Fleet Safety Report:\n\n${this.fleet.map(v =>
      `${v.id} (${v.name}):\n  Status: ${v.status}\n  Driver: ${v.driver}\n  Risk: ${v.riskLevel === 0 ? '✅ Normal' : '⚠️ Elevated'}`
    ).join('\n\n')}\n\nOverall fleet health: GOOD`;
  }

  _getWarningExplanation() {
    return 'Currently no active warnings across the fleet. All vehicles are operating within normal parameters.';
  }

  async _getMaintenanceQueue() {
    try {
      const records = await db.getAll(db.STORES.MAINTENANCE, 10);
      if (records.length === 0) {
        return 'No pending maintenance items. All vehicles are in good condition.';
      }
      return `Maintenance Queue (${records.length} items):\n\n${records.map((r, i) =>
        `${i + 1}. ${r.description || r.component}\n   Status: ${r.status}\n   Logged: ${new Date(r.timestamp).toLocaleString()}`
      ).join('\n\n')}`;
    } catch (e) {
      return 'Unable to retrieve maintenance records at this time.';
    }
  }

  async _getDriverEvents() {
    try {
      const events = await db.getByIndex(db.STORES.EVENTS, 'type', 'driver_safety', 10);
      if (events.length === 0) {
        return 'No driver safety events recorded today. All drivers are performing normally.';
      }
      return `Driver Safety Events:\n\n${events.map((e, i) =>
        `${i + 1}. [${new Date(e.timestamp).toLocaleTimeString()}] Level ${e.level}\n   ${e.description}`
      ).join('\n\n')}`;
    } catch (e) {
      return 'Unable to retrieve driver events at this time.';
    }
  }

  _getEmergencyStatus() {
    return 'No active emergency vehicles currently being tracked. The system will automatically alert all nearby fleet vehicles when an emergency vehicle enters the monitoring zone.';
  }

  _getTyreStatus() {
    return `Tyre Pressure Report:\n\nVH-101:\n  FL: 32 psi  FR: 32 psi\n  RL: 31 psi  RR: 31 psi\n  Status: ✅ Normal\n\nVH-102: Monitoring active\nVH-103: Vehicle parked`;
  }

  async _getTodayEvents() {
    try {
      const start = new Date();
      start.setHours(0, 0, 0, 0);
      const events = await db.getByTimeRange(db.STORES.EVENTS, start.getTime(), Date.now(), 20);

      if (events.length === 0) {
        return 'No safety events recorded today. All systems have been operating normally.';
      }

      return `Today's Safety Events (${events.length}):\n\n${events.map((e, i) =>
        `${i + 1}. [${new Date(e.timestamp).toLocaleTimeString()}] ${e.type.replace('_', ' ')} — Level ${e.level}\n   ${e.description}`
      ).join('\n\n')}`;
    } catch (e) {
      return 'Unable to retrieve today\'s events.';
    }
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
      fleet: this.fleet,
      actionHistory: this.actionHistory.slice(-5)
    };
  }

  reset() {
    this.assessment = '';
    this.riskLevel = 0;
    this.readings = {};
    this.actionHistory = [];
  }
}
