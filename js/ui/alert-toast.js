/* ============================================================
   SmartGuard AI Agent — Toast Notification System
   ============================================================ */

import { CONFIG } from '../config.js';
import { eventBus, EVENTS } from '../core/event-bus.js';

class AlertToast {
  constructor() {
    this.container = null;
    this.toasts = [];
    this.maxToasts = CONFIG.UI.MAX_TOASTS;
  }

  init() {
    // Create container
    this.container = document.createElement('div');
    this.container.className = 'toast-container';
    document.body.appendChild(this.container);

    // Listen for toast events
    eventBus.on(EVENTS.TOAST_SHOW, (data) => this.show(data));
  }

  show({ title, message, level = 1, duration = CONFIG.UI.TOAST_DURATION_MS }) {
    // Limit active toasts
    while (this.toasts.length >= this.maxToasts) {
      this._remove(this.toasts[0].id);
    }

    const id = Date.now() + Math.random();
    const levelIcons = {
      0: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>`,
      1: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>`,
      2: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`,
      3: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="7.86 2 16.14 2 22 7.86 22 16.14 16.14 22 7.86 22 2 16.14 2 7.86 7.86 2"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>`
    };

    const toastEl = document.createElement('div');
    toastEl.className = `toast level-${level}`;
    toastEl.dataset.toastId = id;
    toastEl.innerHTML = `
      <div class="toast-icon">${levelIcons[level] || levelIcons[1]}</div>
      <div class="toast-body">
        <div class="toast-title">${this._escape(title)}</div>
        <div class="toast-message">${this._escape(message)}</div>
      </div>
      <button class="toast-close" data-close>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
      </button>
      <div class="toast-progress" style="animation-duration: ${duration}ms"></div>
    `;

    // Close button
    toastEl.querySelector('[data-close]').addEventListener('click', () => {
      this._remove(id);
    });

    this.container.appendChild(toastEl);
    this.toasts.push({ id, element: toastEl });

    // Auto-dismiss
    const timeoutId = setTimeout(() => this._remove(id), duration);

    // Store timeout for cleanup
    toastEl._timeoutId = timeoutId;
  }

  _remove(id) {
    const index = this.toasts.findIndex(t => t.id === id);
    if (index === -1) return;

    const toast = this.toasts[index];
    if (toast.element._timeoutId) {
      clearTimeout(toast.element._timeoutId);
    }

    toast.element.classList.add('exiting');
    setTimeout(() => {
      toast.element.remove();
    }, 300);

    this.toasts.splice(index, 1);
  }

  _escape(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  clear() {
    for (const toast of [...this.toasts]) {
      this._remove(toast.id);
    }
  }
}

export const alertToast = new AlertToast();
export default alertToast;
