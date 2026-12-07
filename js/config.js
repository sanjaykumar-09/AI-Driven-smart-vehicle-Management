/* ============================================================
   SmartGuard AI Agent — Configuration & Thresholds
   ============================================================ */

export const CONFIG = {
  // Application
  APP_NAME: 'SmartGuard AI Agent',
  VERSION: '1.0.0',
  SIMULATION_INTERVAL_MS: 1000, // Sensor update rate

  // Risk Levels
  RISK_LEVELS: {
    NORMAL: 0,
    ATTENTION: 1,
    WARNING: 2,
    CRITICAL: 3
  },

  RISK_LABELS: {
    0: 'NORMAL',
    1: 'ATTENTION',
    2: 'WARNING',
    3: 'CRITICAL'
  },

  RISK_DESCRIPTIONS: {
    0: 'All systems operating within normal parameters.',
    1: 'Minor abnormality detected. Monitoring closely.',
    2: 'Potential safety problem detected. Action recommended.',
    3: 'Immediate safety action may be required.'
  },

  RISK_ICONS: {
    0: '✅',
    1: '⚡',
    2: '⚠️',
    3: '🚨'
  },

  // --- Driver Safety Thresholds ---
  DRIVER: {
    EYE_CLOSURE_WARN_MS: 2000,      // 2 seconds
    EYE_CLOSURE_CRITICAL_MS: 4000,   // 4 seconds
    BLINK_RATE_LOW: 8,               // blinks per minute (drowsy)
    BLINK_RATE_HIGH: 30,             // blinks per minute (stressed)
    YAWN_WARN_COUNT: 3,             // yawns in 5 min window
    YAWN_CRITICAL_COUNT: 6,
    HEAD_POSE_DEVIATION_WARN: 25,    // degrees
    HEAD_POSE_DEVIATION_CRITICAL: 40,
    LOOK_AWAY_WARN_MS: 3000,        // 3 seconds
    LOOK_AWAY_CRITICAL_MS: 5000,
    ALCOHOL_WARN_LEVEL: 0.03,       // BAC (prototype threshold)
    ALCOHOL_CRITICAL_LEVEL: 0.05,
    DROWSINESS_SCORE_WARN: 0.5,
    DROWSINESS_SCORE_CRITICAL: 0.75,
    DISTRACTION_SCORE_WARN: 0.4,
    DISTRACTION_SCORE_CRITICAL: 0.7
  },

  // --- Vehicle Health Thresholds ---
  VEHICLE: {
    ENGINE_TEMP_NORMAL_MIN: 75,      // °C
    ENGINE_TEMP_NORMAL_MAX: 105,
    ENGINE_TEMP_WARN: 110,
    ENGINE_TEMP_CRITICAL: 120,
    OIL_PRESSURE_NORMAL_MIN: 25,     // psi
    OIL_PRESSURE_WARN: 20,
    OIL_PRESSURE_CRITICAL: 15,
    OIL_TEMP_NORMAL_MAX: 115,        // °C
    OIL_TEMP_WARN: 125,
    OIL_TEMP_CRITICAL: 140,
    COOLANT_TEMP_NORMAL_MAX: 100,    // °C
    COOLANT_TEMP_WARN: 110,
    COOLANT_TEMP_CRITICAL: 120,
    BATTERY_VOLTAGE_NORMAL_MIN: 12.4, // V
    BATTERY_VOLTAGE_WARN: 11.8,
    BATTERY_VOLTAGE_CRITICAL: 11.0,
    TYRE_PRESSURE_NORMAL_MIN: 30,    // psi
    TYRE_PRESSURE_NORMAL_MAX: 35,
    TYRE_PRESSURE_WARN: 27,
    TYRE_PRESSURE_CRITICAL: 22,
    RPM_NORMAL_MAX: 5000,
    RPM_WARN: 5500,
    RPM_CRITICAL: 6500,
    SPEED_WARN: 100,                 // km/h
    SPEED_CRITICAL: 130,
    VIBRATION_NORMAL_MAX: 2.0,       // g
    VIBRATION_WARN: 3.5,
    VIBRATION_CRITICAL: 5.0
  },

  // --- Accident Detection ---
  ACCIDENT: {
    IMPACT_THRESHOLD_G: 4.0,         // g-force for suspected impact
    IMPACT_CRITICAL_G: 8.0,          // g-force for likely accident
    CANCELLATION_COUNTDOWN_SEC: 30,  // seconds to cancel
    SPEED_CHANGE_THRESHOLD: 30,      // km/h sudden change
    MIN_SPEED_FOR_ACCIDENT: 15       // km/h minimum speed consideration
  },

  // --- Emergency Vehicle ---
  EMERGENCY: {
    NOTIFICATION_RADIUS_M: 500,      // meters
    APPROACH_WARNING_M: 400,
    INTERSECTION_CHECK_RADIUS_M: 200
  },

  // --- Predictive Maintenance ---
  PREDICTIVE: {
    TREND_WINDOW_TRIPS: 10,          // analyze last N trips
    PRESSURE_DECLINE_RATE: 0.5,      // psi per trip
    TEMP_TREND_THRESHOLD: 3,         // °C per trip
    VOLTAGE_DECLINE_RATE: 0.1,       // V per trip
    VIBRATION_INCREASE_RATE: 0.2     // g per trip
  },

  // --- Groq AI API ---
  GROQ: {
    API_KEY: '',
    API_ENDPOINT: 'https://api.groq.com/openai/v1/chat/completions',
    MODEL: 'openai/gpt-oss-120b',
    FALLBACK_MODEL: 'openai/gpt-oss-20b',
    MAX_TOKENS: 1024,
    TEMPERATURE: 0.6,
    SYSTEM_PROMPT: `You are SmartGuard AI, an intelligent autonomous vehicle safety assistant and spatial navigation copilot. You have access to real-time vehicle telemetry, sensor streams, driver state, road hazards, and GPS coordinates.

Your responsibilities:
- Answer questions about vehicle status, safety events, and maintenance needs
- Explain alerts, warnings, and diagnostic trouble codes in clear, actionable language
- Provide safety recommendations based on real-time vehicle and road conditions
- Assist with tactical navigation, safe pull-over recommendations, and emergency corridors
- Act as an intelligent copilot for drivers and fleet managers

Always be concise, accurate, and safety-focused. When referencing telemetry, cite specific sensor values.
Format responses with bullet points and bold text for clarity.`
  },

  // --- Gemini API (Legacy / Alternative) ---
  GEMINI: {
    API_ENDPOINT: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent',
    MODEL: 'gemini-2.0-flash',
    MAX_TOKENS: 1024,
    TEMPERATURE: 0.7,
    SYSTEM_PROMPT: `You are SmartGuard AI, an intelligent vehicle safety assistant.`
  },

  // --- Map ---
  MAP: {
    DEFAULT_CENTER: [12.9716, 77.5946], // Bangalore, India
    DEFAULT_ZOOM: 14,
    TILE_URL: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    TILE_ATTRIBUTION: '© OpenStreetMap contributors',
    SAFE_HAVENS: [
      { name: 'Manipal Hospital Emergency Bay', lat: 12.9608, lng: 77.6476, type: 'hospital', distance: '1.4 km' },
      { name: 'Kalyan Nagar Emergency Service Point', lat: 12.9750, lng: 77.6078, type: 'shelter', distance: '1.8 km' },
      { name: 'Highway Service Lay-by (Lane 1)', lat: 12.9785, lng: 77.5890, type: 'pullover', distance: '0.9 km' },
      { name: 'Apollo Emergency Care Unit', lat: 12.9680, lng: 77.5990, type: 'hospital', distance: '1.1 km' }
    ]
  },

  // --- UI ---
  UI: {
    TOAST_DURATION_MS: 6000,
    MAX_TOASTS: 5,
    EVENT_FEED_MAX: 50,
    CHART_MAX_POINTS: 60
  }
};

export default CONFIG;
