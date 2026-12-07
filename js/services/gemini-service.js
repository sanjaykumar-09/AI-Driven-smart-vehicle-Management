/* ============================================================
   SmartGuard AI Agent — AI Service (Powered by Groq LPU & Multi-LLM)
   ============================================================ */

import { CONFIG } from '../config.js';

class AIService {
  constructor() {
    const stored = localStorage.getItem('smartguard_api_key') || localStorage.getItem('smartguard_gemini_key');
    this.apiKey = (stored && stored.length > 15) ? stored : (CONFIG.GROQ.API_KEY || '');
    this.conversationHistory = [];
    this.maxHistory = 20;
    this.provider = this._detectProvider(this.apiKey);
  }

  _detectProvider(key) {
    if (!key) return 'none';
    if (key.startsWith('gsk_')) return 'groq';
    if (key.startsWith('AIza')) return 'gemini';
    return 'groq';
  }

  setApiKey(key) {
    this.apiKey = key.trim();
    this.provider = this._detectProvider(this.apiKey);
    localStorage.setItem('smartguard_api_key', this.apiKey);
    localStorage.setItem('smartguard_gemini_key', this.apiKey);
  }

  getApiKey() {
    return this.apiKey;
  }

  hasApiKey() {
    return Boolean(this.apiKey && this.apiKey.length > 8);
  }

  getProviderName() {
    return this.provider === 'groq' ? 'Groq LPU (GPT-OSS)' : 'Gemini AI';
  }

  clearHistory() {
    this.conversationHistory = [];
  }

  /**
   * Main chat method with vehicle telemetry context
   */
  async chat(userMessage, systemContext = {}) {
    if (!this.hasApiKey()) {
      return '⚠️ Please configure your API key in Settings to activate the AI assistant.';
    }

    const contextStr = this._buildContext(systemContext);

    if (this.provider === 'groq') {
      return this._chatGroq(userMessage, contextStr);
    } else {
      return this._chatGemini(userMessage, contextStr);
    }
  }

  /**
   * Spatial & Route Copilot analysis for the Map view
   */
  async analyzeMapCopilot(mapData = {}) {
    if (!this.hasApiKey()) {
      return {
        success: false,
        summary: 'API key required to run AI map analysis.',
        recommendations: []
      };
    }

    const prompt = `You are the SmartGuard AI Map & Navigation Copilot.
Current vehicle GPS: ${mapData.gps ? `${mapData.gps.lat.toFixed(4)}, ${mapData.gps.lng.toFixed(4)}` : '12.9716, 77.5946'} (Bangalore)
Speed: ${mapData.speed ? mapData.speed.toFixed(0) : '60'} km/h
Current Risk Level: ${mapData.riskLevel || 'Normal'}
Active Hazards Nearby: ${mapData.hazards?.length ? mapData.hazards.map(h => `${h.type} (${h.severity})`).join(', ') : 'None detected'}
Approaching Emergency Vehicle: ${mapData.emergency?.active ? `${mapData.emergency.type} at ${mapData.emergency.distance}m ETA ${mapData.emergency.eta}s` : 'None'}
Weather / Traffic: ${mapData.environment?.weather || 'Clear'}, Traffic: ${mapData.environment?.traffic || 'Moderate'}

Please provide a concise tactical navigation assessment:
1. Immediate Route Safety Status (Safe / Caution / High Risk)
2. Maneuver & Lane Recommendation (e.g. Pull to left shoulder for oncoming ambulance, reduce speed to 40km/h for pothole ahead)
3. Safe Haven Recommendation (Safe pull-over or emergency bay within 2km)`;

    try {
      let reply;
      if (this.provider === 'groq') {
        reply = await this._callGroqCompletion([
          { role: 'system', content: CONFIG.GROQ.SYSTEM_PROMPT },
          { role: 'user', content: prompt }
        ]);
      } else {
        reply = await this._callGeminiCompletion(prompt);
      }

      return {
        success: true,
        text: reply,
        timestamp: Date.now()
      };
    } catch (err) {
      console.error('[AIService] Map Copilot Error:', err);
      return {
        success: false,
        text: `⚠️ Map AI assessment failed: ${err.message}`,
        timestamp: Date.now()
      };
    }
  }

