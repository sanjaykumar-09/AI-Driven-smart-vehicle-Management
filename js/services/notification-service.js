/* ============================================================
   SmartGuard AI Agent — Notification Service
   ============================================================ */

import { eventBus, EVENTS } from '../core/event-bus.js';
import { audioService } from './audio-service.js';
import { speechService } from './speech-service.js';
import { db } from '../data/db.js';

class NotificationService {
  constructor() {
    this.notifications = [];
    this.maxNotifications = 100;
    this.browserNotificationsEnabled = false;
  }

  init() {
    // Request browser notification permission
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission().then(p => {
        this.browserNotificationsEnabled = p === 'granted';
      });
    } else if ('Notification' in window) {
      this.browserNotificationsEnabled = Notification.permission === 'granted';
    }

    // Listen for notification events
    eventBus.on(EVENTS.NOTIFICATION_NEW, (data) => this._handleNotification(data));
    eventBus.on(EVENTS.NOTIFICATION_VOICE, (data) => this._handleVoice(data));
    eventBus.on(EVENTS.NOTIFICATION_SOUND, (data) => this._handleSound(data));
  }

  _handleNotification(data) {
    const notification = {
      id: Date.now(),
      title: data.title || 'SmartGuard Alert',
      message: data.message || '',
      level: data.level || 1,
      isOwnerAlert: data.isOwnerAlert || false,
      read: false,
      timestamp: Date.now()
    };

    this.notifications.unshift(notification);
    if (this.notifications.length > this.maxNotifications) {
      this.notifications.pop();
    }

    // Store in DB
    this._storeAlert(notification);

    // Browser notification for WARNING+ or owner alerts
    if ((notification.level >= 2 || notification.isOwnerAlert) && this.browserNotificationsEnabled) {
      this._showBrowserNotification(notification);
    }

    // Play notification sound
    audioService.playNotification();
  }

  _handleVoice(data) {
    speechService.speak(data.message, data.level || 1);

    // Also play appropriate warning sound
    if (data.level >= 2) {
      audioService.playWarning(data.level);
    }
  }

  _handleSound(data) {
    audioService.playWarning(data.level || 2);
  }

  _showBrowserNotification(notification) {
    try {
      const n = new Notification(notification.title, {
        body: notification.message,
        icon: '🛡️',
        badge: '🛡️',
        tag: `smartguard-${notification.level}`,
        renotify: true
      });

      setTimeout(() => n.close(), 8000);
    } catch (e) {
      console.warn('[Notifications] Browser notification failed:', e);
    }
  }

  async _storeAlert(notification) {
    try {
      await db.add(db.STORES.ALERTS, {
        title: notification.title,
        message: notification.message,
        level: notification.level,
        isOwnerAlert: notification.isOwnerAlert,
        timestamp: notification.timestamp
      });
    } catch (e) { /* silent */ }
  }

  getNotifications(limit = 20) {
    return this.notifications.slice(0, limit);
  }

  getUnreadCount() {
    return this.notifications.filter(n => !n.read).length;
  }

  markRead(id) {
    const n = this.notifications.find(n => n.id === id);
    if (n) n.read = true;
  }

  markAllRead() {
    this.notifications.forEach(n => n.read = true);
  }

  clear() {
    this.notifications = [];
  }
}

export const notificationService = new NotificationService();
export default notificationService;
