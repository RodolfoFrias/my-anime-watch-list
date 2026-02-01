import { auth, recommendations as recsApi, type Recommendation } from '../api';
import { store, clearUser, showToast } from '../store';
import { navigate } from '../router';

export class ProfilePage extends HTMLElement {
  private recommendationsList: Recommendation[] = [];
  private loading = true;

  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
  }

  connectedCallback() {
    this.render();
    this.loadData();
  }

  private async loadData() {
    try {
      this.recommendationsList = await recsApi.list();
    } catch (error) {
      console.error('Failed to load recommendations:', error);
    } finally {
      this.loading = false;
      this.render();
      this.setupEvents();
    }
  }

  private setupEvents() {
    // Logout button
    this.shadowRoot?.querySelector('#logout-btn')?.addEventListener('click', async () => {
      try {
        await auth.logout();
        clearUser();
        navigate('/');
        showToast('Logged out successfully');
      } catch (error) {
        showToast((error as Error).message);
      }
    });

    // Subscribe to push
    this.shadowRoot?.querySelector('#push-btn')?.addEventListener('click', async () => {
      try {
        const permission = await Notification.requestPermission();
        if (permission === 'granted') {
          // In a real app, you'd get the VAPID public key from the server
          showToast('Push notifications enabled!');
        } else {
          showToast('Push notifications denied');
        }
      } catch (error) {
        showToast('Failed to enable push notifications');
      }
    });

    // Mark recommendation as read
    this.shadowRoot?.querySelectorAll('[data-action="mark-read"]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const id = (btn as HTMLElement).dataset.id!;
        try {
          await recsApi.markRead(id);
          const idx = this.recommendationsList.findIndex(r => r.id === id);
          if (idx !== -1) {
            this.recommendationsList[idx].is_read = true;
          }
          this.render();
          this.setupEvents();
        } catch (error) {
          console.error('Failed to mark as read:', error);
        }
      });
    });
  }

  private render() {
    const { user } = store.getState();
    const unreadRecs = this.recommendationsList.filter(r => !r.is_read);

    this.shadowRoot!.innerHTML = `
      <style>
        :host {
          display: block;
        }

        .container {
          max-width: 800px;
          margin: 0 auto;
          padding: 1rem;
        }

        .profile-header {
          display: flex;
          align-items: center;
          gap: 1.5rem;
          padding: 2rem;
          background: var(--color-bg-secondary, #1e293b);
          border-radius: 1rem;
          margin-bottom: 2rem;
          border: 1px solid var(--color-border, #334155);
        }

        .avatar {
          width: 80px;
          height: 80px;
          background: linear-gradient(135deg, var(--color-primary, #6366f1), var(--color-accent, #f472b6));
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          color: white;
          font-size: 2rem;
          font-weight: 700;
        }

        .profile-info h1 {
          font-size: 1.5rem;
          color: var(--color-text, #f1f5f9);
          margin-bottom: 0.25rem;
        }

        .profile-info p {
          color: var(--color-text-muted, #64748b);
          font-size: 0.875rem;
        }

        .section {
          margin-bottom: 2rem;
        }

        h2 {
          font-size: 1.25rem;
          margin-bottom: 1rem;
          color: var(--color-text, #f1f5f9);
        }

        .settings-card {
          background: var(--color-bg-secondary, #1e293b);
          border-radius: 0.75rem;
          padding: 1rem;
          border: 1px solid var(--color-border, #334155);
        }

        .setting-item {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 1rem 0;
          border-bottom: 1px solid var(--color-border, #334155);
        }

        .setting-item:last-child {
          border-bottom: none;
        }

        .setting-label {
          color: var(--color-text, #f1f5f9);
        }

        .setting-desc {
          font-size: 0.875rem;
          color: var(--color-text-muted, #64748b);
          margin-top: 0.25rem;
        }

        .btn {
          padding: 0.5rem 1rem;
          border-radius: 0.5rem;
          font-size: 0.875rem;
          cursor: pointer;
          transition: all 0.15s ease;
          border: none;
        }

        .btn-primary {
          background: var(--color-primary, #6366f1);
          color: white;
        }

        .btn-primary:hover {
          background: var(--color-primary-hover, #818cf8);
        }

        .btn-danger {
          background: var(--color-error, #ef4444);
          color: white;
        }

        .btn-danger:hover {
          background: #dc2626;
        }

        .recommendation-item {
          display: flex;
          gap: 1rem;
          padding: 1rem;
          background: var(--color-bg-secondary, #1e293b);
          border-radius: 0.75rem;
          margin-bottom: 0.75rem;
          border: 1px solid var(--color-border, #334155);
          cursor: pointer;
          transition: transform 0.15s ease;
        }

        .recommendation-item:hover {
          transform: translateX(4px);
        }

        .recommendation-item.unread {
          border-left: 3px solid var(--color-primary, #6366f1);
        }

        .rec-image {
          width: 60px;
          height: 90px;
          border-radius: 0.5rem;
          overflow: hidden;
          flex-shrink: 0;
        }

        .rec-image img {
          width: 100%;
          height: 100%;
          object-fit: cover;
        }

        .rec-content {
          flex: 1;
        }

        .rec-title {
          font-weight: 500;
          color: var(--color-text, #f1f5f9);
          margin-bottom: 0.25rem;
        }

        .rec-from {
          font-size: 0.875rem;
          color: var(--color-text-secondary, #94a3b8);
          margin-bottom: 0.5rem;
        }

        .rec-message {
          font-size: 0.875rem;
          color: var(--color-text-muted, #64748b);
        }

        .empty {
          text-align: center;
          padding: 2rem;
          color: var(--color-text-muted, #64748b);
        }
      </style>

      <div class="container">
        <div class="profile-header">
          <div class="avatar">${user?.username?.[0]?.toUpperCase() || '?'}</div>
          <div class="profile-info">
            <h1>${user?.username || 'User'}</h1>
            <p>Member since ${user ? 'recently' : 'unknown'}</p>
          </div>
        </div>

        <div class="section">
          <h2>Recommendations from Friends ${unreadRecs.length > 0 ? `(${unreadRecs.length} new)` : ''}</h2>
          ${this.loading ? `<p>Loading...</p>` : 
            this.recommendationsList.length === 0 ? `
              <div class="empty">No recommendations yet</div>
            ` : this.recommendationsList.map(rec => `
              <div class="recommendation-item ${rec.is_read ? '' : 'unread'}" 
                   data-action="mark-read" data-id="${rec.id}"
                   onclick="navigate('/anime/${rec.anime_id}')">
                <div class="rec-image">
                  <img src="${rec.anime_image_url || ''}" alt="${rec.anime_title}">
                </div>
                <div class="rec-content">
                  <div class="rec-title">${rec.anime_title}</div>
                  <div class="rec-from">Recommended by ${rec.from_username}</div>
                  ${rec.message ? `<div class="rec-message">"${rec.message}"</div>` : ''}
                </div>
              </div>
            `).join('')
          }
        </div>

        <div class="section">
          <h2>Settings</h2>
          <div class="settings-card">
            <div class="setting-item">
              <div>
                <div class="setting-label">Push Notifications</div>
                <div class="setting-desc">Get notified when friends recommend anime</div>
              </div>
              <button class="btn btn-primary" id="push-btn">Enable</button>
            </div>

            <div class="setting-item">
              <div>
                <div class="setting-label">Logout</div>
                <div class="setting-desc">Sign out of your account</div>
              </div>
              <button class="btn btn-danger" id="logout-btn">Logout</button>
            </div>
          </div>
        </div>
      </div>
    `;
  }
}