  /**
   * Find safe haven & pull-over recommendation
   */
  async findSafeHaven(currentGps, incidentType = 'General Precaution') {
    const lat = currentGps?.lat || 12.9716;
    const lng = currentGps?.lng || 77.5946;

    const prompt = `Vehicle at coordinates [${lat}, ${lng}] needs an immediate safe pull-over / emergency stop location due to: "${incidentType}".
Select or recommend the best safe haven in this vicinity (e.g. Hospital Emergency Bay, Highway Service Lay-by, Municipal Safe Parking).
Provide:
1. Recommended Location Name & Exact/Estimated Lat/Lng
2. Distance & Estimated Time
3. Maneuver Instructions for Driver (hazard lights, lane exit, engine shutdown).`;

    try {
      const response = await this._callGroqCompletion([
        { role: 'system', content: 'You are SmartGuard AI emergency navigation specialist.' },
        { role: 'user', content: prompt }
      ]);
      return { success: true, text: response };
    } catch (e) {
      return { success: false, text: `Fallback: Pull over to the nearest left shoulder immediately. Hazard lights ON.` };
    }
  }

  /**
   * Internal Groq API handler (OpenAI-compatible format)
   */
  async _chatGroq(userMessage, contextStr) {
    this.conversationHistory.push({ role: 'user', content: userMessage });
    if (this.conversationHistory.length > this.maxHistory) {
      this.conversationHistory = this.conversationHistory.slice(-this.maxHistory);
    }

    const messages = [
      {
        role: 'system',
        content: `${CONFIG.GROQ.SYSTEM_PROMPT}\n\n${contextStr}`
      },
      ...this.conversationHistory
    ];

    try {
      const reply = await this._callGroqCompletion(messages);
      this.conversationHistory.push({ role: 'assistant', content: reply });
      return reply;
    } catch (error) {
      console.error('[AIService] Groq API error:', error);
      this.conversationHistory.pop();
      return `⚠️ Unable to reach AI service: ${error.message}. Please verify your API key or network connection.`;
    }
  }

  async _callGroqCompletion(messages) {
    const modelsToTry = [CONFIG.GROQ.MODEL, CONFIG.GROQ.FALLBACK_MODEL, 'qwen/qwen3.8-27b'];
    let lastError = null;

    for (const model of modelsToTry) {
      try {
        const response = await fetch(CONFIG.GROQ.API_ENDPOINT, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${this.apiKey}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            model: model,
            messages: messages,
            max_tokens: CONFIG.GROQ.MAX_TOKENS,
            temperature: CONFIG.GROQ.TEMPERATURE
          })
        });

        if (!response.ok) {
          const err = await response.json().catch(() => ({}));
          throw new Error(err.error?.message || `HTTP ${response.status}`);
        }

