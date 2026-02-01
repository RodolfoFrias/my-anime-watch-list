import { anime as animeApi, reviews as reviewsApi, watchlist as watchlistApi, type Anime, type Review } from '../api';
import { store, showToast } from '../store';

export class AnimePage extends HTMLElement {
  static get observedAttributes() {
    return ['id'];
  }

  private animeData: Anime | null = null;
  private reviewsList: Review[] = [];
  private inWatchlist = false;
  private loading = true;

  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
  }

  connectedCallback() {
    this.render();
    this.loadData();
  }

  attributeChangedCallback() {
    if (this.isConnected) {
      this.loadData();
    }
  }

  private async loadData() {
    const id = this.getAttribute('id');
    if (!id) return;

    this.loading = true;
    this.render();

    try {
      const [animeResult, reviewsResult] = await Promise.all([
        animeApi.getById(parseInt(id)),
        reviewsApi.listForAnime(parseInt(id)).catch(() => []),
      ]);

      this.animeData = animeResult.data;
      this.reviewsList = reviewsResult;

      // Check if in watchlist
      if (store.getState().isAuthenticated) {
        try {
          const watchlistItems = await watchlistApi.list();
          this.inWatchlist = watchlistItems.some(item => item.anime_id === parseInt(id));
        } catch {
          // Ignore errors
        }
      }
    } catch (error) {
      console.error('Failed to load anime:', error);
      showToast('Failed to load anime details');
    } finally {
      this.loading = false;
      this.render();
      this.setupEvents();
    }
  }

  private setupEvents() {
    // Review form submit
    this.shadowRoot?.querySelector('review-form')?.addEventListener('review-submit', async (e: Event) => {
      const detail = (e as CustomEvent).detail;
      const id = this.getAttribute('id');
      
      if (!id) return;
      if (!store.getState().isAuthenticated) {
        showToast('Please login to submit a review');
        return;
      }

      try {
        const review = await reviewsApi.create(parseInt(id), detail);
        this.reviewsList = [review, ...this.reviewsList];
        showToast('Review submitted!');
        this.render();
        this.setupEvents();
      } catch (error) {
        showToast((error as Error).message);
      }
    });
  }

  private render() {
    const { isAuthenticated } = store.getState();

    this.shadowRoot!.innerHTML = `
      <style>
        :host {
          display: block;
        }

        .container {
          max-width: 1000px;
          margin: 0 auto;
          padding: 1rem;
        }

        .loading {
          display: flex;
          justify-content: center;
          padding: 4rem;
        }

        .spinner {
          width: 40px;
          height: 40px;
          border: 3px solid var(--color-border, #334155);
          border-top-color: var(--color-primary, #6366f1);
          border-radius: 50%;
          animation: spin 0.8s linear infinite;
        }

        @keyframes spin {
          to { transform: rotate(360deg); }
        }

        .reviews-section {
          margin-top: 2rem;
        }

        h2 {
          font-size: 1.5rem;
          margin-bottom: 1rem;
          color: var(--color-text, #f1f5f9);
        }

        .review-item {
          background: var(--color-bg-secondary, #1e293b);
          border-radius: 0.75rem;
          padding: 1rem;
          margin-bottom: 1rem;
          border: 1px solid var(--color-border, #334155);
        }

        .review-header {
          display: flex;
          justify-content: space-between;
          margin-bottom: 0.75rem;
        }

        .review-author {
          font-weight: 500;
          color: var(--color-text, #f1f5f9);
        }

        .review-rating {
          color: #fbbf24;
          display: flex;
          align-items: center;
          gap: 0.25rem;
        }

        .review-comment {
          color: var(--color-text-secondary, #94a3b8);
          line-height: 1.6;
        }

        .review-date {
          margin-top: 0.75rem;
          font-size: 0.75rem;
          color: var(--color-text-muted, #64748b);
        }

        .no-reviews {
          text-align: center;
          padding: 2rem;
          color: var(--color-text-muted, #64748b);
        }
      </style>

      <div class="container">
        ${this.loading ? `
          <div class="loading">
            <div class="spinner"></div>
          </div>
        ` : `
          <anime-detail></anime-detail>

          <div class="reviews-section">
            <h2>Reviews</h2>
            
            ${isAuthenticated ? `<review-form></review-form>` : ''}

            ${this.reviewsList.length === 0 ? `
              <div class="no-reviews">No reviews yet. Be the first to review!</div>
            ` : this.reviewsList.map(review => `
              <div class="review-item">
                <div class="review-header">
                  <span class="review-author">${review.username || review.author_name || 'Anonymous'}</span>
                  ${review.rating ? `
                    <span class="review-rating">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>
                      </svg>
                      ${review.rating}/10
                    </span>
                  ` : ''}
                </div>
                ${review.comment ? `<div class="review-comment">${review.comment}</div>` : ''}
                <div class="review-date">${new Date(review.created_at).toLocaleDateString()}</div>
              </div>
            `).join('')}
          </div>
        `}
      </div>
    `;

    // Set anime detail data
    if (!this.loading && this.animeData) {
      const animeDetail = this.shadowRoot?.querySelector('anime-detail') as any;
      if (animeDetail) {
        animeDetail.anime = this.animeData;
        animeDetail.inWatchlist = this.inWatchlist;
      }
    }
  }
}
