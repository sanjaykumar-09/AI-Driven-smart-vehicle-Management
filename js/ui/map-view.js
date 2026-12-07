/* ============================================================
   SmartGuard AI Agent — Map View (Leaflet + Groq AI Spatial Copilot)
   ============================================================ */

import { CONFIG } from '../config.js';
import { eventBus, EVENTS } from '../core/event-bus.js';
import { aiService } from '../services/gemini-service.js';

class MapView {
  constructor() {
    this.map = null;
    this.vehicleMarker = null;
    this.emergencyMarker = null;
    this.hazardMarkers = [];
    this.safeHavenMarkers = [];
    this.aiRoutePolyline = null;
    this.routePolyline = null;
    this.routePoints = [];
    this.maxRoutePoints = 200;
    this.initialized = false;
    this.lastData = null;
  }

  init(containerId = 'map-container') {
    if (this.initialized) return;

    const container = document.getElementById(containerId);
    if (!container || typeof L === 'undefined') {
      console.warn('[MapView] Leaflet not loaded or container not found');
      return;
    }

    this.map = L.map(containerId, {
      zoomControl: false,
      attributionControl: false
    }).setView(CONFIG.MAP.DEFAULT_CENTER, CONFIG.MAP.DEFAULT_ZOOM);

    // Dark tile layer (clean, crisp, no watermark)
    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}', {
      attribution: '© Esri, HERE, Garmin',
      maxZoom: 16
    }).addTo(this.map);

    // Zoom control
    L.control.zoom({ position: 'topright' }).addTo(this.map);

    // Vehicle marker
    const vehicleIcon = L.divIcon({
      className: 'vehicle-marker',
      html: `<div style="background: linear-gradient(135deg, #06d6a0, #38bdf8); width: 20px; height: 20px; border-radius: 50%; border: 3px solid #0a0e17; box-shadow: 0 0 15px rgba(6,214,160,0.6);"></div>`,
      iconSize: [20, 20],
      iconAnchor: [10, 10]
    });

    this.vehicleMarker = L.marker(CONFIG.MAP.DEFAULT_CENTER, { icon: vehicleIcon })
      .addTo(this.map)
      .bindPopup('🚗 <strong>Your Vehicle</strong><br>Status: Monitored by SmartGuard');

    // Route polyline (vehicle past path)
    this.routePolyline = L.polyline([], {
      color: '#06d6a0',
      weight: 3,
      opacity: 0.6,
      dashArray: '8, 6'
    }).addTo(this.map);

    // AI Tactical Route Polyline
    this.aiRoutePolyline = L.polyline([], {
      color: '#38bdf8',
      weight: 4,
      opacity: 0.85,
      dashArray: '10, 6'
    }).addTo(this.map);

    // Listen for telemetry updates
    eventBus.on(EVENTS.SENSOR_UPDATE, (data) => this._updateVehicle(data));
    eventBus.on(EVENTS.EMERGENCY_APPROACHING, (data) => this._updateEmergency(data));
    eventBus.on(EVENTS.EMERGENCY_PASSED, () => this._removeEmergency());
    eventBus.on(EVENTS.ROAD_HAZARD, (data) => this._addHazard(data));

    // Setup Map AI Copilot UI handlers
    this._setupMapCopilotHandlers();

    this.initialized = true;

    // Invalidate size after render
    setTimeout(() => this.map.invalidateSize(), 300);
  }

  _setupMapCopilotHandlers() {
    const btnAssess = document.getElementById('btn-map-ai-assess');
    const btnSafeHaven = document.getElementById('btn-map-safe-haven');
    const btnEmergencyLane = document.getElementById('btn-map-emergency-lane');
    const btnClear = document.getElementById('btn-map-clear');
    const btnToggle = document.getElementById('btn-toggle-map-drawer');
    const drawer = document.getElementById('map-ai-drawer');
    const queryInput = document.getElementById('map-ai-query-input');
    const btnQuerySend = document.getElementById('btn-map-query-send');

    if (btnAssess) {
      btnAssess.addEventListener('click', () => this.runRouteAssessment());
    }

    if (btnSafeHaven) {
      btnSafeHaven.addEventListener('click', () => this.findSafeHavenRoute());
    }

    if (btnEmergencyLane) {
      btnEmergencyLane.addEventListener('click', () => this.visualizeEmergencyYield());
    }

    if (btnClear) {
      btnClear.addEventListener('click', () => this.clearAILayers());
    }

    if (btnToggle && drawer) {
      btnToggle.addEventListener('click', () => {
        drawer.classList.toggle('minimized');
        btnToggle.textContent = drawer.classList.contains('minimized') ? '▢' : '_';
      });
    }

    if (btnQuerySend && queryInput) {
      const handleQuery = () => {
        const text = queryInput.value.trim();
        if (text) {
          this.askMapCopilot(text);
          queryInput.value = '';
        }
      };
      btnQuerySend.addEventListener('click', handleQuery);
      queryInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') handleQuery();
      });
    }

    // Quick chips
    document.querySelectorAll('.map-chip').forEach(chip => {
      chip.addEventListener('click', () => {
        const prompt = chip.dataset.prompt;
        if (prompt) this.askMapCopilot(prompt);
      });
    });

    // Map click for interactive risk inspection
    if (this.map) {
      this.map.on('click', (e) => {
        const { lat, lng } = e.latlng;
        this.inspectMapLocation(lat, lng);
      });
    }
  }

  _updateVehicle(data) {
    this.lastData = data;
    if (!this.map || !data.environment?.gps) return;

    const { lat, lng } = data.environment.gps;
    const pos = [lat, lng];

    this.vehicleMarker.setLatLng(pos);

    // Update route trace
    this.routePoints.push(pos);
    if (this.routePoints.length > this.maxRoutePoints) {
      this.routePoints.shift();
    }
    this.routePolyline.setLatLngs(this.routePoints);

    // Pan map to follow vehicle
    this.map.panTo(pos, { animate: true, duration: 0.5 });
  }

  _updateEmergency(data) {
    if (!this.map || !data.location) return;

    const pos = [data.location.lat, data.location.lng];

    const emergencyIcon = L.divIcon({
      className: 'emergency-marker',
      html: `<div style="background: #ef4444; width: 22px; height: 22px; border-radius: 50%; border: 3px solid #0a0e17; box-shadow: 0 0 20px rgba(239,68,68,0.8); animation: pulse-ring 1.5s ease infinite;"></div>`,
      iconSize: [22, 22],
      iconAnchor: [11, 11]
    });

    if (this.emergencyMarker) {
      this.emergencyMarker.setLatLng(pos);
    } else {
      this.emergencyMarker = L.marker(pos, { icon: emergencyIcon })
        .addTo(this.map)
        .bindPopup(`🚑 <strong>${data.type || 'Emergency Vehicle'}</strong><br>Distance: ${data.distance?.toFixed(0)}m`);
    }

    this.emergencyMarker.getPopup().setContent(
      `🚑 <strong>${data.type || 'Emergency Vehicle'}</strong><br>Distance: ${data.distance?.toFixed(0)}m<br>ETA: ${data.eta}s`
    );
  }

  _removeEmergency() {
    if (this.emergencyMarker) {
      this.map.removeLayer(this.emergencyMarker);
      this.emergencyMarker = null;
    }
  }

  _addHazard(data) {
    if (!this.map || !data.gps) return;

    const pos = [data.gps.lat, data.gps.lng];
    const color = data.severity === 'high' ? '#ef4444' : data.severity === 'medium' ? '#f97316' : '#fbbf24';

    const hazardIcon = L.divIcon({
      className: 'hazard-marker',
      html: `<div style="background: ${color}; width: 14px; height: 14px; border-radius: 50%; border: 2px solid #0a0e17; box-shadow: 0 0 12px ${color};"></div>`,
      iconSize: [14, 14],
      iconAnchor: [7, 7]
    });

    const marker = L.marker(pos, { icon: hazardIcon })
      .addTo(this.map)
      .bindPopup(`⚠️ <strong>${data.hazard}</strong><br>Severity: ${data.severity}`);

    this.hazardMarkers.push(marker);

    if (this.hazardMarkers.length > 50) {
      const old = this.hazardMarkers.shift();
      this.map.removeLayer(old);
    }
  }

  /**
   * Run full Route & Surroundings Assessment using Groq AI
   */
  async runRouteAssessment() {
    const contentEl = document.getElementById('map-ai-content');
    if (contentEl) {
      contentEl.innerHTML = `<div style="display:flex;align-items:center;gap:10px;padding:15px;"><span class="pulse-dot"></span><span><strong>Groq AI Spatial Copilot</strong> analyzing coordinates, traffic, and upcoming road hazards...</span></div>`;
    }

    const gps = this.lastData?.environment?.gps || { lat: CONFIG.MAP.DEFAULT_CENTER[0], lng: CONFIG.MAP.DEFAULT_CENTER[1] };
    const hazards = this.lastData?.environment?.hazard?.active ? [this.lastData.environment.hazard] : [];
    const emergency = this.lastData?.emergency || {};

    const mapData = {
      gps,
      speed: this.lastData?.vehicle?.speed || 55,
      riskLevel: this.lastData?.riskState?.label || 'Normal',
      hazards,
      emergency,
      environment: this.lastData?.environment || { weather: 'Clear', traffic: 'Moderate' }
    };

    const result = await aiService.analyzeMapCopilot(mapData);
    if (contentEl) {
      contentEl.innerHTML = this._formatMarkdown(result.text || 'Route safety analysis ready.');
    }

    // Add safe zone visual line if hazards exist
    if (hazards.length > 0 && this.map) {
      const targetPoint = [gps.lat + 0.005, gps.lng + 0.006];
      this.aiRoutePolyline.setLatLngs([[gps.lat, gps.lng], targetPoint]);
      this.aiRoutePolyline.setStyle({ color: '#38bdf8' });
    }
  }

  /**
   * Find nearest safe haven & route to it
   */
  async findSafeHavenRoute() {
    const contentEl = document.getElementById('map-ai-content');
    if (contentEl) {
      contentEl.innerHTML = `<div style="display:flex;align-items:center;gap:10px;padding:15px;"><span class="pulse-dot"></span><span>Calculating nearest emergency safe haven and pull-over route via Groq AI...</span></div>`;
    }

    const currentGps = this.lastData?.environment?.gps || { lat: CONFIG.MAP.DEFAULT_CENTER[0], lng: CONFIG.MAP.DEFAULT_CENTER[1] };
    const safeHavens = CONFIG.MAP.SAFE_HAVENS || [];
    
    // Pick nearest safe haven
    const chosen = safeHavens[0] || { name: 'Emergency Pull-over Bay', lat: currentGps.lat + 0.004, lng: currentGps.lng + 0.005, type: 'pullover', distance: '850m' };

    const promptResult = await aiService.findSafeHaven(currentGps, 'Emergency Stop / High Vehicle Safety Precaution');

    if (contentEl) {
      contentEl.innerHTML = `
        <div style="margin-bottom:8px;color:#10b981;font-weight:600;">
          🏥 Recommended Safe Haven: ${chosen.name} (~${chosen.distance})
        </div>
        ${this._formatMarkdown(promptResult.text || 'Proceed to designated emergency shoulder.')}
      `;
    }

    // Place marker on map
    this._addSafeHavenMarker(chosen.lat, chosen.lng, chosen.name);

    // Draw route corridor
    if (this.map) {
      const start = [currentGps.lat, currentGps.lng];
      const mid = [(currentGps.lat + chosen.lat) / 2 + 0.0008, (currentGps.lng + chosen.lng) / 2];
      const end = [chosen.lat, chosen.lng];

      this.aiRoutePolyline.setLatLngs([start, mid, end]);
      this.aiRoutePolyline.setStyle({ color: '#10b981', weight: 5, dashArray: '8, 6' });

      // Fit map bounds to show both vehicle and destination
      const bounds = L.latLngBounds([start, end]);
      this.map.fitBounds(bounds, { padding: [50, 50], animate: true });
    }
  }

  /**
   * Visualize emergency vehicle yield corridor
   */
  visualizeEmergencyYield() {
    const contentEl = document.getElementById('map-ai-content');
    const currentGps = this.lastData?.environment?.gps || { lat: CONFIG.MAP.DEFAULT_CENTER[0], lng: CONFIG.MAP.DEFAULT_CENTER[1] };

    if (contentEl) {
      contentEl.innerHTML = `
        <div style="color:#ef4444;font-weight:700;margin-bottom:6px;">🚑 EMERGENCY VEHICLE YIELD PROTOCOL</div>
        <p>1. <strong>Maneuver:</strong> Indicate left and safely transition to the left-most shoulder lane.</p>
        <p>2. <strong>Speed:</strong> Decelerate smoothly to 25 km/h. Do not brake abruptly.</p>
        <p>3. <strong>Clearance:</strong> Keep center lane vacant for priority emergency transit.</p>
      `;
    }

    if (this.map) {
      // Draw yield corridor
      const start = [currentGps.lat, currentGps.lng];
      const pullOverPoint = [currentGps.lat - 0.001, currentGps.lng + 0.0015];
      this.aiRoutePolyline.setLatLngs([start, pullOverPoint]);
      this.aiRoutePolyline.setStyle({ color: '#ef4444', weight: 5, dashArray: '6, 6' });
    }
  }

  _addSafeHavenMarker(lat, lng, name) {
    if (!this.map) return;

    const icon = L.divIcon({
      className: 'safe-haven-marker',
      html: `🏥`,
      iconSize: [26, 26],
      iconAnchor: [13, 13]
    });

    const marker = L.marker([lat, lng], { icon })
      .addTo(this.map)
      .bindPopup(`<strong>Safe Haven</strong><br>${name}`)
      .openPopup();

    this.safeHavenMarkers.push(marker);
  }

  /**
   * Custom user query to Map Copilot
   */
  async askMapCopilot(question) {
    const contentEl = document.getElementById('map-ai-content');
    if (contentEl) {
      contentEl.innerHTML = `<div style="display:flex;align-items:center;gap:10px;padding:15px;"><span class="pulse-dot"></span><span>Querying Groq AI Copilot: "<em>${question}</em>"...</span></div>`;
    }

    const currentGps = this.lastData?.environment?.gps || { lat: CONFIG.MAP.DEFAULT_CENTER[0], lng: CONFIG.MAP.DEFAULT_CENTER[1] };
    const queryWithLocation = `User question regarding map & navigation: "${question}". Current vehicle position: [${currentGps.lat.toFixed(4)}, ${currentGps.lng.toFixed(4)}] in Bangalore. Provide specific, practical automotive safety guidance.`;

    const reply = await aiService.chat(queryWithLocation, {
      riskState: this.lastData?.riskState,
      lastSensorData: this.lastData
    });

    if (contentEl) {
      contentEl.innerHTML = `
        <div style="margin-bottom:6px;font-weight:600;color:var(--accent-cyan);">Q: ${question}</div>
        ${this._formatMarkdown(reply)}
      `;
    }
  }

  inspectMapLocation(lat, lng) {
    const prompt = `Inspecting map coordinate [${lat.toFixed(4)}, ${lng.toFixed(4)}]. Evaluate traffic risk and suggest if this is a safe pull-over spot.`;
    this.askMapCopilot(prompt);
  }

  clearAILayers() {
    if (this.aiRoutePolyline) {
      this.aiRoutePolyline.setLatLngs([]);
    }
    for (const m of this.safeHavenMarkers) {
      this.map.removeLayer(m);
    }
    this.safeHavenMarkers = [];

    const contentEl = document.getElementById('map-ai-content');
    if (contentEl) {
      contentEl.innerHTML = `
        <div class="map-ai-placeholder">
          <p>📍 Click <strong>AI Route Assessment</strong> or <strong>Find Safe Haven</strong> to analyze the road ahead using Groq AI.</p>
          <div class="map-quick-prompts">
            <span class="map-chip" data-prompt="Assess route hazards and speed limit">⚠️ Hazard Check</span>
            <span class="map-chip" data-prompt="Where is the closest medical facility or emergency bay?">🏥 Nearest Hospital</span>
            <span class="map-chip" data-prompt="Where should I pull over if vehicle overheats?">🛑 Safe Pull-Over</span>
          </div>
        </div>
      `;
    }
  }

  _formatMarkdown(text) {
    if (!text) return '';
    let formatted = text
      .replace(/### (.*?)\n/g, '<h4 style="color:var(--accent-cyan);margin:8px 0 4px;">$1</h4>')
      .replace(/## (.*?)\n/g, '<h3 style="color:var(--text-primary);margin:10px 0 6px;">$1</h3>')
      .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.*?)\*/g, '<em>$1</em>')
      .replace(/^\s*-\s+(.*)$/gm, '<li>$1</li>')
      .replace(/^\s*\d+\.\s+(.*)$/gm, '<li>$1</li>')
      .replace(/\n\n/g, '<br><br>');

    // Wrap list items
    if (formatted.includes('<li>')) {
      formatted = formatted.replace(/(<li>.*<\/li>)/s, '<ul style="padding-left:18px;margin:6px 0;">$1</ul>');
    }

    return formatted;
  }

  refresh() {
    if (this.map) {
      setTimeout(() => this.map.invalidateSize(), 100);
    }
  }

  destroy() {
    if (this.map) {
      this.map.remove();
      this.map = null;
    }
    this.initialized = false;
  }
}

export const mapView = new MapView();
export default mapView;
