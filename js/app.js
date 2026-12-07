/* ============================================================
   SmartGuard AI Agent — Main Application
   ============================================================ */

import { CONFIG } from './config.js';
import { eventBus, EVENTS } from './core/event-bus.js';
import { orchestrator } from './core/agent-orchestrator.js';
import { sensorSimulator } from './data/sensor-simulator.js';
import { scenarioEngine, SCENARIOS } from './data/scenario-engine.js';
import { notificationService } from './services/notification-service.js';
import { audioService } from './services/audio-service.js';
import { geminiService } from './services/gemini-service.js';
import { dashboardView } from './ui/dashboard-view.js';
import { agentPanel } from './ui/agent-panel.js';
import { mapView } from './ui/map-view.js';
import { chatView } from './ui/chat-view.js';
import { alertToast } from './ui/alert-toast.js';

class SmartGuardApp {
  constructor() {
    this.currentView = 'dashboard';
    this.running = false;
  }

  async init() {
    console.log(`[SmartGuard] Initializing ${CONFIG.APP_NAME} v${CONFIG.VERSION}...`);

    // Initialize services
    notificationService.init();
    alertToast.init();

    // Initialize agents
    orchestrator.init();

    // Initialize UI
    dashboardView.init();
    agentPanel.init();
    chatView.init();

    // Setup navigation
    this._setupNavigation();
    this._setupControls();
    this._setupSettings();
    this._setupAccidentOverlay();

    // Navigate to default view
    this._navigateTo('dashboard');

    console.log('[SmartGuard] Initialization complete.');

    // Show welcome toast
    alertToast.show({
      title: 'SmartGuard AI Ready',
      message: 'All 7 agents initialized. Click Start to begin simulation.',
      level: 0,
      duration: 4000
    });
  }

  _setupNavigation() {
    document.querySelectorAll('.nav-item[data-view]').forEach(item => {
      item.addEventListener('click', () => {
        const view = item.dataset.view;
        this._navigateTo(view);
      });
    });
  }

  _navigateTo(viewId) {
    this.currentView = viewId;

    // Update nav active state
    document.querySelectorAll('.nav-item[data-view]').forEach(item => {
      item.classList.toggle('active', item.dataset.view === viewId);
    });

    // Update view visibility
    document.querySelectorAll('.view').forEach(view => {
      view.classList.toggle('active', view.id === `view-${viewId}`);
    });

    // Update header title
    const titles = {
      dashboard: 'Dashboard',
      agents: 'Agent Monitor',
      map: 'Hazard Map & Tracking',
      chat: 'AI Assistant'
    };
    const headerTitle = document.getElementById('header-title');
    if (headerTitle) headerTitle.textContent = titles[viewId] || viewId;

    // Special handling for map (needs resize)
    if (viewId === 'map') {
      mapView.init('map-container');
      mapView.refresh();
    }

    eventBus.emit(EVENTS.VIEW_CHANGE, { view: viewId });
  }

  _setupControls() {
    // Start/Stop button
    const startBtn = document.getElementById('btn-start');
    const stopBtn = document.getElementById('btn-stop');

    if (startBtn) {
      startBtn.addEventListener('click', () => {
        audioService.resume(); // Resume AudioContext after user interaction
        this._startSimulation();
      });
    }

    if (stopBtn) {
      stopBtn.addEventListener('click', () => {
        this._stopSimulation();
      });
    }

    // Scenario selector
    const scenarioSelect = document.getElementById('scenario-select');
    if (scenarioSelect) {
      // Populate scenarios
      const scenarios = scenarioEngine.getAvailableScenarios();
      for (const s of scenarios) {
        const opt = document.createElement('option');
        opt.value = s.id;
        opt.textContent = `${s.icon} ${s.name}`;
        scenarioSelect.appendChild(opt);
      }

      scenarioSelect.addEventListener('change', () => {
        const id = scenarioSelect.value;
        if (id === 'normal') {
          scenarioEngine.stop();
        } else {
          scenarioEngine.start(id);
        }
      });
    }

    // Auto-demo button
    const autoBtn = document.getElementById('btn-auto-demo');
    if (autoBtn) {
      autoBtn.addEventListener('click', () => {
        if (autoBtn.dataset.running === 'true') {
          scenarioEngine.stopAutoDemo();
          autoBtn.textContent = '▶ Auto Demo';
          autoBtn.dataset.running = 'false';
        } else {
          if (!this.running) this._startSimulation();
          scenarioEngine.startAutoDemo();
          autoBtn.textContent = '⏹ Stop Demo';
          autoBtn.dataset.running = 'true';
        }
      });
    }
  }

