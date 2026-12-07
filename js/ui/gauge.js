/* ============================================================
   SmartGuard AI Agent — SVG Gauge Component
   ============================================================ */

export class Gauge {
  constructor(container, options = {}) {
    this.container = typeof container === 'string' ? document.querySelector(container) : container;
    this.options = {
      min: 0,
      max: 100,
      value: 0,
      label: '',
      unit: '',
      warnThreshold: 70,
      criticalThreshold: 90,
      size: 140,
      strokeWidth: 10,
      ...options
    };

    this.radius = (this.options.size - this.options.strokeWidth * 2) / 2;
    this.circumference = 2 * Math.PI * this.radius;
    this.currentValue = this.options.value;
    this._render();
  }

  _render() {
    const { size, strokeWidth } = this.options;
    const cx = size / 2;
    const cy = size / 2;

    this.container.innerHTML = `
      <div class="gauge-container">
        <svg class="gauge-svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
          <circle class="gauge-bg"
            cx="${cx}" cy="${cy}" r="${this.radius}"
            stroke-width="${strokeWidth}" />
          <circle class="gauge-fill normal"
            cx="${cx}" cy="${cy}" r="${this.radius}"
            stroke-width="${strokeWidth}"
            stroke-dasharray="${this.circumference}"
            stroke-dashoffset="${this.circumference}"
            data-gauge-fill />
          <g class="gauge-center-text">
            <text x="${cx}" y="${cy - 4}" class="gauge-center-value" data-gauge-value>0</text>
            <text x="${cx}" y="${cy + 16}" class="gauge-center-unit">${this.options.unit}</text>
          </g>
        </svg>
        <div class="gauge-label">${this.options.label}</div>
      </div>
    `;

    this.fillElement = this.container.querySelector('[data-gauge-fill]');
    this.valueElement = this.container.querySelector('[data-gauge-value]');

    this.update(this.options.value);
  }

  update(value) {
    const { min, max, warnThreshold, criticalThreshold } = this.options;
    const clampedValue = Math.max(min, Math.min(max, value));
    this.currentValue = clampedValue;

    // Calculate fill
    const percent = (clampedValue - min) / (max - min);
    const offset = this.circumference * (1 - percent * 0.75); // 270° arc

    this.fillElement.style.strokeDashoffset = offset;

    // Update value text
    this.valueElement.textContent = Number.isInteger(clampedValue)
      ? clampedValue
      : clampedValue.toFixed(1);

    // Update color class
    const fillClasses = ['normal', 'attention', 'warning', 'critical'];
    this.fillElement.classList.remove(...fillClasses);

    const percentOfRange = ((clampedValue - min) / (max - min)) * 100;

    if (percentOfRange >= (criticalThreshold / max) * 100) {
      this.fillElement.classList.add('critical');
    } else if (percentOfRange >= (warnThreshold / max) * 100) {
      this.fillElement.classList.add('warning');
    } else if (percentOfRange >= 50) {
      this.fillElement.classList.add('attention');
    } else {
      this.fillElement.classList.add('normal');
    }
  }

  /**
   * Update for "low is bad" metrics (e.g., oil pressure, battery, tyre pressure)
   */
  updateInverse(value) {
    const { min, max, warnThreshold, criticalThreshold } = this.options;
    const clampedValue = Math.max(min, Math.min(max, value));
    this.currentValue = clampedValue;

    const percent = (clampedValue - min) / (max - min);
    const offset = this.circumference * (1 - percent * 0.75);

    this.fillElement.style.strokeDashoffset = offset;
    this.valueElement.textContent = clampedValue.toFixed(1);

    const fillClasses = ['normal', 'attention', 'warning', 'critical'];
    this.fillElement.classList.remove(...fillClasses);

    if (clampedValue <= criticalThreshold) {
      this.fillElement.classList.add('critical');
    } else if (clampedValue <= warnThreshold) {
      this.fillElement.classList.add('warning');
    } else {
      this.fillElement.classList.add('normal');
    }
  }

  getValue() {
    return this.currentValue;
  }
}

export default Gauge;
