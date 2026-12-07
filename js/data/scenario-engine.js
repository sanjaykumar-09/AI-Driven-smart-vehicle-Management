/* ============================================================
   SmartGuard AI Agent — Scenario Engine
   ============================================================ */

import { sensorSimulator } from './sensor-simulator.js';
import { eventBus, EVENTS } from '../core/event-bus.js';

export const SCENARIOS = {
  NORMAL: {
    id: 'normal',
    name: 'Normal Driving',
    icon: '🟢',
    description: 'Baseline safe driving. All systems nominal.',
    duration: null, // Runs indefinitely
    modifiers: null
  },

  DROWSY_DRIVER: {
    id: 'drowsy_driver',
    name: 'Drowsy Driver',
    icon: '😴',
    description: 'Driver gradually becomes drowsy with eye closures and yawning.',
    duration: 30000,
    phases: [
      {
        startAt: 0,
        duration: 10000,
        modifiers: {
          driver: { drowsinessScore: 0.4, yawnCount: 2, headPoseDeviation: 12 },
          vehicle: { speed: 72 }
        }
      },
      {
        startAt: 10000,
        duration: 10000,
        modifiers: {
          driver: { drowsinessScore: 0.65, yawnCount: 5, eyesClosed: true, headPoseDeviation: 20 },
          vehicle: { speed: 68 }
        }
      },
      {
        startAt: 20000,
        duration: 10000,
        modifiers: {
          driver: { drowsinessScore: 0.85, yawnCount: 8, eyesClosed: true, headPoseDeviation: 35 },
          vehicle: { speed: 65 }
        }
      }
    ]
  },

  ENGINE_OVERHEAT: {
    id: 'engine_overheat',
    name: 'Engine Overheating',
    icon: '🔥',
    description: 'Engine temperature rises with coolant system failure.',
    duration: 25000,
    phases: [
      {
        startAt: 0,
        duration: 8000,
        modifiers: {
          vehicle: { engineTemp: 108, coolantTemp: 102, rpm: 3500 }
        }
      },
      {
        startAt: 8000,
        duration: 8000,
        modifiers: {
          vehicle: { engineTemp: 118, coolantTemp: 115, oilTemp: 130, rpm: 3800, vibration: 3.5 }
        }
      },
      {
        startAt: 16000,
        duration: 9000,
        modifiers: {
          vehicle: { engineTemp: 125, coolantTemp: 122, oilTemp: 142, rpm: 4200, vibration: 4.5, faultCodes: ['P0217', 'P0116'] }
        }
      }
    ]
  },

  ACCIDENT_IMPACT: {
    id: 'accident_impact',
    name: 'Accident Detection',
    icon: '💥',
    description: 'Sudden high-G impact simulating a collision.',
    duration: 15000,
    phases: [
      {
        startAt: 0,
        duration: 5000,
        modifiers: {
          vehicle: { speed: 75, accelerometerMagnitude: 0.4 }
        }
      },
      {
        startAt: 5000,
        duration: 2000,
        modifiers: {
          vehicle: { speed: 5, accelerometerMagnitude: 9.5, vibration: 6.0 }
        }
      },
      {
        startAt: 7000,
        duration: 8000,
        modifiers: {
          vehicle: { speed: 0, accelerometerMagnitude: 0.5, rpm: 800, vibration: 1.0, engineTemp: 95 }
        }
      }
    ]
  },

  TYRE_LEAK: {
    id: 'tyre_leak',
    name: 'Slow Tyre Leak',
    icon: '🛞',
    description: 'Rear-left tyre slowly loses pressure.',
    duration: 30000,
    phases: [
      {
        startAt: 0,
        duration: 10000,
        modifiers: {
          vehicle: { tyrePressure: { frontLeft: 32, frontRight: 32, rearLeft: 28, rearRight: 31 }, speed: 60 }
        }
      },
      {
        startAt: 10000,
        duration: 10000,
        modifiers: {
          vehicle: { tyrePressure: { frontLeft: 32, frontRight: 32, rearLeft: 24, rearRight: 31 }, speed: 55, vibration: 2.5 }
        }
      },
      {
        startAt: 20000,
        duration: 10000,
        modifiers: {
          vehicle: { tyrePressure: { frontLeft: 32, frontRight: 31, rearLeft: 19, rearRight: 31 }, speed: 45, vibration: 3.2 }
        }
      }
    ]
  },

  EMERGENCY_VEHICLE: {
    id: 'emergency_vehicle',
    name: 'Emergency Vehicle',
    icon: '🚑',
    description: 'Ambulance approaching from behind.',
    duration: 25000,
    phases: [
      {
        startAt: 0,
        duration: 8000,
        modifiers: {
          emergency: { active: true, type: 'ambulance', distance: 500, eta: 30, location: { lat: 12.972, lng: 77.595 } }
        }
      },
      {
        startAt: 8000,
        duration: 8000,
        modifiers: {
          emergency: { active: true, type: 'ambulance', distance: 250, eta: 15, location: { lat: 12.9718, lng: 77.5948 } }
        }
      },
      {
        startAt: 16000,
        duration: 5000,
        modifiers: {
          emergency: { active: true, type: 'ambulance', distance: 80, eta: 5, location: { lat: 12.9717, lng: 77.5947 } }
        }
      },
      {
        startAt: 21000,
        duration: 4000,
        modifiers: {
          emergency: { active: false, distance: null }
        }
      }
    ]
  },

  ROAD_HAZARD: {
    id: 'road_hazard',
    name: 'Road Hazard',
    icon: '🕳️',
    description: 'Pothole and debris detected on the road.',
    duration: 20000,
    phases: [
      {
        startAt: 0,
        duration: 10000,
        modifiers: {
          environment: { hazard: { active: true, type: 'Pothole', severity: 'medium' } },
          vehicle: { speed: 50, vibration: 2.0 }
        }
      },
      {
        startAt: 10000,
        duration: 10000,
        modifiers: {
          environment: { hazard: { active: true, type: 'Road debris', severity: 'high' } },
          vehicle: { speed: 40, vibration: 2.8 }
        }
      }
    ]
  },

  ALCOHOL_DETECTED: {
    id: 'alcohol_detected',
    name: 'Alcohol Detection',
    icon: '🍺',
    description: 'Alcohol sensor detects elevated BAC level.',
    duration: 20000,
    phases: [
      {
        startAt: 0,
        duration: 8000,
        modifiers: {
          driver: { alcoholLevel: 0.035, distractionScore: 0.3 },
          vehicle: { speed: 55 }
        }
      },
      {
        startAt: 8000,
        duration: 12000,
        modifiers: {
          driver: { alcoholLevel: 0.06, distractionScore: 0.5, drowsinessScore: 0.4 },
          vehicle: { speed: 48 }
        }
      }
    ]
  }
};

