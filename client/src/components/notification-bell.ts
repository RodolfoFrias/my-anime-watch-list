import { notifications as notifApi } from '../api';
import { store, setNotifications } from '../store';

export class NotificationBell extends HTMLElement {
  private unsubscribe: (() => void) | null = null;

  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
  }

  connectedCallback() {
    this.render();
    //this.loadNotifications();
    this.setupEvents();

    // Subscribe to store changes
    this.unsubscribe = store.subscribe(() => this.updateBadge());
  }

  disconnectedCallback() {
    this.unsubscribe?.();
  }

  private async loadNotifications() {
    try {
      const notifications = await notifApi.list();
      setNotifications(notifications.map(n => ({
        id: n.id,
        title: n.title,
        is_read: n.is_read,
      })));
    } catch (error) {
      console.error('Failed to load notifications:', error);
    }
  }

  private setupEvents() {
    this.shadowRoot?.querySelector('.bell-btn')?.addEventListener('click', () => {
      const dropdown = this.shadowRoot?.querySelector('.dropdown');
      dropdown?.classList.toggle('open');
    });

    // Close dropdown when clicking outside
    document.addEventListener('click', (e) => {
      if (!this.contains(e.target as Node)) {
        this.shadowRoot?.querySelector('.dropdown')?.classList.remove('open');
      }
    });
  }

  private updateBadge() {
    const badge = this.shadowRoot?.querySelector('.badge');
    const { unreadCount } = store.getState();
    
    if (badge) {
      badge.textContent = unreadCount > 9 ? '9+' : String(unreadCount);
      (badge as HTMLElement).style.display = unreadCount > 0 ? 'flex' : 'none';
    }
  }

  private render() {
    const { notifications, unreadCount } = store.getState();

    this.shadowRoot!.innerHTML = `
      <style>
        :host {
          position: relative;
          display: inline-block;
        }

        .bell-btn {
          position: relative;
          padding: 0.5rem;
          background: none;
          border: none;
          cursor: pointer;
          color: var(--color-text-secondary, #94a3b8);
          border-radius: 0.5rem;
          transition: all 0.15s ease;
        }

        .bell-btn:hover {
          background: var(--color-bg-tertiary, #334155);
          color: var(--color-text, #f1f5f9);
        }

        .badge {
          position: absolute;
          top: 0;
          right: 0;
          min-width: 18px;
          height: 18px;
          background: var(--color-error, #ef4444);
          color: white;
          font-size: 0.7rem;
          font-weight: 600;
          border-radius: 9999px;
          display: ${unreadCount > 0 ? 'flex' : 'none'};
          align-items: center;
          justify-content: center;
          padding: 0 4px;
        }

        .dropdown {
          position: absolute;
          top: 100%;
          right: 0;
          width: 320px;
          max-height: 400px;
          overflow-y: auto;
          background: var(--color-bg-secondary, #1e293b);
          border: 1px solid var(--color-border, #334155);
          border-radius: 0.75rem;
          box-shadow: 0 10px 30px rgba(0, 0, 0, 0.3);
          display: none;
          z-index: 1000;
        }

        .dropdown.open {
          display: block;
        }

        .dropdown-header {
          padding: 1rem;
          border-bottom: 1px solid var(--color-border, #334155);
          font-weight: 600;
          color: var(--color-text, #f1f5f9);
        }

        .notification-item {
          padding: 1rem;
          border-bottom: 1px solid var(--color-border, #334155);
          cursor: pointer;
          transition: background 0.15s ease;
        }

        .notification-item:hover {
          background: var(--color-bg-tertiary, #334155);
        }

        .notification-item.unread {
          background: rgba(99, 102, 241, 0.1);
        }

        .notification-title {
          font-size: 0.875rem;
          color: var(--color-text, #f1f5f9);
          margin-bottom: 0.25rem;
        }

        .notification-time {
          font-size: 0.75rem;
          color: var(--color-text-muted, #64748b);
        }

        .empty {
          padding: 2rem;
          text-align: center;
          color: var(--color-text-muted, #64748b);
        }
      </style>

      <button class="bell-btn">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/>
          <path d="M13.73 21a2 2 0 0 1-3.46 0"/>
        </svg>
        <span class="badge">${unreadCount > 9 ? '9+' : unreadCount}</span>
      </button>

      <div class="dropdown">
        <div class="dropdown-header">Notifications</div>
        ${notifications.length === 0 ? `
          <div class="empty">No notifications</div>
        ` : notifications.slice(0, 10).map(n => `
          <div class="notification-item ${n.is_read ? '' : 'unread'}">
            <div class="notification-title">${n.title}</div>
          </div>
        `).join('')}
      </div>
    `;
  }
}
