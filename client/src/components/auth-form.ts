import { auth } from '../api';
import { setUser, showToast } from '../store';

export class AuthForm extends HTMLElement {
  private mode: 'login' | 'register' = 'login';

  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
  }

  connectedCallback() {
    this.render();
    this.setupEvents();
  }

  private setupEvents() {
    const form = this.shadowRoot?.querySelector('form');
    const toggleBtn = this.shadowRoot?.querySelector('.toggle-mode');

    form?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const formData = new FormData(form);
      const username = formData.get('username') as string;
      const password = formData.get('password') as string;

      const submitBtn = form.querySelector('button[type="submit"]') as HTMLButtonElement;
      submitBtn.disabled = true;
      submitBtn.textContent = 'Loading...';

      try {
        const result = this.mode === 'login'
          ? await auth.login(username, password)
          : await auth.register(username, password);

        setUser(result.user);
        showToast(this.mode === 'login' ? 'Welcome back!' : 'Account created!');
        
        // Dispatch success event
        this.dispatchEvent(new CustomEvent('auth-success', { 
          detail: result.user,
          bubbles: true 
        }));
      } catch (error) {
        showToast((error as Error).message);
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = this.mode === 'login' ? 'Login' : 'Create Account';
      }
    });

    toggleBtn?.addEventListener('click', () => {
      this.mode = this.mode === 'login' ? 'register' : 'login';
      this.render();
      this.setupEvents();
    });
  }

  private render() {
    this.shadowRoot!.innerHTML = `
      <style>
        :host {
          display: block;
        }

        .auth-container {
          max-width: 400px;
          margin: 0 auto;
          padding: 2rem;
        }

        .card {
          background: var(--color-bg-secondary, #1e293b);
          border-radius: 1rem;
          padding: 2rem;
          border: 1px solid var(--color-border, #334155);
        }

        h2 {
          margin-bottom: 1.5rem;
          text-align: center;
          color: var(--color-text, #f1f5f9);
        }

        .form-group {
          margin-bottom: 1rem;
        }

        label {
          display: block;
          margin-bottom: 0.5rem;
          color: var(--color-text-secondary, #94a3b8);
          font-size: 0.875rem;
        }

        input {
          width: 100%;
          padding: 0.75rem 1rem;
          background: var(--color-bg, #0f172a);
          border: 1px solid var(--color-border, #334155);
          border-radius: 0.5rem;
          color: var(--color-text, #f1f5f9);
          font-size: 1rem;
        }

        input:focus {
          outline: none;
          border-color: var(--color-primary, #6366f1);
        }

        button[type="submit"] {
          width: 100%;
          padding: 0.75rem;
          background: var(--color-primary, #6366f1);
          color: white;
          border: none;
          border-radius: 0.5rem;
          font-size: 1rem;
          font-weight: 500;
          cursor: pointer;
          transition: background 0.15s ease;
          margin-top: 0.5rem;
        }

        button[type="submit"]:hover {
          background: var(--color-primary-hover, #818cf8);
        }

        button[type="submit"]:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }

        .toggle {
          margin-top: 1.5rem;
          text-align: center;
          color: var(--color-text-secondary, #94a3b8);
          font-size: 0.875rem;
        }

        .toggle-mode {
          color: var(--color-primary, #6366f1);
          background: none;
          border: none;
          cursor: pointer;
          font-size: 0.875rem;
        }

        .toggle-mode:hover {
          text-decoration: underline;
        }
      </style>

      <div class="auth-container">
        <div class="card">
          <h2>${this.mode === 'login' ? 'Welcome Back' : 'Create Account'}</h2>

          <form>
            <div class="form-group">
              <label for="username">Username</label>
              <input 
                type="text" 
                id="username" 
                name="username" 
                required 
                minlength="3"
                autocomplete="username"
              >
            </div>

            <div class="form-group">
              <label for="password">Password</label>
              <input 
                type="password" 
                id="password" 
                name="password" 
                required 
                minlength="6"
                autocomplete="${this.mode === 'login' ? 'current-password' : 'new-password'}"
              >
            </div>

            <button type="submit">
              ${this.mode === 'login' ? 'Login' : 'Create Account'}
            </button>
          </form>

          <div class="toggle">
            ${this.mode === 'login' 
              ? "Don't have an account?" 
              : 'Already have an account?'}
            <button class="toggle-mode">
              ${this.mode === 'login' ? 'Sign up' : 'Login'}
            </button>
          </div>
        </div>
      </div>
    `;
  }
}
