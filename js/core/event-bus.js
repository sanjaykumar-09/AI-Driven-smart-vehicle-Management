/* ============================================================
   SmartGuard AI Agent — Event Bus (Pub/Sub)
   ============================================================ */

class EventBus {
  constructor() {
    this._listeners = new Map();
    this._history = [];
    this._maxHistory = 200;
  }

  /**
   * Subscribe to an event
   * @param {string} event - Event name
   * @param {Function} callback - Handler function
   * @param {object} [options] - { once: bool, priority: number }
   * @returns {Function} Unsubscribe function
   */
  on(event, callback, options = {}) {
    if (!this._listeners.has(event)) {
      this._listeners.set(event, []);
    }

    const listener = {
      callback,
      once: options.once || false,
      priority: options.priority || 0
    };

    const listeners = this._listeners.get(event);
    listeners.push(listener);
    // Sort by priority (higher first)
    listeners.sort((a, b) => b.priority - a.priority);

    // Return unsubscribe function
    return () => {
      const idx = listeners.indexOf(listener);
      if (idx > -1) listeners.splice(idx, 1);
    };
  }

  /**
   * Subscribe to an event once
   */
  once(event, callback) {
    return this.on(event, callback, { once: true });
  }

  /**
   * Emit an event
   * @param {string} event - Event name
   * @param {*} data - Event payload
   */
  emit(event, data) {
    const entry = {
      event,
      data,
      timestamp: Date.now()
    };

    // Store in history
    this._history.push(entry);
    if (this._history.length > this._maxHistory) {
      this._history.shift();
    }

    const listeners = this._listeners.get(event);
    if (!listeners) return;

    // Copy array to avoid mutation during iteration
    const toCall = [...listeners];
    const toRemove = [];

    for (const listener of toCall) {
      try {
        listener.callback(data);
      } catch (err) {
        console.error(`[EventBus] Error in handler for '${event}':`, err);
      }

      if (listener.once) {
        toRemove.push(listener);
      }
    }

    // Clean up once listeners
    for (const listener of toRemove) {
      const idx = listeners.indexOf(listener);
      if (idx > -1) listeners.splice(idx, 1);
    }
  }

  /**
   * Remove all listeners for an event
   */
  off(event) {
    this._listeners.delete(event);
  }

  /**
   * Remove all listeners
   */
  clear() {
    this._listeners.clear();
  }

  /**
   * Get recent event history
   */
  getHistory(event = null, limit = 20) {
    let history = this._history;
    if (event) {
      history = history.filter(h => h.event === event);
    }
    return history.slice(-limit);
  }
}

// Event name constants
export const EVENTS = {
  // Sensor updates
  SENSOR_UPDATE: 'sensor:update',
  SENSOR_BATCH: 'sensor:batch',

  // Risk system
  RISK_CHANGE: 'risk:change',
  RISK_ESCALATE: 'risk:escalate',
  RISK_DEESCALATE: 'risk:deescalate',

  // Agent events
  AGENT_ASSESSMENT: 'agent:assessment',
  AGENT_ACTION: 'agent:action',
  AGENT_ALERT: 'agent:alert',

  // Driver
  DRIVER_DROWSY: 'driver:drowsy',
  DRIVER_DISTRACTED: 'driver:distracted',
  DRIVER_ALCOHOL: 'driver:alcohol',
  DRIVER_ALERT: 'driver:alert',

  // Vehicle
  VEHICLE_HEALTH_UPDATE: 'vehicle:health:update',
  VEHICLE_FAULT: 'vehicle:fault',
  VEHICLE_MAINTENANCE: 'vehicle:maintenance',

  // Predictive
  PREDICTIVE_ANOMALY: 'predictive:anomaly',
  PREDICTIVE_TREND: 'predictive:trend',

  // Accident
  ACCIDENT_DETECTED: 'accident:detected',
  ACCIDENT_CONFIRMED: 'accident:confirmed',
  ACCIDENT_CANCELLED: 'accident:cancelled',
  ACCIDENT_COUNTDOWN: 'accident:countdown',

  // Emergency
  EMERGENCY_APPROACHING: 'emergency:approaching',
  EMERGENCY_PASSED: 'emergency:passed',
  EMERGENCY_NOTIFY: 'emergency:notify',

  // Road
  ROAD_HAZARD: 'road:hazard',
  ROAD_HAZARD_NEARBY: 'road:hazard:nearby',

  // Notifications
  NOTIFICATION_NEW: 'notification:new',
  NOTIFICATION_VOICE: 'notification:voice',
  NOTIFICATION_SOUND: 'notification:sound',

  // UI
  VIEW_CHANGE: 'ui:view:change',
  TOAST_SHOW: 'ui:toast:show',
  SCENARIO_CHANGE: 'scenario:change',
  SIMULATION_START: 'simulation:start',
  SIMULATION_STOP: 'simulation:stop'
};

// Singleton instance
export const eventBus = new EventBus();
export default eventBus;
