// Simple client-side router

export interface Route {
  path: string;
  component: string;
  requiresAuth?: boolean;
}

export const routes: Route[] = [
  { path: '/', component: 'home-page' },
  { path: '/search', component: 'search-page' },
  { path: '/watchlist', component: 'watchlist-page', requiresAuth: true },
  { path: '/friends', component: 'friends-page', requiresAuth: true },
  { path: '/profile', component: 'profile-page', requiresAuth: true },
  { path: '/anime/:id', component: 'anime-page' },
];

export interface RouteMatch {
  route: Route;
  params: Record<string, string>;
}

export function matchRoute(pathname: string): RouteMatch | null {
  for (const route of routes) {
    const paramNames: string[] = [];
    const regexPath = route.path.replace(/:([^/]+)/g, (_, name) => {
      paramNames.push(name);
      return '([^/]+)';
    });

    const regex = new RegExp(`^${regexPath}$`);
    const match = pathname.match(regex);

    if (match) {
      const params: Record<string, string> = {};
      paramNames.forEach((name, index) => {
        params[name] = match[index + 1];
      });
      return { route, params };
    }
  }

  return null;
}

export function navigate(path: string) {
  window.history.pushState({}, '', path);
  window.dispatchEvent(new PopStateEvent('popstate'));
}

// Global navigation function
(window as unknown as { navigate: typeof navigate }).navigate = navigate;
