import type { Friend } from '../api';

export class FriendList extends HTMLElement {
  private _friends: Friend[] = [];

  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
  }

  connectedCallback() {
    this.render();
  }

  set friends(value: Friend[]) {
    this._friends = value;
    this.render();
  }

  private render() {
    this.shadowRoot!.innerHTML = `
      <style>
        :host {
          display: block;
        }

        .friend-item {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 1rem;
          background: var(--color-bg-secondary, #1e293b);
          border-radius: 0.75rem;
          margin-bottom: 0.75rem;
          border: 1px solid var(--color-border, #334155);
        }

        .friend-info {
          display: flex;
          align-items: center;
          gap: 1rem;
        }

        .avatar {
          width: 48px;
          height: 48px;
          background: var(--color-primary, #6366f1);
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          color: white;
          font-weight: 600;
          font-size: 1.25rem;
        }

        .username {
          font-weight: 500;
          color: var(--color-text, #f1f5f9);
        }

        .since {
          font-size: 0.75rem;
          color: var(--color-text-muted, #64748b);
          margin-top: 0.25rem;
        }

        .actions {
          display: flex;
          gap: 0.5rem;
        }

        .btn {
          padding: 0.5rem 1rem;
          border-radius: 0.5rem;
          font-size: 0.875rem;
          cursor: pointer;
          transition: all 0.15s ease;
          border: none;
        }

        .btn-remove {
          background: transparent;
          color: var(--color-text-muted, #64748b);
          border: 1px solid var(--color-border, #334155);
        }

        .btn-remove:hover {
          background: var(--color-error, #ef4444);
          color: white;
          border-color: var(--color-error, #ef4444);
        }

        .empty {
          text-align: center;
          padding: 2rem;
          color: var(--color-text-muted, #64748b);
        }
      </style>

      ${this._friends.length === 0 ? `
        <div class="empty">
          <p>No friends yet</p>
          <p>Search for users to add them as friends</p>
        </div>
      ` : this._friends.map(friend => `
        <div class="friend-item" data-id="${friend.friendship_id}">
          <div class="friend-info">
            <div class="avatar">${friend.username[0].toUpperCase()}</div>
            <div>
              <div class="username">${friend.username}</div>
              <div class="since">Friends since ${new Date(friend.since).toLocaleDateString()}</div>
            </div>
          </div>
          <div class="actions">
            <button class="btn btn-remove" data-action="remove" data-id="${friend.friendship_id}">
              Remove
            </button>
          </div>
        </div>
      `).join('')}
    `;

    // Setup event listeners
    this.shadowRoot?.querySelectorAll('[data-action="remove"]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const id = (e.target as HTMLElement).dataset.id;
        this.dispatchEvent(new CustomEvent('friend-remove', {
          detail: { id },
          bubbles: true,
        }));
      });
    });
  }
}
