// API client for communicating with the backend

const API_BASE = '/api';

// Types
export interface User {
  id: string;
  username: string;
  created_at: string;
}

export interface AuthResponse {
  user: User;
  token: string;
}

export interface Anime {
  mal_id: number;
  title: string;
  title_english?: string;
  images: {
    jpg: { image_url: string; large_image_url: string };
  };
  synopsis?: string;
  score?: number;
  episodes?: number;
  status?: string;
  genres?: { name: string }[];
}

export interface WatchlistItem {
  id: string;
  user_id: string;
  anime_id: number;
  anime_title: string;
  anime_image_url?: string;
  status: WatchStatus;
  episodes_watched: number;
  added_at: string;
  updated_at: string;
}

export type WatchStatus = 'watching' | 'completed' | 'on_hold' | 'dropped' | 'plan_to_watch';

export interface Review {
  id: string;
  user_id?: string;
  username?: string;
  anime_id: number;
  rating?: number;
  comment?: string;
  author_name?: string;
  created_at: string;
}

export interface Friend {
  friendship_id: string;
  user_id: string;
  username: string;
  status: string;
  since: string;
}

export interface FriendRequest {
  id: string;
  from_user_id: string;
  from_username: string;
  created_at: string;
}

export interface Recommendation {
  id: string;
  from_user_id: string;
  from_username: string;
  anime_id: number;
  anime_title: string;
  anime_image_url?: string;
  message?: string;
  is_read: boolean;
  created_at: string;
}

export interface Notification {
  id: string;
  notification_type: string;
  title: string;
  body?: string;
  data?: Record<string, unknown>;
  is_read: boolean;
  created_at: string;
}

// Token management
let authToken: string | null = localStorage.getItem('token');

export function setToken(token: string | null) {
  authToken = token;
  if (token) {
    localStorage.setItem('token', token);
  } else {
    localStorage.removeItem('token');
  }
}

export function getToken(): string | null {
  return authToken;
}

export function isAuthenticated(): boolean {
  return !!authToken;
}

// HTTP helpers
async function request<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    ...options.headers,
  };

  if (authToken) {
    (headers as Record<string, string>)['Authorization'] = `Bearer ${authToken}`;
  }
  console.log('Making request to:', `${API_BASE}${endpoint}`, options);
  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers,
  });
  console.log('Response status:', response.status, 'for', `${endpoint}`);
  if (!response.ok) {
    const error = await response.json().catch(error =>  {
      console.error('Failed to parse error response:', error);
      return error.message;
    });
    throw new Error(error.error || `HTTP ${response.status}`);
  }

  return response.json();
}

// Auth API
export const auth = {
  async register(username: string, password: string): Promise<AuthResponse> {
    const data = await request<AuthResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
    setToken(data.token);
    return data;
  },

  async login(username: string, password: string): Promise<AuthResponse> {
    const data = await request<AuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
    setToken(data.token);
    return data;
  },

  async logout(): Promise<void> {
    await request('/auth/logout', { method: 'POST' });
    setToken(null);
  },

  async me(): Promise<User> {
    return request<User>('/auth/me');
  },
};

// Anime API (Jikan proxy)
export const anime = {
  async search(query: string, page = 1): Promise<{ data: Anime[] }> {
    return request(`/anime/search?q=${encodeURIComponent(query)}&page=${page}`);
  },

  async getTop(page = 1): Promise<{ data: Anime[] }> {
    return request(`/anime/top?page=${page}`);
  },

  async getSeasonal(): Promise<{ data: Anime[] }> {
    return request('/anime/seasonal');
  },

  async getById(id: number): Promise<{ data: Anime }> {
    return request(`/anime/${id}`);
  },
};

// Watchlist API
export const watchlist = {
  async list(): Promise<WatchlistItem[]> {
    return request('/watchlist');
  },

  async add(item: {
    anime_id: number;
    anime_title: string;
    anime_image_url?: string;
    status?: WatchStatus;
  }): Promise<WatchlistItem> {
    return request('/watchlist', {
      method: 'POST',
      body: JSON.stringify(item),
    });
  },

  async update(
    id: string,
    updates: { status?: WatchStatus; episodes_watched?: number }
  ): Promise<WatchlistItem> {
    return request(`/watchlist/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    });
  },

  async remove(id: string): Promise<void> {
    await request(`/watchlist/${id}`, { method: 'DELETE' });
  },

  async createShareLink(id: string): Promise<{ token: string; url: string }> {
    return request(`/watchlist/${id}/share`, { method: 'POST' });
  },
};

// Reviews API
export const reviews = {
  async listForAnime(animeId: number): Promise<Review[]> {
    return request(`/anime/${animeId}/reviews`);
  },

  async create(
    animeId: number,
    data: { rating?: number; comment?: string; is_public?: boolean }
  ): Promise<Review> {
    return request(`/anime/${animeId}/reviews`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async getShared(token: string): Promise<{
    anime_id: number;
    anime_title: string;
    anime_image_url?: string;
    owner_username: string;
    owner_review?: Review;
    friend_reviews: Review[];
  }> {
    return request(`/reviews/shared/${token}`);
  },

  async createAnonymous(
    token: string,
    data: { author_name: string; rating?: number; comment?: string }
  ): Promise<Review> {
    return request(`/reviews/shared/${token}`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
};

// Friends API
export const friends = {
  async list(): Promise<Friend[]> {
    return request('/friends');
  },

  async searchUsers(query: string): Promise<{ id: string; username: string }[]> {
    return request(`/friends/search?q=${encodeURIComponent(query)}`);
  },

  async listRequests(): Promise<FriendRequest[]> {
    return request('/friends/requests');
  },

  async sendRequest(username: string): Promise<void> {
    await request('/friends/request', {
      method: 'POST',
      body: JSON.stringify({ username }),
    });
  },

  async acceptRequest(id: string): Promise<void> {
    await request(`/friends/accept/${id}`, { method: 'POST' });
  },

  async rejectRequest(id: string): Promise<void> {
    await request(`/friends/reject/${id}`, { method: 'POST' });
  },

  async remove(id: string): Promise<void> {
    await request(`/friends/${id}`, { method: 'DELETE' });
  },
};

// Recommendations API
export const recommendations = {
  async list(): Promise<Recommendation[]> {
    return request('/recommendations');
  },

  async send(data: {
    to_user_id: string;
    anime_id: number;
    anime_title: string;
    anime_image_url?: string;
    message?: string;
  }): Promise<void> {
    await request('/recommendations', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async markRead(id: string): Promise<void> {
    await request(`/recommendations/${id}/read`, { method: 'PATCH' });
  },
};

// Notifications API
export const notifications = {
  async list(): Promise<Notification[]> {
    return request('/notifications');
  },

  async subscribe(subscription: PushSubscription): Promise<void> {
    const json = subscription.toJSON();
    await request('/notifications/subscribe', {
      method: 'POST',
      body: JSON.stringify({
        endpoint: json.endpoint,
        keys: {
          p256dh: json.keys?.p256dh,
          auth: json.keys?.auth,
        },
      }),
    });
  },

  async markRead(id: string): Promise<void> {
    await request(`/notifications/${id}/read`, { method: 'PATCH' });
  },

  async markAllRead(): Promise<void> {
    await request('/notifications/read-all', { method: 'POST' });
  },
};
