// Main entry point - registers all web components and initializes the app
import { AppShell } from './components/app-shell';
import { AnimeCard } from './components/anime-card';
import { AnimeList } from './components/anime-list';
import { AnimeDetail } from './components/anime-detail';
import { AuthForm } from './components/auth-form';
import { NotificationBell } from './components/notification-bell';
import { ReviewForm } from './components/review-form';
import { FriendList } from './components/friend-list';
import { WatchlistItem } from './components/watchlist-item';

import { HomePage } from './pages/home-page';
import { SearchPage } from './pages/search-page';
import { WatchlistPage } from './pages/watchlist-page';
import { FriendsPage } from './pages/friends-page';
import { AnimePage } from './pages/anime-page';
import { ProfilePage } from './pages/profile-page';

// Register components
customElements.define('app-shell', AppShell);
customElements.define('anime-card', AnimeCard);
customElements.define('anime-list', AnimeList);
customElements.define('anime-detail', AnimeDetail);
customElements.define('auth-form', AuthForm);
customElements.define('notification-bell', NotificationBell);
customElements.define('review-form', ReviewForm);
customElements.define('friend-list', FriendList);
customElements.define('watchlist-item', WatchlistItem);

// Register pages
customElements.define('home-page', HomePage);
customElements.define('search-page', SearchPage);
customElements.define('watchlist-page', WatchlistPage);
customElements.define('friends-page', FriendsPage);
customElements.define('anime-page', AnimePage);
customElements.define('profile-page', ProfilePage);

// Register service worker
if ('serviceWorker' in navigator) {
  window.addEventListener('load', async () => {
    try {
      const registration = await navigator.serviceWorker.register('/sw.js');
      console.log('ServiceWorker registered:', registration.scope);
    } catch (error) {
      console.error('ServiceWorker registration failed:', error);
    }
  });
}
