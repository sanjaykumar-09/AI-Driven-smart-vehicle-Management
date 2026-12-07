/* ============================================================
   SmartGuard AI Agent — Chart.js Wrappers
   ============================================================ */

import { CONFIG } from '../config.js';

// Chart.js is loaded via CDN — available as global `Chart`

export class StreamingChart {
  constructor(canvasId, options = {}) {
    this.canvas = document.getElementById(canvasId);
    if (!this.canvas) return;

    this.maxPoints = options.maxPoints || CONFIG.UI.CHART_MAX_POINTS;
    this.labels = [];
    this.datasets = options.datasets || [{ label: 'Value', borderColor: '#06d6a0', data: [] }];

    const chartDatasets = this.datasets.map(ds => ({
      label: ds.label,
      data: [],
      borderColor: ds.borderColor || '#06d6a0',
      backgroundColor: (ds.borderColor || '#06d6a0') + '15',
      borderWidth: 2,
      fill: ds.fill !== false,
      tension: 0.4,
      pointRadius: 0,
      pointHoverRadius: 4
    }));

    this.chart = new Chart(this.canvas, {
      type: 'line',
      data: {
        labels: this.labels,
        datasets: chartDatasets
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 300 },
        interaction: {
          mode: 'index',
          intersect: false
        },
        scales: {
          x: {
            display: true,
            grid: { color: 'rgba(148,163,184,0.06)' },
            ticks: {
              color: '#64748b',
              font: { size: 10, family: 'Inter' },
              maxTicksLimit: 8
            }
          },
          y: {
            display: true,
            grid: { color: 'rgba(148,163,184,0.06)' },
            ticks: {
              color: '#64748b',
              font: { size: 10, family: 'JetBrains Mono' }
            },
            min: options.yMin,
            max: options.yMax
          }
        },
        plugins: {
          legend: {
            display: chartDatasets.length > 1,
            position: 'top',
            labels: {
              color: '#94a3b8',
              font: { size: 11, family: 'Inter' },
              boxWidth: 12,
              padding: 15
            }
          },
          tooltip: {
            backgroundColor: '#1a2235',
            titleColor: '#f1f5f9',
            bodyColor: '#94a3b8',
            borderColor: 'rgba(148,163,184,0.2)',
            borderWidth: 1,
            padding: 10,
            bodyFont: { family: 'JetBrains Mono', size: 11 },
            titleFont: { family: 'Inter', size: 12 }
          }
        }
      }
    });
  }

  /**
   * Push new data point(s)
   */
  push(label, ...values) {
    if (!this.chart) return;

    this.labels.push(label);

    for (let i = 0; i < values.length && i < this.chart.data.datasets.length; i++) {
      this.chart.data.datasets[i].data.push(values[i]);
    }

    // Trim if exceeds max points
    if (this.labels.length > this.maxPoints) {
      this.labels.shift();
      for (const ds of this.chart.data.datasets) {
        ds.data.shift();
      }
    }

    this.chart.update('none');
  }

  /**
   * Clear all data
   */
  clear() {
    if (!this.chart) return;
    this.labels.length = 0;
    for (const ds of this.chart.data.datasets) {
      ds.data.length = 0;
    }
    this.chart.update();
  }

  destroy() {
    if (this.chart) {
      this.chart.destroy();
      this.chart = null;
    }
  }
}

export default StreamingChart;