class ScenarioEngine {
  constructor() {
    this.currentScenario = null;
    this.phaseIndex = 0;
    this.startTime = 0;
    this.timeoutIds = [];
    this.autoLoop = false;
    this.scenarioQueue = [];
  }

  /**
   * Start a specific scenario
   */
  start(scenarioId) {
    this.stop(); // Clear any running scenario

    const scenario = SCENARIOS[scenarioId] || Object.values(SCENARIOS).find(s => s.id === scenarioId);
    if (!scenario) {
      console.error('[ScenarioEngine] Unknown scenario:', scenarioId);
      return;
    }

    this.currentScenario = scenario;
    this.startTime = Date.now();
    this.phaseIndex = 0;

    console.log(`[ScenarioEngine] Starting: ${scenario.name}`);
    eventBus.emit(EVENTS.SCENARIO_CHANGE, { scenario: scenario.id, name: scenario.name });

    if (!scenario.phases) {
      // Simple scenario with static modifiers
      sensorSimulator.setModifiers(scenario.modifiers);
      return;
    }

    // Schedule phases
    for (let i = 0; i < scenario.phases.length; i++) {
      const phase = scenario.phases[i];
      const tid = setTimeout(() => {
        sensorSimulator.setModifiers(phase.modifiers);
        this.phaseIndex = i;
      }, phase.startAt);
      this.timeoutIds.push(tid);
    }

    // Schedule end if duration set
    if (scenario.duration) {
      const endTid = setTimeout(() => {
        this.stop();
        if (this.autoLoop && this.scenarioQueue.length > 0) {
          const nextId = this.scenarioQueue.shift();
          this.scenarioQueue.push(nextId); // Re-add to end
          this.start(nextId);
        }
      }, scenario.duration);
      this.timeoutIds.push(endTid);
    }
  }

  /**
   * Stop current scenario
   */
  stop() {
    for (const tid of this.timeoutIds) {
      clearTimeout(tid);
    }
    this.timeoutIds = [];
    this.currentScenario = null;
    this.phaseIndex = 0;
    sensorSimulator.clearModifiers();
  }

  /**
   * Enable auto-looping through scenarios
   */
  startAutoDemo() {
    this.autoLoop = true;
    this.scenarioQueue = [
      'drowsy_driver',
      'engine_overheat',
      'tyre_leak',
      'emergency_vehicle',
      'road_hazard',
      'alcohol_detected',
      'accident_impact'
    ];
    const first = this.scenarioQueue.shift();
    this.scenarioQueue.push(first);
    this.start(first);
  }

  stopAutoDemo() {
    this.autoLoop = false;
    this.scenarioQueue = [];
    this.stop();
  }

  getCurrentScenario() {
    return this.currentScenario;
  }

  getAvailableScenarios() {
    return Object.values(SCENARIOS);
  }
}

export const scenarioEngine = new ScenarioEngine();
export default scenarioEngine;
