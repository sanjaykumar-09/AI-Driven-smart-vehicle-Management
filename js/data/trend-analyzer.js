/* ============================================================
   SmartGuard AI Agent — Trend Analyzer
   ============================================================ */

import { db } from './db.js';
import { CONFIG } from '../config.js';

class TrendAnalyzer {
  constructor() {
    this.tripAverages = []; // Cached trip-level averages
  }

  /**
   * Record a sensor snapshot for trend analysis
   */
  async recordSnapshot(sensorData, tripId = 'current') {
    await db.add(db.STORES.SENSOR_HISTORY, {
      tripId,
      engineTemp: sensorData.vehicle?.engineTemp,
      coolantTemp: sensorData.vehicle?.coolantTemp,
      oilPressure: sensorData.vehicle?.oilPressure,
      batteryVoltage: sensorData.vehicle?.batteryVoltage,
      vibration: sensorData.vehicle?.vibration,
      tyrePressureRL: sensorData.vehicle?.tyrePressure?.rearLeft,
      tyrePressureRR: sensorData.vehicle?.tyrePressure?.rearRight,
      tyrePressureFL: sensorData.vehicle?.tyrePressure?.frontLeft,
      tyrePressureFR: sensorData.vehicle?.tyrePressure?.frontRight,
      speed: sensorData.vehicle?.speed,
      rpm: sensorData.vehicle?.rpm,
      timestamp: Date.now()
    });
  }

  /**
   * Analyze trends for a specific metric
   * Returns { trend: 'increasing'|'decreasing'|'stable', rate, values, anomaly }
   */
  async analyzeTrend(metric, windowMs = 60000) {
    const now = Date.now();
    const records = await db.getByTimeRange(
      db.STORES.SENSOR_HISTORY,
      now - windowMs,
      now,
      200
    );

    if (records.length < 5) {
      return { trend: 'insufficient_data', rate: 0, values: [], anomaly: false };
    }

    const values = records
      .map(r => ({ value: r[metric], time: r.timestamp }))
      .filter(v => v.value != null)
      .sort((a, b) => a.time - b.time);

    if (values.length < 5) {
      return { trend: 'insufficient_data', rate: 0, values: [], anomaly: false };
    }

    // Calculate moving average
    const movingAvg = this._movingAverage(values.map(v => v.value), 5);

    // Calculate rate of change (linear regression)
    const rate = this._linearRegressionSlope(values);

    // Determine trend direction
    let trend = 'stable';
    const absRate = Math.abs(rate);
    if (absRate > 0.01) {
      trend = rate > 0 ? 'increasing' : 'decreasing';
    }

    // Detect anomalies using z-score
    const anomaly = this._detectAnomaly(values.map(v => v.value));

    return {
      trend,
      rate: rate.toFixed(4),
      currentAvg: movingAvg[movingAvg.length - 1]?.toFixed(2),
      values: values.slice(-20),
      anomaly
    };
  }

  /**
   * Get comprehensive predictive analysis
   */
  async getFullAnalysis() {
    const metrics = [
      { key: 'engineTemp', label: 'Engine Temperature', unit: '°C', dangerDirection: 'increasing' },
      { key: 'batteryVoltage', label: 'Battery Voltage', unit: 'V', dangerDirection: 'decreasing' },
      { key: 'tyrePressureRL', label: 'Rear-Left Tyre', unit: 'psi', dangerDirection: 'decreasing' },
      { key: 'tyrePressureFL', label: 'Front-Left Tyre', unit: 'psi', dangerDirection: 'decreasing' },
      { key: 'vibration', label: 'Engine Vibration', unit: 'g', dangerDirection: 'increasing' },
      { key: 'oilPressure', label: 'Oil Pressure', unit: 'psi', dangerDirection: 'decreasing' },
      { key: 'coolantTemp', label: 'Coolant Temperature', unit: '°C', dangerDirection: 'increasing' }
    ];

    const results = [];
    for (const metric of metrics) {
      const trend = await this.analyzeTrend(metric.key);
      const isDangerous = trend.trend === metric.dangerDirection && Math.abs(parseFloat(trend.rate)) > 0.05;

      results.push({
        ...metric,
        ...trend,
        isDangerous,
        prediction: isDangerous
          ? `${metric.label} is ${trend.trend}. May need attention soon.`
          : null
      });
    }

    return results;
  }

  // --- Math Utilities ---

  _movingAverage(values, window) {
    const result = [];
    for (let i = 0; i < values.length; i++) {
      const start = Math.max(0, i - window + 1);
      const slice = values.slice(start, i + 1);
      const avg = slice.reduce((a, b) => a + b, 0) / slice.length;
      result.push(avg);
    }
    return result;
  }

  _linearRegressionSlope(dataPoints) {
    const n = dataPoints.length;
    if (n < 2) return 0;

    // Normalize timestamps
    const t0 = dataPoints[0].time;
    const xs = dataPoints.map(d => (d.time - t0) / 1000); // seconds
    const ys = dataPoints.map(d => d.value);

    const sumX = xs.reduce((a, b) => a + b, 0);
    const sumY = ys.reduce((a, b) => a + b, 0);
    const sumXY = xs.reduce((total, x, i) => total + x * ys[i], 0);
    const sumX2 = xs.reduce((total, x) => total + x * x, 0);

    const denom = n * sumX2 - sumX * sumX;
    if (Math.abs(denom) < 1e-10) return 0;

    return (n * sumXY - sumX * sumY) / denom;
  }

  _detectAnomaly(values) {
    if (values.length < 10) return false;

    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    const variance = values.reduce((sum, v) => sum + (v - mean) ** 2, 0) / values.length;
    const stdDev = Math.sqrt(variance);

    if (stdDev < 0.001) return false;

    // Check if the last value is an anomaly (z-score > 2.5)
    const lastValue = values[values.length - 1];
    const zScore = Math.abs((lastValue - mean) / stdDev);

    return zScore > 2.5;
  }

  /**
   * Pluggable interface for future ML model
   * @param {Function} modelFn - Function that takes values array and returns prediction
   */
  setMLModel(modelFn) {
    this._mlModel = modelFn;
  }

  async predictWithML(metric) {
    if (!this._mlModel) return null;

    const trend = await this.analyzeTrend(metric, 120000);
    if (trend.values.length < 10) return null;

    return this._mlModel(trend.values.map(v => v.value));
  }
}

export const trendAnalyzer = new TrendAnalyzer();
export default trendAnalyzer;
