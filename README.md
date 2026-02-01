# Anime Watchlist PWA

A Progressive Web App for tracking anime, sharing recommendations with friends, and leaving reviews.

## Features

- 🔍 Browse and search anime catalog (powered by Jikan API)
- 📝 Add anime to your personal watchlist
- ⭐ Rate and review anime
- 👥 Friend system with requests
- 💌 Recommend anime to friends with personal notes
- 🔔 Push notifications for recommendations
- 📱 Installable PWA with offline support

## Tech Stack

- **Backend**: Rust with Axum
- **Database**: PostgreSQL with SQLx
- **Frontend**: Vanilla Web Components + TypeScript
- **Build Tool**: Vite
  - **External API**: Jikan (MyAnimeList)

## Project Structure

```
anime-watchlist/
├── server/                 # Rust backend
│   ├── src/
│   │   ├── main.rs         # Entry point
│   │   ├── config.rs       # Configuration
│   │   ├── db.rs           # Database connection
│   │   ├── error.rs        # Error handling
│   │   ├── handlers/       # Route handlers
│   │   │   ├── mod.rs
│   │   │   ├── auth.rs
│   │   │   ├── anime.rs
│   │   │   ├── watchlist.rs
│   │   │   ├── friends.rs
│   │   │   ├── reviews.rs
│   │   │   └── notifications.rs
│   │   ├── models/         # Data models
│   │   │   ├── mod.rs
│   │   │   ├── user.rs
│   │   │   ├── watchlist.rs
│   │   │   ├── friend.rs
│   │   │   ├── review.rs
│   │   │   └── notification.rs
│   │   ├── middleware/     # Auth middleware
│   │   │   ├── mod.rs
│   │   │   └── auth.rs
│   │   └── services/       # Business logic
│   │       ├── mod.rs
│   │       ├── jikan.rs    # Jikan API client
│   │       └── push.rs     # Push notifications
│   ├── migrations/         # SQL migrations
│   └── Cargo.toml
├── client/                 # Frontend
│   ├── src/
│   │   ├── main.ts         # Entry point
│   │   ├── router.ts       # Client-side routing
│   │   ├── api.ts          # API client
│   │   ├── store.ts        # Simple state management
│   │   ├── components/     # Web Components
│   │   │   ├── app-shell.ts
│   │   │   ├── anime-card.ts
│   │   │   ├── anime-list.ts
│   │   │   ├── anime-detail.ts
│   │   │   ├── watchlist-item.ts
│   │   │   ├── review-form.ts
│   │   │   ├── friend-list.ts
│   │   │   ├── notification-bell.ts
│   │   │   └── auth-form.ts
│   │   ├── pages/          # Page components
│   │   │   ├── home-page.ts
│   │   │   ├── search-page.ts
│   │   │   ├── watchlist-page.ts
│   │   │   ├── friends-page.ts
│   │   │   ├── profile-page.ts
│   │   │   └── anime-page.ts
│   │   └── styles/         # Global styles
│   │       └── global.css
│   ├── public/
│   │   ├── manifest.json   # PWA manifest
│   │   ├── sw.js           # Service worker
│   │   └── icons/          # App icons
│   ├── index.html
│   ├── tsconfig.json
│   ├── vite.config.ts
│   └── package.json
├── docker-compose.yml      # Local development
├── Dockerfile              # Production build
└── README.md
```

## Prerequisites

- Rust (1.75+)
- Node.js (20+)
- PostgreSQL (15+)
- Docker (optional, for local dev)

## Getting Started

### 1. Clone and Setup

```bash
git clone <your-repo>
cd anime-watchlist
```

### 2. Database Setup

Using Docker (recommended):
```bash
docker-compose up -d db
```

Or manually create a PostgreSQL database named `anime_watchlist`.

### 3. Environment Variables

Create `.env` in the `server/` directory:

```env
DATABASE_URL=postgres://postgres:password@localhost:5432/anime_watchlist
JWT_SECRET=your-super-secret-key-change-in-production
VAPID_PUBLIC_KEY=your-vapid-public-key
VAPID_PRIVATE_KEY=your-vapid-private-key
RUST_LOG=info
```

Generate VAPID keys for push notifications:
```bash
npx web-push generate-vapid-keys
```

### 4. Run Migrations

```bash
cd server
cargo install sqlx-cli
sqlx database create
sqlx migrate run
```

### 5. Start Development Servers

Terminal 1 - Backend:
```bash
cd server
cargo run
```

Terminal 2 - Frontend:
```bash
cd client
npm install
npm run dev
```

The app will be available at `http://localhost:5173` (frontend) with API at `http://localhost:3000`.

## API Endpoints

### Authentication
- `POST /api/auth/register` - Create account
- `POST /api/auth/login` - Login
- `POST /api/auth/logout` - Logout

### Anime (proxied from Jikan)
- `GET /api/anime/search?q=<query>` - Search anime
- `GET /api/anime/:id` - Get anime details
- `GET /api/anime/top` - Get top anime
- `GET /api/anime/seasonal` - Get seasonal anime

### Watchlist
- `GET /api/watchlist` - Get user's watchlist
- `POST /api/watchlist` - Add to watchlist
- `PATCH /api/watchlist/:id` - Update status
- `DELETE /api/watchlist/:id` - Remove from watchlist

### Reviews
- `GET /api/anime/:id/reviews` - Get reviews for anime
- `POST /api/anime/:id/reviews` - Add review
- `GET /api/reviews/shared/:token` - Get review by share token (anonymous access)
- `POST /api/reviews/shared/:token` - Add anonymous review via share link

### Friends
- `GET /api/friends` - Get friends list
- `POST /api/friends/request` - Send friend request
- `POST /api/friends/accept/:id` - Accept request
- `DELETE /api/friends/:id` - Remove friend

### Recommendations
- `POST /api/recommendations` - Send recommendation to friend
- `GET /api/recommendations` - Get received recommendations

### Notifications
- `POST /api/notifications/subscribe` - Subscribe to push
- `GET /api/notifications` - Get notifications
- `PATCH /api/notifications/:id/read` - Mark as read

## Deployment

### DigitalOcean App Platform

1. Create a new App
2. Connect your GitHub repo
3. Add a PostgreSQL database
4. Set environment variables
5. Deploy

### AWS (Lightsail)

1. Create a Lightsail instance
2. Install Docker
3. Clone repo and run `docker-compose up -d`
4. Setup nginx for SSL

## License

MIT