  _startSimulation() {
    if (this.running) return;
    this.running = true;

    sensorSimulator.start();
    orchestrator.start();

    // Update UI
    const startBtn = document.getElementById('btn-start');
    const stopBtn = document.getElementById('btn-stop');
    if (startBtn) startBtn.classList.add('hidden');
    if (stopBtn) stopBtn.classList.remove('hidden');

    const simStatus = document.getElementById('sim-status');
    if (simStatus) {
      simStatus.innerHTML = '<span class="status-dot active"></span> Running';
    }

    alertToast.show({
      title: 'Simulation Started',
      message: 'Sensor data is now being generated. Select a scenario to trigger events.',
      level: 0,
      duration: 3000
    });
  }

  _stopSimulation() {
    if (!this.running) return;
    this.running = false;

    sensorSimulator.stop();
    orchestrator.stop();
    scenarioEngine.stop();

    const startBtn = document.getElementById('btn-start');
    const stopBtn = document.getElementById('btn-stop');
    if (startBtn) startBtn.classList.remove('hidden');
    if (stopBtn) stopBtn.classList.add('hidden');

    const simStatus = document.getElementById('sim-status');
    if (simStatus) {
      simStatus.innerHTML = '<span class="status-dot"></span> Stopped';
    }

    const autoBtn = document.getElementById('btn-auto-demo');
    if (autoBtn) {
      autoBtn.textContent = '▶ Auto Demo';
      autoBtn.dataset.running = 'false';
    }
  }

  _setupSettings() {
    const settingsBtn = document.getElementById('btn-settings');
    const settingsOverlay = document.getElementById('settings-overlay');
    const settingsClose = document.getElementById('settings-close');
    const settingsSave = document.getElementById('settings-save');

    if (settingsBtn && settingsOverlay) {
      settingsBtn.addEventListener('click', () => {
        settingsOverlay.classList.add('active');

        // Populate current API key
        const keyInput = document.getElementById('gemini-key-input');
        if (keyInput) {
          keyInput.value = geminiService.getApiKey();
        }
      });
    }

    if (settingsClose) {
      settingsClose.addEventListener('click', () => {
        settingsOverlay.classList.remove('active');
      });
    }

    if (settingsSave) {
      settingsSave.addEventListener('click', () => {
        const keyInput = document.getElementById('gemini-key-input');
        if (keyInput) {
          geminiService.setApiKey(keyInput.value.trim());
        }
        settingsOverlay.classList.remove('active');
        alertToast.show({
          title: 'Settings Saved',
          message: 'Your configuration has been updated.',
          level: 0,
          duration: 2000
        });
      });
    }

    // Click outside to close
    if (settingsOverlay) {
      settingsOverlay.addEventListener('click', (e) => {
        if (e.target === settingsOverlay) {
          settingsOverlay.classList.remove('active');
        }
      });
    }
  }

  _setupAccidentOverlay() {
    const overlay = document.getElementById('accident-overlay');
    const cancelBtn = document.getElementById('accident-cancel');

    if (!overlay) return;

    eventBus.on(EVENTS.ACCIDENT_DETECTED, (data) => {
      if (data.suspected) return; // Only show for confirmed detections
      overlay.classList.add('active');
    });

    eventBus.on(EVENTS.ACCIDENT_COUNTDOWN, (data) => {
      const countdownEl = document.getElementById('countdown-number');
      if (countdownEl) countdownEl.textContent = data.seconds;
    });

    eventBus.on(EVENTS.ACCIDENT_CONFIRMED, () => {
      overlay.classList.remove('active');
    });

    eventBus.on(EVENTS.ACCIDENT_CANCELLED, () => {
      overlay.classList.remove('active');
    });

    if (cancelBtn) {
      cancelBtn.addEventListener('click', () => {
        const accidentAgent = orchestrator.getAgent('accident-response');
        if (accidentAgent) {
          accidentAgent.cancelAccident();
        }
        overlay.classList.remove('active');
      });
    }
  }
}

// Bootstrap
const app = new SmartGuardApp();
document.addEventListener('DOMContentLoaded', () => app.init());
