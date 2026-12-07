/* ============================================================
   SmartGuard AI Agent — Agent Orchestrator
   ============================================================ */

import { eventBus, EVENTS } from './event-bus.js';
import { riskSystem } from './risk-system.js';
import { decisionEngine } from './decision-engine.js';
import { DriverSafetyAgent } from '../agents/driver-safety.js';
import { VehicleHealthAgent } from '../agents/vehicle-health.js';
import { PredictiveMaintenanceAgent } from '../agents/predictive-maintenance.js';
import { AccidentResponseAgent } from '../agents/accident-response.js';
import { EmergencyVehicleAgent } from '../agents/emergency-vehicle.js';
import { RoadIntelligenceAgent } from '../agents/road-intelligence.js';
import { OwnerFleetAgent } from '../agents/owner-fleet.js';

class AgentOrchestrator {
  constructor() {
    this.agents = new Map();
    this.running = false;
    this.lastSensorData = null;
  }

  /**
   * Initialize all agents
   */
  init() {
    this.agents.set('driver-safety', new DriverSafetyAgent());
    this.agents.set('vehicle-health', new VehicleHealthAgent());
    this.agents.set('predictive-maintenance', new PredictiveMaintenanceAgent());
    this.agents.set('accident-response', new AccidentResponseAgent());
    this.agents.set('emergency-vehicle', new EmergencyVehicleAgent());
    this.agents.set('road-intelligence', new RoadIntelligenceAgent());
    this.agents.set('owner-fleet', new OwnerFleetAgent());

    // Initialize all agents
    for (const [id, agent] of this.agents) {
      agent.init();
    }

    // Listen for sensor updates
    eventBus.on(EVENTS.SENSOR_UPDATE, (data) => {
      this.lastSensorData = data;
      this._routeData(data);
    });

    console.log('[Orchestrator] All agents initialized.');
  }

  /**
   * Route sensor data to appropriate agents
   */
  _routeData(data) {
    if (!this.running) return;

    for (const [id, agent] of this.agents) {
      try {
        agent.process(data);
      } catch (err) {
        console.error(`[Orchestrator] Error in agent '${id}':`, err);
      }
    }
  }

  /**
   * Start all agents
   */
  start() {
    this.running = true;
    for (const [id, agent] of this.agents) {
      agent.start();
    }
    eventBus.emit(EVENTS.SIMULATION_START);
    console.log('[Orchestrator] Agents started.');
  }

  /**
   * Stop all agents
   */
  stop() {
    this.running = false;
    for (const [id, agent] of this.agents) {
      agent.stop();
    }
    eventBus.emit(EVENTS.SIMULATION_STOP);
    console.log('[Orchestrator] Agents stopped.');
  }

  /**
   * Get agent by ID
   */
  getAgent(id) {
    return this.agents.get(id);
  }

  /**
   * Get all agent statuses
   */
  getAgentStatuses() {
    const statuses = {};
    for (const [id, agent] of this.agents) {
      statuses[id] = agent.getStatus();
    }
    return statuses;
  }

  /**
   * Get comprehensive system state for chatbot context
   */
  getSystemState() {
    return {
      riskState: riskSystem.getState(),
      agentStatuses: this.getAgentStatuses(),
      lastSensorData: this.lastSensorData,
      recentActions: decisionEngine.getActionLog(10),
      riskHistory: riskSystem.getHistory(10),
      running: this.running
    };
  }

  /**
   * Reset all
   */
  reset() {
    this.stop();
    for (const [id, agent] of this.agents) {
      agent.reset();
    }
    decisionEngine.reset();
    riskSystem.reset();
    this.lastSensorData = null;
  }
}

export const orchestrator = new AgentOrchestrator();
export default orchestrator;
