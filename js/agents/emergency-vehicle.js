/* ============================================================
   SmartGuard AI Agent — Emergency Vehicle Agent
   ============================================================ */

import { CONFIG } from '../config.js';
import { eventBus, EVENTS } from '../core/event-bus.js';

export class EmergencyVehicleAgent {
  constructor() {
    this.id = 'emergency-vehicle';
    this.name = 'Emergency Vehicle';
    this.icon = '🚑';
    this.running = false;
    this.assessment = '';
    this.riskLevel = 0;
    this.readings = {};
    this.actionHistory = [];
    this.emergencyActive = false;
    this.lastNotifiedDistance = null;
  }

  init() {}
  start() { this.running = true; }
  stop() { this.running = false; }

  process(data) {
    if (!this.running) return;

    const emergency = data.emergency;
    const vehicleGps = data.environment?.gps;

    if (!emergency || !emergency.active) {
      if (this.emergencyActive) {
        this.emergencyActive = false;
        this.assessment = 'Emergency vehicle has passed. Resuming normal operation.';
        this.riskLevel = 0;
        this._logAction('Emergency vehicle passed.');
        eventBus.emit(EVENTS.EMERGENCY_PASSED);
      } else {
        this.assessment = 'No emergency vehicles detected in the vicinity. Monitoring active.';
        this.riskLevel = 0;
      }

      this.readings = {
        'Status': 'Clear',
        'Emergency Type': '—',
        'Distance': '—',
        'ETA': '—'
      };
      return;
    }

    // Emergency vehicle detected
    this.emergencyActive = true;
    const dist = emergency.distance;
    const eta = emergency.eta;

    this.readings = {
      'Status': 'ACTIVE',
      'Emergency Type': emergency.type || 'Unknown',
      'Distance': dist != null ? `${dist.toFixed(0)}m` : 'Unknown',
      'ETA': eta != null ? `${eta}s` : 'Unknown',
      'Vehicle Location': emergency.location
        ? `${emergency.location.lat.toFixed(4)}, ${emergency.location.lng.toFixed(4)}`
        : '—'
    };

    // Determine risk level based on distance
    const C = CONFIG.EMERGENCY;

    if (dist != null && dist <= C.INTERSECTION_CHECK_RADIUS_M) {
      this.riskLevel = 2;
      this.assessment = `🚨 Emergency vehicle very close — approximately ${dist.toFixed(0)} meters away.\n\nType: ${emergency.type || 'Emergency vehicle'}\nETA: ${eta || 'Imminent'} seconds\n\nRecommended action:\nClear the lane immediately. Slow down and move to the side of the road.\n\nTraffic signal suggestion:\nPrioritize emergency vehicle at upcoming intersections.`;

      // Notify traffic signal controller
      this._notifyTrafficSignal(emergency, vehicleGps);
    } else if (dist != null && dist <= C.NOTIFICATION_RADIUS_M) {
      this.riskLevel = 1;
      this.assessment = `Emergency vehicle approaching — approximately ${dist.toFixed(0)} meters away.\n\nType: ${emergency.type || 'Emergency vehicle'}\nETA: approximately ${eta || '—'} seconds\n\nRecommended action:\nBe prepared to clear the lane safely.`;
    } else {
      this.riskLevel = 1;
      this.assessment = `Emergency vehicle detected in the area.\n\nType: ${emergency.type || 'Emergency vehicle'}\n\nStay alert and be prepared to yield.`;
    }

    // Don't spam notifications — only when distance bracket changes
    const distBracket = dist != null ? Math.floor(dist / 100) : null;
    if (distBracket !== this.lastNotifiedDistance) {
      this.lastNotifiedDistance = distBracket;
      this._logAction(`Emergency ${emergency.type || 'vehicle'}: ${dist?.toFixed(0) || '?'}m away`);

      eventBus.emit(EVENTS.EMERGENCY_APPROACHING, {
        type: emergency.type,
        distance: dist,
        eta: eta,
        location: emergency.location
      });
    }
  }

  _notifyTrafficSignal(emergency, vehicleGps) {
    // Simulated traffic signal control
    eventBus.emit(EVENTS.EMERGENCY_NOTIFY, {
      type: 'traffic_signal',
      message: `Set signal GREEN for emergency vehicle approach from direction: ${this._estimateDirection(emergency.location, vehicleGps)}`,
      emergency
    });
  }

  _estimateDirection(emergencyLoc, vehicleLoc) {
    if (!emergencyLoc || !vehicleLoc) return 'unknown';
    const dlat = emergencyLoc.lat - vehicleLoc.lat;
    const dlng = emergencyLoc.lng - vehicleLoc.lng;

    if (Math.abs(dlat) > Math.abs(dlng)) {
      return dlat > 0 ? 'North' : 'South';
    }
    return dlng > 0 ? 'East' : 'West';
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
      emergencyActive: this.emergencyActive,
      actionHistory: this.actionHistory.slice(-5)
    };
  }

  reset() {
    this.assessment = '';
    this.riskLevel = 0;
    this.readings = {};
    this.actionHistory = [];
    this.emergencyActive = false;
    this.lastNotifiedDistance = null;
  }
}
