export class ReviewForm extends HTMLElement {
  static get observedAttributes() {
    return ['anime-id'];
  }

  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
  }

  connectedCallback() {
    this.render();
  }

  private render() {
    this.shadowRoot!.innerHTML = `
      <style>
        :host {
          display: block;
        }

        .form {
          background: var(--color-bg-secondary, #1e293b);
          border-radius: 0.75rem;
          padding: 1.5rem;
          border: 1px solid var(--color-border, #334155);
        }

        h3 {
          margin-bottom: 1rem;
          color: var(--color-text, #f1f5f9);
        }

        .rating-input {
          display: flex;
          gap: 0.5rem;
          margin-bottom: 1rem;
        }

        .star {
          background: none;
          border: none;
          cursor: pointer;
          padding: 0.25rem;
          color: var(--color-border, #334155);
          transition: color 0.15s ease;
        }

        .star:hover,
        .star.active {
          color: #fbbf24;
        }

        textarea {
          width: 100%;
          min-height: 100px;
          padding: 0.75rem;
          background: var(--color-bg, #0f172a);
          border: 1px solid var(--color-border, #334155);
          border-radius: 0.5rem;
          color: var(--color-text, #f1f5f9);
          font-family: inherit;
          font-size: 0.875rem;
          resize: vertical;
          margin-bottom: 1rem;
        }

        textarea:focus {
          outline: none;
          border-color: var(--color-primary, #6366f1);
        }

        .actions {
          display: flex;
          justify-content: space-between;
          align-items: center;
        }

        .checkbox-label {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          color: var(--color-text-secondary, #94a3b8);
          font-size: 0.875rem;
          cursor: pointer;
        }

        .btn {
          padding: 0.5rem 1rem;
          background: var(--color-primary, #6366f1);
          color: white;
          border: none;
          border-radius: 0.5rem;
          cursor: pointer;
          font-weight: 500;
          transition: background 0.15s ease;
        }

        .btn:hover {
          background: var(--color-primary-hover, #818cf8);
        }
      </style>

      <div class="form">
        <h3>Write a Review</h3>

        <div class="rating-input">
          ${Array.from({ length: 10 }, (_, i) => `
            <button class="star" data-rating="${i + 1}">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>
              </svg>
            </button>
          `).join('')}
        </div>

        <textarea placeholder="Share your thoughts about this anime..."></textarea>

        <div class="actions">
          <label class="checkbox-label">
            <input type="checkbox" name="public">
            Make review public
          </label>
          <button class="btn">Submit Review</button>
        </div>
      </div>
    `;

    // Setup star rating
    let selectedRating = 0;
    const stars = this.shadowRoot!.querySelectorAll('.star');
    
    stars.forEach((star, index) => {
      star.addEventListener('mouseenter', () => {
        stars.forEach((s, i) => {
          s.classList.toggle('active', i <= index);
        });
      });

      star.addEventListener('click', () => {
        selectedRating = index + 1;
        stars.forEach((s, i) => {
          s.classList.toggle('active', i < selectedRating);
        });
      });
    });

    const ratingContainer = this.shadowRoot!.querySelector('.rating-input');
    ratingContainer?.addEventListener('mouseleave', () => {
      stars.forEach((s, i) => {
        s.classList.toggle('active', i < selectedRating);
      });
    });

    // Submit handler
    this.shadowRoot!.querySelector('.btn')?.addEventListener('click', () => {
      const comment = (this.shadowRoot!.querySelector('textarea') as HTMLTextAreaElement).value;
      const isPublic = (this.shadowRoot!.querySelector('input[name="public"]') as HTMLInputElement).checked;

      this.dispatchEvent(new CustomEvent('review-submit', {
        detail: {
          rating: selectedRating || undefined,
          comment: comment || undefined,
          is_public: isPublic,
        },
        bubbles: true,
      }));
    });
  }
}
