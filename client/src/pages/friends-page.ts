import { friends as friendsApi, type Friend, type FriendRequest } from '../api';
import { showToast } from '../store';

export class FriendsPage extends HTMLElement {
  private friendsList: Friend[] = [];
  private requests: FriendRequest[] = [];
  private searchResults: { id: string; username: string }[] = [];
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
      const [friends, requests] = await Promise.all([
        friendsApi.list(),
        friendsApi.listRequests(),
      ]);
      this.friendsList = friends;
      this.requests = requests;
    } catch (error) {
      console.error('Failed to load friends:', error);
    } finally {
      this.loading = false;
      this.render();
      this.setupEvents();
    }
  }

  private setupEvents() {
    // Search input
    const searchInput = this.shadowRoot?.querySelector('#user-search') as HTMLInputElement;
    let debounceTimer: number | null = null;

    searchInput?.addEventListener('input', () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      
      const query = searchInput.value;
      if (query.length >= 2) {
        debounceTimer = window.setTimeout(async () => {
          try {
            this.searchResults = await friendsApi.searchUsers(query);
            this.updateSearchResults();
          } catch (error) {
            console.error('Search failed:', error);
          }
        }, 300);
      } else {
        this.searchResults = [];
        this.updateSearchResults();
      }
    });

    // Add friend buttons
    this.shadowRoot?.querySelectorAll('[data-action="add"]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const username = (btn as HTMLElement).dataset.username!;
        try {
          await friendsApi.sendRequest(username);
          showToast('Friend request sent!');
          this.searchResults = [];
          (searchInput as HTMLInputElement).value = '';
          this.updateSearchResults();
        } catch (error) {
          showToast((error as Error).message);
        }
      });
    });

    // Accept request buttons
    this.shadowRoot?.querySelectorAll('[data-action="accept"]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const id = (btn as HTMLElement).dataset.id!;
        try {
          await friendsApi.acceptRequest(id);
          showToast('Friend request accepted!');
          await this.loadData();
        } catch (error) {
          showToast((error as Error).message);
        }
      });
    });

    // Reject request buttons
    this.shadowRoot?.querySelectorAll('[data-action="reject"]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const id = (btn as HTMLElement).dataset.id!;
        try {
          await friendsApi.rejectRequest(id);
          this.requests = this.requests.filter(r => r.id !== id);
          this.render();
          this.setupEvents();
        } catch (error) {
          showToast((error as Error).message);
        }
      });
    });

    // Friend list events
    const friendList = this.shadowRoot?.querySelector('friend-list');
    friendList?.addEventListener('friend-remove', async (e: Event) => {
      const { id } = (e as CustomEvent).detail;
      if (!confirm('Remove this friend?')) return;
      
      try {
        await friendsApi.remove(id);
        this.friendsList = this.friendsList.filter(f => f.friendship_id !== id);
        this.render();
        this.setupEvents();
        showToast('Friend removed');
      } catch (error) {
        showToast((error as Error).message);
      }
    });
  }

  private updateSearchResults() {
    const container = this.shadowRoot?.querySelector('.search-results');
    if (!container) return;

    if (this.searchResults.length === 0) {
      container.innerHTML = '';
      return;
    }

    container.innerHTML = this.searchResults.map(user => `
      <div class="search-result-item">
        <span>${user.username}</span>
        <button class="btn btn-sm" data-action="add" data-username="${user.username}">
          Add Friend
        </button>
      </div>
    `).join('');

    // Re-setup events for new buttons
    container.querySelectorAll('[data-action="add"]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const username = (btn as HTMLElement).dataset.username!;
        try {
          await friendsApi.sendRequest(username);
          showToast('Friend request sent!');
          this.searchResults = [];
          const input = this.shadowRoot?.querySelector('#user-search') as HTMLInputElement;
          if (input) input.value = '';
          this.updateSearchResults();
        } catch (error) {
          showToast((error as Error).message);
        }
      });
    });
  }

  private render() {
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

        h1 {
          font-size: 1.75rem;
          margin-bottom: 1.5rem;
          color: var(--color-text, #f1f5f9);
        }

        .section {
          margin-bottom: 2rem;
        }

        h2 {
          font-size: 1.25rem;
          margin-bottom: 1rem;
          color: var(--color-text, #f1f5f9);
        }

        .search-box {
          position: relative;
          margin-bottom: 1rem;
        }

        input {
          width: 100%;
          padding: 0.75rem 1rem;
          background: var(--color-bg-secondary, #1e293b);
          border: 1px solid var(--color-border, #334155);
          border-radius: 0.5rem;
          color: var(--color-text, #f1f5f9);
          font-size: 1rem;
        }

        input:focus {
          outline: none;
          border-color: var(--color-primary, #6366f1);
        }

        .search-results {
          position: absolute;
          top: 100%;
          left: 0;
          right: 0;
          background: var(--color-bg-secondary, #1e293b);
          border: 1px solid var(--color-border, #334155);
          border-radius: 0.5rem;
          margin-top: 0.25rem;
          z-index: 10;
          max-height: 200px;
          overflow-y: auto;
        }

        .search-result-item {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 0.75rem 1rem;
          border-bottom: 1px solid var(--color-border, #334155);
        }

        .search-result-item:last-child {
          border-bottom: none;
        }

        .request-item {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 1rem;
          background: var(--color-bg-secondary, #1e293b);
          border-radius: 0.75rem;
          margin-bottom: 0.75rem;
          border: 1px solid var(--color-border, #334155);
        }

        .request-info {
          display: flex;
          align-items: center;
          gap: 1rem;
        }

        .avatar {
          width: 40px;
          height: 40px;
          background: var(--color-accent, #f472b6);
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          color: white;
          font-weight: 600;
        }

        .request-actions {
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

        .btn-sm {
          padding: 0.375rem 0.75rem;
          font-size: 0.75rem;
        }

        .btn-primary {
          background: var(--color-primary, #6366f1);
          color: white;
        }

        .btn-primary:hover {
          background: var(--color-primary-hover, #818cf8);
        }

        .btn-ghost {
          background: transparent;
          color: var(--color-text-muted, #64748b);
          border: 1px solid var(--color-border, #334155);
        }

        .btn-ghost:hover {
          background: var(--color-bg-tertiary, #334155);
        }

        .loading {
          text-align: center;
          padding: 2rem;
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

        .empty {
          text-align: center;
          padding: 2rem;
          color: var(--color-text-muted, #64748b);
        }
      </style>

      <div class="container">
        <h1>Friends</h1>

        <div class="section">
          <h2>Add Friends</h2>
          <div class="search-box">
            <input 
              type="text" 
              id="user-search" 
              placeholder="Search for users..."
              autocomplete="off"
            >
            <div class="search-results"></div>
          </div>
        </div>

        ${this.requests.length > 0 ? `
          <div class="section">
            <h2>Friend Requests (${this.requests.length})</h2>
            ${this.requests.map(req => `
              <div class="request-item">
                <div class="request-info">
                  <div class="avatar">${req.from_username[0].toUpperCase()}</div>
                  <span>${req.from_username}</span>
                </div>
                <div class="request-actions">
                  <button class="btn btn-primary btn-sm" data-action="accept" data-id="${req.id}">
                    Accept
                  </button>
                  <button class="btn btn-ghost btn-sm" data-action="reject" data-id="${req.id}">
                    Reject
                  </button>
                </div>
              </div>
            `).join('')}
          </div>
        ` : ''}

        <div class="section">
          <h2>My Friends</h2>
          ${this.loading ? `
            <div class="loading">
              <div class="spinner"></div>
            </div>
          ` : `
            <friend-list></friend-list>
          `}
        </div>
      </div>
    `;

    // Set friend list data
    if (!this.loading) {
      const friendList = this.shadowRoot?.querySelector('friend-list') as any;
      if (friendList) {
        friendList.friends = this.friendsList;
      }
    }
  }
}
