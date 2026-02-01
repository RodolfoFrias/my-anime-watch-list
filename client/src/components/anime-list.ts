import type { Anime } from '../api';

export class AnimeList extends HTMLElement {
  private _animes: Anime[] = [];
  private _loading = false;

  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
  }

  connectedCallback() {
    this.render();
  }

  set animes(value: Anime[]) {
    this._animes = value;
    this.render();
  }

  get animes() {
    return this._animes;
  }

  set loading(value: boolean) {
    this._loading = value;
    this.render();
  }

  get loading() {
    return this._loading;
  }

  private render() {
    this.shadowRoot!.innerHTML = `
      <style>
        :host {
          display: block;
        }

        .grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
          gap: 1rem;
        }

        .loading {
          display: flex;
          justify-content: center;
          padding: 2rem;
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

        .empty {
          text-align: center;
          padding: 2rem;
          color: var(--color-text-muted, #64748b);
        }

        @media (max-width: 480px) {
          .grid {
            grid-template-columns: repeat(2, 1fr);
          }
        }
      </style>

      ${this._loading ? `
        <div class="loading">
          <div class="spinner"></div>
        </div>
      ` : this._animes.length === 0 ? `
        <div class="empty">No anime found</div>
      ` : `
        <div class="grid">
          ${this._animes.map(anime => `
            <anime-card
              anime-id="${anime.mal_id}"
              title="${this.escapeHtml(anime.title)}"
              image="${anime.images?.jpg?.image_url || ''}"
              score="${anime.score || ''}"
              episodes="${anime.episodes || ''}"
            ></anime-card>
          `).join('')}
        </div>
      `}
    `;
  }

  private escapeHtml(text: string): string {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }
}
