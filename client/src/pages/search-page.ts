import { anime as animeApi, type Anime } from '../api';

export class SearchPage extends HTMLElement {
  private results: Anime[] = [];
  private loading = false;
  private query = '';
  private debounceTimer: number | null = null;

  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
  }

  connectedCallback() {
    this.render();
    this.setupEvents();
  }

  private setupEvents() {
    const input = this.shadowRoot?.querySelector('input');
    input?.addEventListener('input', (e) => {
      const value = (e.target as HTMLInputElement).value;
      this.query = value;

      // Debounce search
      if (this.debounceTimer) {
        clearTimeout(this.debounceTimer);
      }

      if (value.length >= 3) {
        this.debounceTimer = window.setTimeout(() => {
          this.search(value);
        }, 300);
      } else if (value.length === 0) {
        this.results = [];
        this.updateResults();
      }
    });

    const form = this.shadowRoot?.querySelector('form');
    form?.addEventListener('submit', (e) => {
      e.preventDefault();
      if (this.query.length >= 3) {
        this.search(this.query);
      }
    });
  }

  private async search(query: string) {
    this.loading = true;
    this.updateResults();

    try {
      const result = await animeApi.search(query);
      this.results = result.data || [];
    } catch (error) {
      console.error('Search failed:', error);
      this.results = [];
    } finally {
      this.loading = false;
      this.updateResults();
    }
  }

  private updateResults() {
    const list = this.shadowRoot?.querySelector('anime-list') as any;
    if (list) {
      list.loading = this.loading;
      list.animes = this.results;
    }
  }

  private render() {
    this.shadowRoot!.innerHTML = `
      <style>
        :host {
          display: block;
        }

        .container {
          max-width: 1200px;
          margin: 0 auto;
          padding: 1rem;
        }

        h1 {
          font-size: 1.75rem;
          margin-bottom: 1.5rem;
          color: var(--color-text, #f1f5f9);
        }

        .search-form {
          margin-bottom: 2rem;
        }

        .search-input-wrapper {
          position: relative;
        }

        .search-icon {
          position: absolute;
          left: 1rem;
          top: 50%;
          transform: translateY(-50%);
          color: var(--color-text-muted, #64748b);
        }

        input {
          width: 100%;
          padding: 1rem 1rem 1rem 3rem;
          background: var(--color-bg-secondary, #1e293b);
          border: 1px solid var(--color-border, #334155);
          border-radius: 0.75rem;
          color: var(--color-text, #f1f5f9);
          font-size: 1rem;
        }

        input:focus {
          outline: none;
          border-color: var(--color-primary, #6366f1);
        }

        input::placeholder {
          color: var(--color-text-muted, #64748b);
        }

        .hint {
          margin-top: 0.5rem;
          font-size: 0.875rem;
          color: var(--color-text-muted, #64748b);
        }
      </style>

      <div class="container">
        <h1>Search Anime</h1>

        <form class="search-form">
          <div class="search-input-wrapper">
            <svg class="search-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
            </svg>
            <input 
              type="text" 
              placeholder="Search for anime..." 
              autocomplete="off"
              autofocus
            >
          </div>
          <p class="hint">Type at least 3 characters to search</p>
        </form>

        <anime-list></anime-list>
      </div>
    `;
  }
}
