// Simple reactive state management

type Listener<T> = (state: T) => void;

export class Store<T extends object> {
  private state: T;
  private listeners: Set<Listener<T>> = new Set();

  constructor(initialState: T) {
    this.state = initialState;
  }

  getState(): T {
    return this.state;
  }

  setState(partial: Partial<T>) {
    this.state = { ...this.state, ...partial };
    this.notify();
  }

  subscribe(listener: Listener<T>): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify() {
    this.listeners.forEach((listener) => listener(this.state));
  }
}

// App state
export interface AppState {
  user: { id: string; username: string } | null;
  isAuthenticated: boolean;
  notifications: Array<{
    id: string;
    title: string;
    is_read: boolean;
  }>;
  unreadCount: number;
}

const initialState: AppState = {
  user: null,
  isAuthenticated: !!localStorage.getItem('token'),
  notifications: [],
  unreadCount: 0,
};

export const store = new Store<AppState>(initialState);

// Helper to update user
export function setUser(user: AppState['user']) {
  store.setState({
    user,
    isAuthenticated: !!user,
  });
}

// Helper to clear user
export function clearUser() {
  store.setState({
    user: null,
    isAuthenticated: false,
    notifications: [],
    unreadCount: 0,
  });
}

// Helper to update notifications
export function setNotifications(notifications: AppState['notifications']) {
  store.setState({
    notifications,
    unreadCount: notifications.filter((n) => !n.is_read).length,
  });
}

// Toast notifications
export function showToast(message: string, duration = 3000) {
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.textContent = message;
  document.body.appendChild(toast);

  setTimeout(() => {
    toast.remove();
  }, duration);
}
