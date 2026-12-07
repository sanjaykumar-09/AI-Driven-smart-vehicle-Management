/* ============================================================
   SmartGuard AI Agent — Dashboard View
   ============================================================ */

import { CONFIG } from '../config.js';
import { eventBus, EVENTS } from '../core/event-bus.js';
import { riskSystem } from '../core/risk-system.js';
import { Gauge } from './gauge.js';
import { StreamingChart } from './charts.js';

class DashboardView {
  constructor() {
    this.gauges = {};
    this.charts = {};
    this.eventFeed = [];
    this.maxFeedItems = CONFIG.UI.EVENT_FEED_MAX;
    this.initialized = false;
  }

  init() {
    if (this.initialized) return;
    this.initialized = true;

    this._createGauges();
    this._createCharts();
    this._setupListeners();
  }

  _createGauges() {
    const gaugeConfigs = [
      { id: 'gauge-speed', label: 'Speed', unit: 'km/h', min: 0, max: 200, warn: 100, critical: 130 },
      { id: 'gauge-rpm', label: 'RPM', unit: 'rpm', min: 0, max: 8000, warn: 5500, critical: 6500 },
      { id: 'gauge-engine-temp', label: 'Engine', unit: '°C', min: 50, max: 140, warn: 110, critical: 120 },
      { id: 'gauge-coolant', label: 'Coolant', unit: '°C', min: 50, max: 140, warn: 110, critical: 120 }
    ];

    for (const cfg of gaugeConfigs) {
      const el = document.getElementById(cfg.id);
      if (el) {
        this.gauges[cfg.id] = new Gauge(el, {
          min: cfg.min,
          max: cfg.max,
          label: cfg.label,
          unit: cfg.unit,
          warnThreshold: cfg.warn,
          criticalThreshold: cfg.critical,
          size: 140
        });
      }
    }
  }

  _createCharts() {
    // Temperature chart
    if (document.getElementById('chart-temp')) {
      this.charts.temp = new StreamingChart('chart-temp', {
        datasets: [
          { label: 'Engine °C', borderColor: '#ef4444' },
          { label: 'Coolant °C', borderColor: '#38bdf8' }
        ],
        yMin: 50,
        yMax: 140,
        maxPoints: 60
      });
    }

    // Driver chart
    if (document.getElementById('chart-driver')) {
      this.charts.driver = new StreamingChart('chart-driver', {
        datasets: [
          { label: 'Drowsiness %', borderColor: '#a78bfa' },
          { label: 'Distraction %', borderColor: '#fbbf24' }
        ],
        yMin: 0,
        yMax: 100,
        maxPoints: 60
      });
    }
  }

  _setupListeners() {
    eventBus.on(EVENTS.SENSOR_UPDATE, (data) => this._updateDashboard(data));
    eventBus.on(EVENTS.RISK_CHANGE, (data) => this._updateRiskBanner(data));

    // Feed events
    const feedEvents = [
      EVENTS.AGENT_ALERT, EVENTS.DRIVER_DROWSY, EVENTS.VEHICLE_FAULT,
      EVENTS.ACCIDENT_DETECTED, EVENTS.EMERGENCY_APPROACHING,
      EVENTS.ROAD_HAZARD, EVENTS.NOTIFICATION_NEW, EVENTS.RISK_CHANGE
    ];

    for (const evt of feedEvents) {
      eventBus.on(evt, (data) => this._addFeedItem(evt, data));
    }
  }

  _updateDashboard(data) {
    if (!data) return;

    const v = data.vehicle;
    const d = data.driver;

    // Update gauges
    if (this.gauges['gauge-speed']) this.gauges['gauge-speed'].update(v?.speed || 0);
    if (this.gauges['gauge-rpm']) this.gauges['gauge-rpm'].update(v?.rpm || 0);
    if (this.gauges['gauge-engine-temp']) this.gauges['gauge-engine-temp'].update(v?.engineTemp || 0);
    if (this.gauges['gauge-coolant']) this.gauges['gauge-coolant'].update(v?.coolantTemp || 0);

    // Update metric cards
    this._updateMetric('metric-oil-pressure', v?.oilPressure, 'psi', v?.oilPressure <= CONFIG.VEHICLE.OIL_PRESSURE_WARN);
    this._updateMetric('metric-battery', v?.batteryVoltage, 'V', v?.batteryVoltage <= CONFIG.VEHICLE.BATTERY_VOLTAGE_WARN);
    this._updateMetric('metric-vibration', v?.vibration, 'g', v?.vibration >= CONFIG.VEHICLE.VIBRATION_WARN);
    this._updateMetric('metric-tyre-fl', v?.tyrePressure?.frontLeft, 'psi', v?.tyrePressure?.frontLeft <= CONFIG.VEHICLE.TYRE_PRESSURE_WARN);
    this._updateMetric('metric-tyre-fr', v?.tyrePressure?.frontRight, 'psi', v?.tyrePressure?.frontRight <= CONFIG.VEHICLE.TYRE_PRESSURE_WARN);
    this._updateMetric('metric-tyre-rl', v?.tyrePressure?.rearLeft, 'psi', v?.tyrePressure?.rearLeft <= CONFIG.VEHICLE.TYRE_PRESSURE_WARN);
    this._updateMetric('metric-tyre-rr', v?.tyrePressure?.rearRight, 'psi', v?.tyrePressure?.rearRight <= CONFIG.VEHICLE.TYRE_PRESSURE_WARN);
    this._updateMetric('metric-drowsiness', d?.drowsinessScore * 100, '%', d?.drowsinessScore >= CONFIG.DRIVER.DROWSINESS_SCORE_WARN);
    this._updateMetric('metric-alcohol', d?.alcoholLevel, 'BAC', d?.alcoholLevel >= CONFIG.DRIVER.ALCOHOL_WARN_LEVEL);

    // Update charts
    const timeLabel = new Date().toLocaleTimeString('en-US', { hour12: false, minute: '2-digit', second: '2-digit' });

    if (this.charts.temp) {
      this.charts.temp.push(timeLabel, v?.engineTemp || 0, v?.coolantTemp || 0);
    }
    if (this.charts.driver) {
      this.charts.driver.push(timeLabel, (d?.drowsinessScore || 0) * 100, (d?.distractionScore || 0) * 100);
    }

    // Update GPS display
    const gpsEl = document.getElementById('metric-gps');
    if (gpsEl && data.environment?.gps) {
      gpsEl.textContent = `${data.environment.gps.lat.toFixed(4)}, ${data.environment.gps.lng.toFixed(4)}`;
    }
  }