        const data = await response.json();
        const content = data.choices?.[0]?.message?.content || '';
        if (content) {
          return content;
        }
      } catch (err) {
        lastError = err;
        console.warn(`[AIService] Model ${model} failed, trying fallback:`, err.message);
      }
    }

    throw lastError || new Error('All AI models failed to respond.');
  }

  /**
   * Internal Gemini API handler
   */
  async _chatGemini(userMessage, contextStr) {
    this.conversationHistory.push({
      role: 'user',
      parts: [{ text: userMessage }]
    });

    if (this.conversationHistory.length > this.maxHistory) {
      this.conversationHistory = this.conversationHistory.slice(-this.maxHistory);
    }

    try {
      const url = `${CONFIG.GEMINI.API_ENDPOINT}?key=${this.apiKey}`;
      const body = {
        contents: [
          {
            role: 'user',
            parts: [{ text: CONFIG.GEMINI.SYSTEM_PROMPT + '\n\n' + contextStr }]
          },
          ...this.conversationHistory
        ],
        generationConfig: {
          maxOutputTokens: CONFIG.GEMINI.MAX_TOKENS,
          temperature: CONFIG.GEMINI.TEMPERATURE
        }
      };

      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });

      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        throw new Error(err.error?.message || `HTTP ${response.status}`);
      }

      const data = await response.json();
      const reply = data.candidates?.[0]?.content?.parts?.[0]?.text || 'No response generated.';
      this.conversationHistory.push({ role: 'model', parts: [{ text: reply }] });
      return reply;
    } catch (error) {
      this.conversationHistory.pop();
      throw error;
    }
  }

  async _callGeminiCompletion(prompt) {
    const url = `${CONFIG.GEMINI.API_ENDPOINT}?key=${this.apiKey}`;
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }]
      })
    });
    const data = await response.json();
    return data.candidates?.[0]?.content?.parts?.[0]?.text || '';
  }

  _buildContext(state) {
    if (!state || Object.keys(state).length === 0) {
      return 'Vehicle telemetry: Simulation standby.';
    }

    let ctx = '--- CURRENT VEHICLE TELEMETRY ---\n';

    if (state.riskState) {
      ctx += `\nRisk Level: ${state.riskState.label} (Level ${state.riskState.level})\n`;
      if (state.riskState.reasons?.length > 0) {
        ctx += `Reasons:\n${state.riskState.reasons.map(r => `- ${r.text}`).join('\n')}\n`;
      }
    }

    if (state.lastSensorData) {
      const s = state.lastSensorData;

      if (s.driver) {
        ctx += `\nDriver Monitoring:\n`;
        ctx += `- Drowsiness: ${(s.driver.drowsinessScore * 100).toFixed(0)}%\n`;
        ctx += `- Distraction: ${(s.driver.distractionScore * 100).toFixed(0)}%\n`;
        ctx += `- Eyes: ${s.driver.eyesClosed ? 'CLOSED' : 'Open'}\n`;
        ctx += `- Alcohol BAC: ${s.driver.alcoholLevel.toFixed(3)}\n`;
        ctx += `- Yawns (5 min): ${s.driver.yawnCount}\n`;
      }

      if (s.vehicle) {
        ctx += `\nVehicle Health:\n`;
        ctx += `- Speed: ${s.vehicle.speed.toFixed(0)} km/h\n`;
        ctx += `- Engine Temp: ${s.vehicle.engineTemp.toFixed(1)}°C\n`;
        ctx += `- Coolant Temp: ${s.vehicle.coolantTemp.toFixed(1)}°C\n`;
        ctx += `- Oil Pressure: ${s.vehicle.oilPressure.toFixed(1)} psi\n`;
        ctx += `- Battery: ${s.vehicle.batteryVoltage.toFixed(1)}V\n`;
        ctx += `- RPM: ${s.vehicle.rpm.toFixed(0)}\n`;
        ctx += `- Vibration: ${s.vehicle.vibration.toFixed(2)}g\n`;
        if (s.vehicle.tyrePressure) {
          ctx += `- Tyre Pressure: FL=${s.vehicle.tyrePressure.frontLeft.toFixed(1)} FR=${s.vehicle.tyrePressure.frontRight.toFixed(1)} RL=${s.vehicle.tyrePressure.rearLeft.toFixed(1)} RR=${s.vehicle.tyrePressure.rearRight.toFixed(1)} psi\n`;
        }
        if (s.vehicle.faultCodes?.length > 0) {
          ctx += `- Active Fault Codes: ${s.vehicle.faultCodes.join(', ')}\n`;
        }
      }

      if (s.environment) {
        ctx += `\nEnvironment & GPS:\n`;
        ctx += `- GPS Coordinates: ${s.environment.gps?.lat.toFixed(6)}, ${s.environment.gps?.lng.toFixed(6)}\n`;
        ctx += `- Traffic: ${s.environment.traffic}\n`;
        ctx += `- Weather: ${s.environment.weather}\n`;
        if (s.environment.hazard?.active) {
          ctx += `- Nearby Hazard: ${s.environment.hazard.type} (${s.environment.hazard.severity})\n`;
        }
      }

      if (s.emergency?.active) {
        ctx += `\nApproaching Emergency Vehicle:\n`;
        ctx += `- Vehicle Type: ${s.emergency.type}\n`;
        ctx += `- Distance: ${s.emergency.distance}m\n`;
        ctx += `- ETA: ${s.emergency.eta}s\n`;
      }
    }

    if (state.agentStatuses) {
      ctx += '\nActive Safety Agents:\n';
      for (const [id, agent] of Object.entries(state.agentStatuses)) {
        ctx += `- ${agent.name}: Risk Level ${agent.riskLevel}`;
        if (agent.assessment) {
          ctx += ` — ${agent.assessment.substring(0, 90)}`;
        }
        ctx += '\n';
      }
    }

    ctx += '\n--- END TELEMETRY ---';
    return ctx;
  }
}

export const aiService = new AIService();
export const geminiService = aiService; // Backwards-compatible alias
export default aiService;
