import { anime as animeApi, type Anime } from '../api';
import { store } from '../store';

export class HomePage extends HTMLElement {
  private topAnime: Anime[] = [];
  private seasonalAnime: Anime[] = [];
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
      const [topResult, seasonalResult] = await Promise.all([
        animeApi.getTop(1),
        animeApi.getSeasonal(),
      ]);
      this.topAnime = topResult.data?.slice(0, 8) || [];
      this.seasonalAnime = seasonalResult.data?.slice(0, 8) || [];
    } catch (error) {
      console.error('Failed to load anime:', error);
    } finally {
      this.loading = false;
      this.render();
    }
  }

  private render() {
    const { isAuthenticated } = store.getState();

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

        .hero {
          text-align: center;
          padding: 3rem 1rem;
          background: linear-gradient(135deg, rgba(99, 102, 241, 0.1), rgba(244, 114, 182, 0.1));
          border-radius: 1rem;
          margin-bottom: 2rem;
        }

        .hero h1 {
          font-size: 2.5rem;
          margin-bottom: 1rem;
          color: var(--color-text, #f1f5f9);
        }

        .hero p {
          color: var(--color-text-secondary, #94a3b8);
          font-size: 1.125rem;
          margin-bottom: 1.5rem;
        }

        .section {
          margin-bottom: 2.5rem;
        }

        .section-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 1rem;
        }

        .section h2 {
          font-size: 1.5rem;
          color: var(--color-text, #f1f5f9);
        }

        .section a {
          color: var(--color-primary, #6366f1);
          font-size: 0.875rem;
        }

        .auth-section {
          max-width: 500px;
          margin: 0 auto 2rem;
        }
      </style>

      <div class="container">
        ${!isAuthenticated ? `
          <div class="hero">
            <h1>🎬 Anime Watchlist</h1>
            <p>Track your anime, share with friends, and discover new favorites</p>
          </div>

          <div class="auth-section">
            <auth-form></auth-form>
          </div>
        ` : `
          <div class="hero">
            <h1>Welcome Back! 👋</h1>
            <p>Ready to continue your anime journey?</p>
          </div>
        `}

        <div class="section">
          <div class="section-header">
            <h2>🔥 Top Anime</h2>
            <a href="/search">See all</a>
          </div>
          <anime-list id="top-list"></anime-list>
        </div>

        <div class="section">
          <div class="section-header">
            <h2>📺 This Season</h2>
            <a href="/search">See all</a>
          </div>
          <anime-list id="seasonal-list"></anime-list>
        </div>
      </div>
    `;

    // Set anime data
    const topList = this.shadowRoot?.querySelector('#top-list') as any;
    const seasonalList = this.shadowRoot?.querySelector('#seasonal-list') as any;

    if (topList) {
      topList.loading = this.loading;
      topList.animes = this.topAnime;
    }

    if (seasonalList) {
      seasonalList.loading = this.loading;
      seasonalList.animes = this.seasonalAnime;
    }
  }
}