  _updateMetric(id, value, unit, isAbnormal) {
    const el = document.getElementById(id);
    if (!el || value == null) return;

    const valueEl = el.querySelector('.metric-value') || el;
    valueEl.innerHTML = `${typeof value === 'number' ? value.toFixed(1) : value}<span class="unit">${unit}</span>`;

    const statusEl = el.querySelector('.metric-status');
    if (statusEl) {
      statusEl.className = 'metric-status ' + (isAbnormal ? 'warning' : 'normal');
    }
  }

  _updateRiskBanner(data) {
    const banner = document.getElementById('risk-banner');
    if (!banner) return;

    // Remove old level classes
    banner.className = 'risk-banner';
    banner.classList.add(`level-${data.level}`);

    const iconEl = banner.querySelector('.risk-icon');
    const levelText = banner.querySelector('.risk-level-text');
    const reasonText = banner.querySelector('.risk-reason');

    if (iconEl) iconEl.textContent = CONFIG.RISK_ICONS[data.level];
    if (levelText) levelText.textContent = `Level ${data.level} — ${data.label}`;
    if (reasonText) {
      const mainReason = data.reasons.length > 0
        ? data.reasons[0].text
        : CONFIG.RISK_DESCRIPTIONS[data.level];
      reasonText.textContent = mainReason;
    }
  }

  _addFeedItem(eventType, data) {
    const feedContainer = document.getElementById('event-feed');
    if (!feedContainer) return;

    const level = data.level != null ? data.level : 0;
    const levelClass = ['normal', 'attention', 'warning', 'critical'][level] || 'normal';

    let title = '';
    let desc = '';

    switch (eventType) {
      case EVENTS.RISK_CHANGE:
        title = `Risk Level → ${data.label}`;
        desc = data.reasons?.[0]?.text || CONFIG.RISK_DESCRIPTIONS[data.level];
        break;
      case EVENTS.NOTIFICATION_NEW:
        title = data.title || 'Notification';
        desc = data.message || '';
        break;
      case EVENTS.ACCIDENT_DETECTED:
        title = '💥 Accident Detected';
        desc = `Impact: ${data.gForce?.toFixed(1)}g at ${data.speed?.toFixed(0)} km/h`;
        break;
      case EVENTS.EMERGENCY_APPROACHING:
        title = '🚑 Emergency Vehicle';
        desc = `${data.type || 'Emergency'} — ${data.distance?.toFixed(0)}m away`;
        break;
      case EVENTS.ROAD_HAZARD:
        title = '🛣️ Road Hazard';
        desc = `${data.hazard} (${data.severity})`;
        break;
      default:
        title = eventType.split(':').pop();
        desc = data.message || data.description || '';
    }

    const time = new Date().toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit' });

    const item = document.createElement('div');
    item.className = 'event-item';
    item.innerHTML = `
      <span class="event-time">${time}</span>
      <span class="event-indicator ${levelClass}"></span>
      <div class="event-content">
        <div class="event-title">${title}</div>
        <div class="event-desc">${desc}</div>
      </div>
    `;

    feedContainer.insertBefore(item, feedContainer.firstChild);

    // Trim old items
    while (feedContainer.children.length > this.maxFeedItems) {
      feedContainer.removeChild(feedContainer.lastChild);
    }
  }

  destroy() {
    for (const chart of Object.values(this.charts)) {
      chart.destroy();
    }
    this.charts = {};
    this.initialized = false;
  }
}

export const dashboardView = new DashboardView();
export default dashboardView;
