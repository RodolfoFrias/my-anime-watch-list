import { navigate } from '../router';

export class AnimeCard extends HTMLElement {
  static get observedAttributes() {
    return ['anime-id', 'title', 'image', 'score', 'episodes'];
  }

  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
  }

  connectedCallback() {
    this.render();
    this.setupEvents();
  }

  attributeChangedCallback() {
    if (this.shadowRoot?.querySelector('.card')) {
      this.render();
    }
  }

  private setupEvents() {
    this.shadowRoot?.querySelector('.card')?.addEventListener('click', () => {
      const animeId = this.getAttribute('anime-id');
      if (animeId) {
        navigate(`/anime/${animeId}`);
      }
    });
  }

  private render() {
    const title = this.getAttribute('title') || 'Unknown';
    const image = this.getAttribute('image') || '';
    const score = this.getAttribute('score');
    const episodes = this.getAttribute('episodes');

    this.shadowRoot!.innerHTML = `
      <style>
        .card {
          background: var(--color-bg-secondary, #1e293b);
          border-radius: 0.75rem;
          overflow: hidden;
          cursor: pointer;
          transition: transform 0.2s ease, box-shadow 0.2s ease;
          border: 1px solid var(--color-border, #334155);
        }

        .card:hover {
          transform: translateY(-4px);
          box-shadow: 0 10px 20px rgba(0, 0, 0, 0.3);
        }

        .image-container {
          position: relative;
          aspect-ratio: 2/3;
          overflow: hidden;
        }

        img {
          width: 100%;
          height: 100%;
          object-fit: cover;
        }

        .score {
          position: absolute;
          top: 0.5rem;
          right: 0.5rem;
          background: rgba(0, 0, 0, 0.8);
          color: #fbbf24;
          padding: 0.25rem 0.5rem;
          border-radius: 0.25rem;
          font-size: 0.875rem;
          font-weight: 600;
          display: flex;
          align-items: center;
          gap: 0.25rem;
        }

        .info {
          padding: 0.75rem;
        }

        .title {
          font-weight: 600;
          font-size: 0.875rem;
          color: var(--color-text, #f1f5f9);
          display: -webkit-box;
          -webkit-line-clamp: 2;
          -webkit-box-orient: vertical;
          overflow: hidden;
          line-height: 1.4;
        }

        .meta {
          margin-top: 0.5rem;
          font-size: 0.75rem;
          color: var(--color-text-muted, #64748b);
        }
      </style>

      <div class="card">
        <div class="image-container">
          <img src="${image}" alt="${title}" loading="lazy">
          ${score ? `
            <div class="score">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>
              </svg>
              ${score}
            </div>
          ` : ''}
        </div>
        <div class="info">
          <div class="title">${title}</div>
          ${episodes ? `<div class="meta">${episodes} episodes</div>` : ''}
        </div>
      </div>
    `;
  }
}
