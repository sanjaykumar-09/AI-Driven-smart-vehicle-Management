/* ============================================================
   SmartGuard AI Agent — Chat View
   ============================================================ */

import { geminiService } from '../services/gemini-service.js';
import { orchestrator } from '../core/agent-orchestrator.js';

class ChatView {
  constructor() {
    this.container = null;
    this.messagesEl = null;
    this.inputEl = null;
    this.sendBtn = null;
    this.typingEl = null;
    this.messages = [];
    this.isProcessing = false;
  }

  init() {
    this.container = document.getElementById('chat-messages');
    this.inputEl = document.getElementById('chat-input');
    this.sendBtn = document.getElementById('chat-send');
    this.typingEl = document.getElementById('chat-typing');

    if (!this.inputEl || !this.sendBtn) return;

    // Send on button click
    this.sendBtn.addEventListener('click', () => this._send());

    // Send on Enter
    this.inputEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        this._send();
      }
    });

    // Quick action buttons
    document.querySelectorAll('.quick-action-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        this.inputEl.value = btn.textContent.trim();
        this._send();
      });
    });

    // Add welcome message
    this._addMessage('agent', `Welcome to **SmartGuard AI** 🛡️\n\nI'm your intelligent vehicle safety assistant. I can answer questions about:\n\n• Current vehicle status\n• Safety alerts and warnings\n• Driver monitoring data\n• Maintenance recommendations\n• Emergency vehicle tracking\n• Road hazards\n\nTry asking me something, or use the quick actions below!`);
  }

  async _send() {
    const text = this.inputEl.value.trim();
    if (!text || this.isProcessing) return;

    this.inputEl.value = '';
    this._addMessage('user', text);

    this.isProcessing = true;
    this.sendBtn.disabled = true;
    this._showTyping(true);

    try {
      // Get current system state for context
      const systemState = orchestrator.getSystemState();

      // Send to Gemini
      const response = await geminiService.chat(text, systemState);

      this._addMessage('agent', response);
    } catch (error) {
      this._addMessage('agent', `⚠️ Sorry, I encountered an error: ${error.message}`);
    } finally {
      this.isProcessing = false;
      this.sendBtn.disabled = false;
      this._showTyping(false);
    }
  }

  _addMessage(role, text) {
    if (!this.container) return;

    const msg = { role, text, time: new Date() };
    this.messages.push(msg);

    const timeStr = msg.time.toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit' });

    const msgEl = document.createElement('div');
    msgEl.className = `chat-message ${role}`;
    msgEl.innerHTML = `
      <div class="message-avatar">
        ${role === 'agent' ? '🛡️' : '👤'}
      </div>
      <div class="message-content">
        <div class="message-bubble">${this._formatMessage(text)}</div>
        <div class="message-time">${timeStr}</div>
      </div>
    `;

    // Insert before typing indicator
    if (this.typingEl) {
      this.container.insertBefore(msgEl, this.typingEl);
    } else {
      this.container.appendChild(msgEl);
    }

    // Scroll to bottom
    this.container.scrollTop = this.container.scrollHeight;
  }

  _formatMessage(text) {
    // Simple markdown-like formatting
    return text
      .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')   // bold
      .replace(/\*(.*?)\*/g, '<em>$1</em>')                // italic
      .replace(/`(.*?)`/g, '<code>$1</code>')              // inline code
      .replace(/\n/g, '<br>')                               // newlines
      .replace(/•/g, '&bull;')                              // bullets
      .replace(/^- (.*)/gm, '&bull; $1')                   // dash bullets
      .replace(/^\d+\. (.*)/gm, (_, item) => `&bull; ${item}`); // numbered to bullet
  }

  _showTyping(show) {
    if (this.typingEl) {
      this.typingEl.style.display = show ? 'flex' : 'none';
      if (show) {
        this.container.scrollTop = this.container.scrollHeight;
      }
    }
  }

  clearChat() {
    if (this.container) {
      // Remove all messages but keep typing indicator
      const children = [...this.container.children];
      for (const child of children) {
        if (child !== this.typingEl) {
          child.remove();
        }
      }
    }
    this.messages = [];
    geminiService.clearHistory();
  }
}

export const chatView = new ChatView();
export default chatView;
