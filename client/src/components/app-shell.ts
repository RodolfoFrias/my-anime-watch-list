import { matchRoute, navigate } from '../router';
import { store, setUser, clearUser } from '../store';
import { auth, isAuthenticated } from '../api';

export class AppShell extends HTMLElement {
  private currentPage: HTMLElement | null = null;

  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
  }

  connectedCallback() {
    this.render();
    this.setupRouting();
    this.loadUser();

    // Subscribe to store changes
    store.subscribe(() => this.updateNav());
  }

  private async loadUser() {
    if (isAuthenticated()) {
      try {
        const user = await auth.me();
        setUser(user);
      } catch {
        clearUser();
      }
    }
  }

  private setupRouting() {
    // Handle initial route
    this.handleRoute();

    // Handle popstate (back/forward)
    window.addEventListener('popstate', () => this.handleRoute());

    // Handle link clicks
    this.shadowRoot?.addEventListener('click', (e) => {
      const target = e.target as HTMLElement;
      const link = target.closest('a');
      if (link && link.getAttribute('href')?.startsWith('/')) {
        e.preventDefault();
        navigate(link.getAttribute('href')!);
      }
    });
  }

  private handleRoute() {
    const match = matchRoute(window.location.pathname);
    const main = this.shadowRoot?.querySelector('main');

    if (!main) return;

    if (!match) {
      main.innerHTML = '<h1>404 - Page Not Found</h1>';
      return;
    }

    // Check auth requirement
    if (match.route.requiresAuth && !store.getState().isAuthenticated) {
      navigate('/');
      return;
    }

    // Remove current page
    if (this.currentPage) {
      this.currentPage.remove();
    }

    // Create new page
    const page = document.createElement(match.route.component);
    
    // Pass params as attributes
    Object.entries(match.params).forEach(([key, value]) => {
      page.setAttribute(key, value);
    });

    main.innerHTML = '';
    main.appendChild(page);
    this.currentPage = page;
  }

  private updateNav() {
    const nav = this.shadowRoot?.querySelector('nav');
    if (nav) {
      const state = store.getState();
      const authLinks = nav.querySelector('.auth-links');
      if (authLinks) {
        authLinks.innerHTML = state.isAuthenticated
          ? `
            <a href="/watchlist">My List</a>
            <a href="/friends">Friends</a>
            <notification-bell></notification-bell>
            <a href="/profile">${state.user?.username || 'Profile'}</a>
          `
          : `<a href="/" class="login-link">Login</a>`;
      }
    }
  }

  private render() {
    const state = store.getState();

    this.shadowRoot!.innerHTML = `
      <style>
        :host {
          display: block;
          min-height: 100vh;
        }

        header {
          background: var(--color-bg-secondary, #1e293b);
          border-bottom: 1px solid var(--color-border, #334155);
          position: sticky;
          top: 0;
          z-index: 100;
        }

        .header-content {
          max-width: 1200px;
          margin: 0 auto;
          padding: 0.75rem 1rem;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 1rem;
        }

        .logo {
          font-size: 1.25rem;
          font-weight: 700;
          color: var(--color-primary, #6366f1);
          text-decoration: none;
          display: flex;
          align-items: center;
          gap: 0.5rem;
        }

        .logo:hover {
          color: var(--color-primary-hover, #818cf8);
        }

        nav {
          display: flex;
          align-items: center;
          gap: 1rem;
        }

        nav a {
          color: var(--color-text-secondary, #94a3b8);
          text-decoration: none;
          padding: 0.5rem;
          border-radius: 0.5rem;
          transition: all 0.15s ease;
        }

        nav a:hover {
          color: var(--color-text, #f1f5f9);
          background: var(--color-bg-tertiary, #334155);
        }

        .auth-links {
          display: flex;
          align-items: center;
          gap: 1rem;
        }

        main {
          min-height: calc(100vh - 60px);
        }

        @media (max-width: 640px) {
          nav a span {
            display: none;
          }
        }
      </style>

      <header>
        <div class="header-content">
          <a href="/" class="logo">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"/>
            </svg>
            AniWatch
          </a>

          <nav>
            <a href="/">Home</a>
            <a href="/search">Search</a>
            <div class="auth-links">
              ${state.isAuthenticated
                ? `
                  <a href="/watchlist">My List</a>
                  <a href="/friends">Friends</a>
                  <notification-bell></notification-bell>
                  <a href="/profile">${state.user?.username || 'Profile'}</a>
                `
                : `<a href="/" class="login-link">Login</a>`
              }
            </div>
          </nav>
        </div>
      </header>

      <main></main>
    `;
  }
}
