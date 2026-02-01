import type { Anime } from '../api';
import { watchlist, isAuthenticated } from '../api';
import { showToast } from '../store';

export class AnimeDetail extends HTMLElement {
  private _anime: Anime | null = null;
  private _inWatchlist = false;

  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
  }

  connectedCallback() {
    this.render();
  }

  set anime(value: Anime | null) {
    this._anime = value;
    this.render();
    this.setupEvents();
  }

  set inWatchlist(value: boolean) {
    this._inWatchlist = value;
    this.render();
    this.setupEvents();
  }

  private setupEvents() {
    this.shadowRoot?.querySelector('.add-btn')?.addEventListener('click', async () => {
      if (!this._anime || !isAuthenticated()) {
        showToast('Please login to add to watchlist');
        return;
      }

      try {
        await watchlist.add({
          anime_id: this._anime.mal_id,
          anime_title: this._anime.title,
          anime_image_url: this._anime.images?.jpg?.image_url,
        });
        this._inWatchlist = true;
        this.render();
        this.setupEvents();
        showToast('Added to watchlist!');
      } catch (error) {
        showToast((error as Error).message);
      }
    });
  }

  private render() {
    if (!this._anime) {
      this.shadowRoot!.innerHTML = `<div class="loading"><div class="spinner"></div></div>`;
      return;
    }

    const anime = this._anime;

    this.shadowRoot!.innerHTML = `
      <style>
        :host {
          display: block;
        }

        .detail {
          display: grid;
          grid-template-columns: 300px 1fr;
          gap: 2rem;
          padding: 1rem;
        }

        @media (max-width: 768px) {
          .detail {
            grid-template-columns: 1fr;
          }
        }

        .poster {
          border-radius: 0.75rem;
          overflow: hidden;
          box-shadow: 0 10px 30px rgba(0, 0, 0, 0.3);
        }

        .poster img {
          width: 100%;
          height: auto;
        }

        .info h1 {
          font-size: 1.75rem;
          margin-bottom: 0.5rem;
          color: var(--color-text, #f1f5f9);
        }

        .title-english {
          color: var(--color-text-secondary, #94a3b8);
          margin-bottom: 1rem;
        }

        .meta {
          display: flex;
          flex-wrap: wrap;
          gap: 1rem;
          margin-bottom: 1.5rem;
        }

        .meta-item {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          color: var(--color-text-secondary, #94a3b8);
          font-size: 0.875rem;
        }

        .score {
          color: #fbbf24;
          font-weight: 600;
        }

        .genres {
          display: flex;
          flex-wrap: wrap;
          gap: 0.5rem;
          margin-bottom: 1.5rem;
        }

        .genre {
          background: var(--color-bg-tertiary, #334155);
          padding: 0.25rem 0.75rem;
          border-radius: 9999px;
          font-size: 0.75rem;
          color: var(--color-text-secondary, #94a3b8);
        }

        .synopsis {
          color: var(--color-text-secondary, #94a3b8);
          line-height: 1.7;
          margin-bottom: 1.5rem;
        }

        .actions {
          display: flex;
          gap: 1rem;
        }

        .btn {
          display: inline-flex;
          align-items: center;
          gap: 0.5rem;
          padding: 0.75rem 1.5rem;
          border-radius: 0.5rem;
          font-weight: 500;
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

        .btn-primary:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }

        .btn-secondary {
          background: var(--color-bg-secondary, #1e293b);
          color: var(--color-text, #f1f5f9);
          border: 1px solid var(--color-border, #334155);
        }

        .btn-secondary:hover {
          background: var(--color-bg-tertiary, #334155);
        }

        .loading {
          display: flex;
          justify-content: center;
          padding: 4rem;
        }

        .spinner {
          width: 32px;
          height: 32px;
          border: 3px solid var(--color-border, #334155);
          border-top-color: var(--color-primary, #6366f1);
          border-radius: 50%;
          animation: spin 0.8s linear infinite;
        }

        @keyframes spin {
          to { transform: rotate(360deg); }
        }

        .in-list {
          background: var(--color-success, #22c55e);
        }
      </style>

      <div class="detail">
        <div class="poster">
          <img src="${anime.images?.jpg?.large_image_url || anime.images?.jpg?.image_url}" alt="${anime.title}">
        </div>

        <div class="info">
          <h1>${anime.title}</h1>
          ${anime.title_english && anime.title_english !== anime.title 
            ? `<div class="title-english">${anime.title_english}</div>` 
            : ''}

          <div class="meta">
            ${anime.score ? `
              <div class="meta-item score">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>
                </svg>
                ${anime.score}
              </div>
            ` : ''}
            ${anime.episodes ? `
              <div class="meta-item">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <rect x="2" y="2" width="20" height="20" rx="2.18" ry="2.18"/>
                  <line x1="7" y1="2" x2="7" y2="22"/>
                  <line x1="17" y1="2" x2="17" y2="22"/>
                  <line x1="2" y1="12" x2="22" y2="12"/>
                  <line x1="2" y1="7" x2="7" y2="7"/>
                  <line x1="2" y1="17" x2="7" y2="17"/>
                  <line x1="17" y1="17" x2="22" y2="17"/>
                  <line x1="17" y1="7" x2="22" y2="7"/>
                </svg>
                ${anime.episodes} episodes
              </div>
            ` : ''}
            ${anime.status ? `
              <div class="meta-item">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <circle cx="12" cy="12" r="10"/>
                  <polyline points="12,6 12,12 16,14"/>
                </svg>
                ${anime.status}
              </div>
            ` : ''}
          </div>

          ${anime.genres?.length ? `
            <div class="genres">
              ${anime.genres.map(g => `<span class="genre">${g.name}</span>`).join('')}
            </div>
          ` : ''}

          ${anime.synopsis ? `
            <div class="synopsis">${anime.synopsis}</div>
          ` : ''}

          <div class="actions">
            <button class="btn ${this._inWatchlist ? 'in-list' : 'btn-primary'} add-btn" ${this._inWatchlist ? 'disabled' : ''}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                ${this._inWatchlist 
                  ? '<polyline points="20,6 9,17 4,12"/>'
                  : '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>'
                }
              </svg>
              ${this._inWatchlist ? 'In Watchlist' : 'Add to Watchlist'}
            </button>
          </div>
        </div>
      </div>
    `;
  }
}
