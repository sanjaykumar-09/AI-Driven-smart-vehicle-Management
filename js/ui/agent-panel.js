/* ============================================================
   SmartGuard AI Agent — Agent Panel View
   ============================================================ */

import { orchestrator } from '../core/agent-orchestrator.js';
import { CONFIG } from '../config.js';

class AgentPanel {
  constructor() {
    this.container = null;
    this.updateInterval = null;
  }

  init() {
    this.container = document.getElementById('agents-container');
    if (!this.container) return;

    this._startUpdates();
  }

  _startUpdates() {
    // Update agent panels every second
    this.updateInterval = setInterval(() => this.render(), 1000);
  }

  render() {
    if (!this.container) return;

    const statuses = orchestrator.getAgentStatuses();

    let html = '<div class="agents-overview">';

    const agentOrder = [
      'driver-safety', 'vehicle-health', 'predictive-maintenance',
      'accident-response', 'emergency-vehicle', 'road-intelligence', 'owner-fleet'
    ];

    for (const id of agentOrder) {
      const agent = statuses[id];
      if (!agent) continue;

      const levelClass = ['normal', 'attention', 'warning', 'critical'][agent.riskLevel] || 'normal';
      const iconClass = id.split('-')[0];
      const badgeClass = agent.riskLevel >= 2 ? 'badge-danger' : agent.riskLevel >= 1 ? 'badge-warning' : 'badge-success';
      const badgeText = CONFIG.RISK_LABELS[agent.riskLevel];

      html += `
        <div class="agent-detail-card">
          <div class="agent-detail-header">
            <div class="agent-detail-icon ${iconClass}">
              ${agent.icon}
            </div>
            <div class="agent-detail-meta">
              <div class="agent-detail-name">${agent.name}</div>
              <div class="agent-detail-status">
                <span class="status-dot ${agent.running ? 'active' : ''}"></span>
                ${agent.running ? 'Active' : 'Inactive'}
              </div>
            </div>
            <span class="badge ${badgeClass} agent-detail-badge">${badgeText}</span>
          </div>
          <div class="agent-detail-body">
            <div class="agent-assessment-text ${levelClass}">
              ${this._formatAssessment(agent.assessment || 'Waiting for data...')}
            </div>
            ${this._renderReadings(agent.readings)}
            ${this._renderActionLog(agent.actionHistory)}
          </div>
        </div>
      `;
    }

    html += '</div>';
    this.container.innerHTML = html;
  }

  _formatAssessment(text) {
    return text
      .replace(/\n/g, '<br>')
      .replace(/•/g, '&bull;')
      .replace(/⚠️/g, '⚠️')
      .replace(/🚨/g, '🚨');
  }

  _renderReadings(readings) {
    if (!readings || Object.keys(readings).length === 0) return '';

    let html = '<div class="agent-readings">';
    for (const [label, data] of Object.entries(readings)) {
      const value = typeof data === 'object' ? data.value : data;
      const status = typeof data === 'object' ? data.status : 'normal';
      const statusClass = status === 'critical' ? 'critical' : status === 'abnormal' ? 'abnormal' : '';

      html += `
        <div class="agent-reading-item">
          <span class="agent-reading-label">${label}</span>
          <span class="agent-reading-value ${statusClass}">${value}</span>
        </div>
      `;
    }
    html += '</div>';
    return html;
  }

  _renderActionLog(actionHistory) {
    if (!actionHistory || actionHistory.length === 0) return '';

    let html = '<div class="agent-actions-log" style="margin-top: 12px;">';
    html += '<div style="font-size: 0.7rem; font-weight: 600; color: var(--text-muted); text-transform: uppercase; margin-bottom: 6px;">Recent Actions</div>';

    for (const action of actionHistory) {
      html += `
        <div class="agent-action-item">
          <span class="agent-action-time">${action.time}</span>
          <span class="agent-action-desc">${action.desc}</span>
        </div>
      `;
    }

    html += '</div>';
    return html;
  }

  destroy() {
    if (this.updateInterval) {
      clearInterval(this.updateInterval);
    }
  }
}

export const agentPanel = new AgentPanel();
export default agentPanel;
