import type { WatchlistItem as WatchlistItemType, WatchStatus } from '../api';
import { navigate } from '../router';

export class WatchlistItem extends HTMLElement {
  private _item: WatchlistItemType | null = null;

  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
  }

  connectedCallback() {
    this.render();
  }

  set item(value: WatchlistItemType) {
    this._item = value;
    this.render();
  }

  private getStatusLabel(status: WatchStatus): string {
    const labels: Record<WatchStatus, string> = {
      watching: 'Watching',
      completed: 'Completed',
      on_hold: 'On Hold',
      dropped: 'Dropped',
      plan_to_watch: 'Plan to Watch',
    };
    return labels[status] || status;
  }

  private getStatusColor(status: WatchStatus): string {
    const colors: Record<WatchStatus, string> = {
      watching: '#22c55e',
      completed: '#6366f1',
      on_hold: '#f59e0b',
      dropped: '#ef4444',
      plan_to_watch: '#64748b',
    };
    return colors[status] || '#64748b';
  }

  private render() {
    if (!this._item) return;

    const item = this._item;
    const statusColor = this.getStatusColor(item.status as WatchStatus);

    this.shadowRoot!.innerHTML = `
      <style>
        :host {
          display: block;
        }

        .item {
          display: flex;
          gap: 1rem;
          padding: 1rem;
          background: var(--color-bg-secondary, #1e293b);
          border-radius: 0.75rem;
          border: 1px solid var(--color-border, #334155);
          transition: transform 0.15s ease;
        }

        .item:hover {
          transform: translateX(4px);
        }

        .poster {
          width: 80px;
          height: 120px;
          border-radius: 0.5rem;
          overflow: hidden;
          flex-shrink: 0;
          cursor: pointer;
        }

        .poster img {
          width: 100%;
          height: 100%;
          object-fit: cover;
        }

        .content {
          flex: 1;
          min-width: 0;
        }

        .title {
          font-weight: 600;
          color: var(--color-text, #f1f5f9);
          cursor: pointer;
          margin-bottom: 0.5rem;
        }

        .title:hover {
          color: var(--color-primary, #6366f1);
        }

        .status {
          display: inline-block;
          padding: 0.25rem 0.75rem;
          border-radius: 9999px;
          font-size: 0.75rem;
          font-weight: 500;
          background: ${statusColor}20;
          color: ${statusColor};
          margin-bottom: 0.5rem;
        }

        .meta {
          font-size: 0.875rem;
          color: var(--color-text-muted, #64748b);
        }

        .actions {
          display: flex;
          gap: 0.5rem;
          margin-top: 0.75rem;
        }

        select {
          padding: 0.5rem;
          background: var(--color-bg, #0f172a);
          border: 1px solid var(--color-border, #334155);
          border-radius: 0.5rem;
          color: var(--color-text, #f1f5f9);
          font-size: 0.75rem;
          cursor: pointer;
        }

        select:focus {
          outline: none;
          border-color: var(--color-primary, #6366f1);
        }

        .btn {
          padding: 0.5rem;
          background: transparent;
          border: 1px solid var(--color-border, #334155);
          border-radius: 0.5rem;
          color: var(--color-text-muted, #64748b);
          cursor: pointer;
          transition: all 0.15s ease;
        }

        .btn:hover {
          background: var(--color-bg-tertiary, #334155);
          color: var(--color-text, #f1f5f9);
        }

        .btn-delete:hover {
          background: var(--color-error, #ef4444);
          border-color: var(--color-error, #ef4444);
          color: white;
        }
      </style>

      <div class="item">
        <div class="poster">
          <img src="${item.anime_image_url || ''}" alt="${item.anime_title}">
        </div>

        <div class="content">
          <div class="title">${item.anime_title}</div>
          <div class="status">${this.getStatusLabel(item.status as WatchStatus)}</div>
          <div class="meta">
            Episodes watched: ${item.episodes_watched}
          </div>

          <div class="actions">
            <select class="status-select">
              <option value="watching" ${item.status === 'watching' ? 'selected' : ''}>Watching</option>
              <option value="completed" ${item.status === 'completed' ? 'selected' : ''}>Completed</option>
              <option value="on_hold" ${item.status === 'on_hold' ? 'selected' : ''}>On Hold</option>
              <option value="dropped" ${item.status === 'dropped' ? 'selected' : ''}>Dropped</option>
              <option value="plan_to_watch" ${item.status === 'plan_to_watch' ? 'selected' : ''}>Plan to Watch</option>
            </select>

            <button class="btn btn-share" title="Share">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/>
                <line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/>
              </svg>
            </button>

            <button class="btn btn-delete" title="Remove">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <polyline points="3,6 5,6 21,6"/><path d="M19,6v14a2,2 0 0,1-2,2H7a2,2 0 0,1-2-2V6m3,0V4a2,2 0 0,1 2-2h4a2,2 0 0,1 2,2v2"/>
              </svg>
            </button>
          </div>
        </div>
      </div>
    `;

    // Setup events
    this.shadowRoot?.querySelector('.poster')?.addEventListener('click', () => {
      navigate(`/anime/${item.anime_id}`);
    });

    this.shadowRoot?.querySelector('.title')?.addEventListener('click', () => {
      navigate(`/anime/${item.anime_id}`);
    });

    this.shadowRoot?.querySelector('.status-select')?.addEventListener('change', (e) => {
      const status = (e.target as HTMLSelectElement).value as WatchStatus;
      this.dispatchEvent(new CustomEvent('status-change', {
        detail: { id: item.id, status },
        bubbles: true,
      }));
    });

    this.shadowRoot?.querySelector('.btn-share')?.addEventListener('click', () => {
      this.dispatchEvent(new CustomEvent('share', {
        detail: { id: item.id },
        bubbles: true,
      }));
    });

    this.shadowRoot?.querySelector('.btn-delete')?.addEventListener('click', () => {
      this.dispatchEvent(new CustomEvent('delete', {
        detail: { id: item.id },
        bubbles: true,
      }));
    });
  }
}
