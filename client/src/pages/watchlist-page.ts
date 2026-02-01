import { watchlist as watchlistApi, type WatchlistItem as WatchlistItemType, type WatchStatus } from '../api';
import { showToast } from '../store';

export class WatchlistPage extends HTMLElement {
  private items: WatchlistItemType[] = [];
  private loading = true;
  private filter: WatchStatus | 'all' = 'all';

  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
  }

  connectedCallback() {
    this.render();
    this.loadWatchlist();
    this.setupEvents();
  }

  private async loadWatchlist() {
    try {
      this.items = await watchlistApi.list();
    } catch (error) {
      console.error('Failed to load watchlist:', error);
      showToast('Failed to load watchlist');
    } finally {
      this.loading = false;
      this.render();
      this.setupEvents();
    }
  }

  private setupEvents() {
    // Filter buttons
    this.shadowRoot?.querySelectorAll('.filter-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        this.filter = (btn as HTMLElement).dataset.filter as WatchStatus | 'all';
        this.render();
        this.setupEvents();
      });
    });

    // Item events
    this.shadowRoot?.querySelectorAll('watchlist-item').forEach(item => {
      item.addEventListener('status-change', async (e: Event) => {
        const { id, status } = (e as CustomEvent).detail;
        try {
          await watchlistApi.update(id, { status });
          const idx = this.items.findIndex(i => i.id === id);
          if (idx !== -1) {
            this.items[idx].status = status;
          }
          showToast('Status updated');
          this.render();
          this.setupEvents();
        } catch (error) {
          showToast((error as Error).message);
        }
      });

      item.addEventListener('delete', async (e: Event) => {
        const { id } = (e as CustomEvent).detail;
        if (!confirm('Remove from watchlist?')) return;
        
        try {
          await watchlistApi.remove(id);
          this.items = this.items.filter(i => i.id !== id);
          showToast('Removed from watchlist');
          this.render();
          this.setupEvents();
        } catch (error) {
          showToast((error as Error).message);
        }
      });

      item.addEventListener('share', async (e: Event) => {
        const { id } = (e as CustomEvent).detail;
        try {
          const result = await watchlistApi.createShareLink(id);
          const url = `${window.location.origin}/share/${result.token}`;
          await navigator.clipboard.writeText(url);
          showToast('Share link copied to clipboard!');
        } catch (error) {
          showToast((error as Error).message);
        }
      });
    });
  }

  private getFilteredItems(): WatchlistItemType[] {
    if (this.filter === 'all') return this.items;
    return this.items.filter(item => item.status === this.filter);
  }

  private render() {
    const filteredItems = this.getFilteredItems();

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

        header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 1.5rem;
        }

        h1 {
          font-size: 1.75rem;
          color: var(--color-text, #f1f5f9);
        }

        .stats {
          color: var(--color-text-secondary, #94a3b8);
          font-size: 0.875rem;
        }

        .filters {
          display: flex;
          flex-wrap: wrap;
          gap: 0.5rem;
          margin-bottom: 1.5rem;
        }

        .filter-btn {
          padding: 0.5rem 1rem;
          background: var(--color-bg-secondary, #1e293b);
          border: 1px solid var(--color-border, #334155);
          border-radius: 9999px;
          color: var(--color-text-secondary, #94a3b8);
          font-size: 0.875rem;
          cursor: pointer;
          transition: all 0.15s ease;
        }

        .filter-btn:hover {
          background: var(--color-bg-tertiary, #334155);
          color: var(--color-text, #f1f5f9);
        }

        .filter-btn.active {
          background: var(--color-primary, #6366f1);
          border-color: var(--color-primary, #6366f1);
          color: white;
        }

        .list {
          display: flex;
          flex-direction: column;
          gap: 1rem;
        }

        .loading, .empty {
          text-align: center;
          padding: 3rem;
          color: var(--color-text-muted, #64748b);
        }

        .spinner {
          width: 32px;
          height: 32px;
          border: 3px solid var(--color-border, #334155);
          border-top-color: var(--color-primary, #6366f1);
          border-radius: 50%;
          animation: spin 0.8s linear infinite;
          margin: 0 auto;
        }

        @keyframes spin {
          to { transform: rotate(360deg); }
        }
      </style>

      <div class="container">
        <header>
          <h1>My Watchlist</h1>
          <span class="stats">${this.items.length} anime</span>
        </header>

        <div class="filters">
          <button class="filter-btn ${this.filter === 'all' ? 'active' : ''}" data-filter="all">
            All
          </button>
          <button class="filter-btn ${this.filter === 'watching' ? 'active' : ''}" data-filter="watching">
            Watching
          </button>
          <button class="filter-btn ${this.filter === 'completed' ? 'active' : ''}" data-filter="completed">
            Completed
          </button>
          <button class="filter-btn ${this.filter === 'plan_to_watch' ? 'active' : ''}" data-filter="plan_to_watch">
            Plan to Watch
          </button>
          <button class="filter-btn ${this.filter === 'on_hold' ? 'active' : ''}" data-filter="on_hold">
            On Hold
          </button>
          <button class="filter-btn ${this.filter === 'dropped' ? 'active' : ''}" data-filter="dropped">
            Dropped
          </button>
        </div>

        ${this.loading ? `
          <div class="loading">
            <div class="spinner"></div>
          </div>
        ` : filteredItems.length === 0 ? `
          <div class="empty">
            <p>No anime in this list</p>
            <p>Search for anime to add to your watchlist!</p>
          </div>
        ` : `
          <div class="list">
            ${filteredItems.map(item => `
              <watchlist-item data-id="${item.id}"></watchlist-item>
            `).join('')}
          </div>
        `}
      </div>
    `;

    // Set item data
    filteredItems.forEach(item => {
      const el = this.shadowRoot?.querySelector(`watchlist-item[data-id="${item.id}"]`) as any;
      if (el) {
        el.item = item;
      }
    });
  }
}
