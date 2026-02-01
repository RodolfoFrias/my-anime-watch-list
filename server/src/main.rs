use axum::{
    routing::{get, post, patch, delete},
    Router,
};
use sqlx::postgres::PgPoolOptions;
use std::sync::Arc;
use tower_http::{
    cors::{Any, CorsLayer},
    services::ServeDir,
    trace::TraceLayer,
};
use tracing_subscriber::{layer::SubscriberExt, util::SubscriberInitExt};

mod config;
mod db;
mod error;
mod handlers;
mod middleware;
mod models;
mod services;

use config::Config;

#[derive(Clone)]
pub struct AppState {
    pub db: sqlx::PgPool,
    pub config: Arc<Config>,
    pub jikan: services::jikan::JikanClient,
}

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    // Load .env file
    dotenvy::dotenv().ok();

    // Initialize tracing
    tracing_subscriber::registry()
        .with(
            tracing_subscriber::EnvFilter::try_from_default_env()
                .unwrap_or_else(|_| "anime_watchlist_server=debug,tower_http=debug".into()),
        )
        .with(tracing_subscriber::fmt::layer())
        .init();

    // Load configuration
    let config = Config::from_env()?;
    let config = Arc::new(config);

    // Create database pool
    let db = PgPoolOptions::new()
        .max_connections(5)
        .connect(&config.database_url)
        .await?;

    // Run migrations
    sqlx::migrate!("./migrations").run(&db).await?;
    tracing::info!("Database migrations completed");

    // Create Jikan client
    let jikan = services::jikan::JikanClient::new();

    // Create app state
    let state = AppState {
        db,
        config: config.clone(),
        jikan,
    };

    // Build API routes
    let api_routes = Router::new()
        // Auth routes
        .route("/auth/register", post(handlers::auth::register))
        .route("/auth/login", post(handlers::auth::login))
        .route("/auth/logout", post(handlers::auth::logout))
        .route("/auth/me", get(handlers::auth::me))
        // Anime routes (Jikan proxy)
        .route("/anime/search", get(handlers::anime::search))
        .route("/anime/top", get(handlers::anime::top))
        .route("/anime/seasonal", get(handlers::anime::seasonal))
        .route("/anime/:id", get(handlers::anime::get_by_id))
        // Watchlist routes
        .route("/watchlist", get(handlers::watchlist::list))
        .route("/watchlist", post(handlers::watchlist::add))
        .route("/watchlist/:id", patch(handlers::watchlist::update))
        .route("/watchlist/:id", delete(handlers::watchlist::remove))
        .route("/watchlist/:id/share", post(handlers::watchlist::create_share_link))
        // Reviews routes
        .route("/anime/:anime_id/reviews", get(handlers::reviews::list_for_anime))
        .route("/anime/:anime_id/reviews", post(handlers::reviews::create))
        .route("/reviews/shared/:token", get(handlers::reviews::get_shared))
        .route("/reviews/shared/:token", post(handlers::reviews::create_anonymous))
        // Friends routes
        .route("/friends", get(handlers::friends::list))
        .route("/friends/search", get(handlers::friends::search_users))
        .route("/friends/requests", get(handlers::friends::list_requests))
        .route("/friends/request", post(handlers::friends::send_request))
        .route("/friends/accept/:id", post(handlers::friends::accept_request))
        .route("/friends/reject/:id", post(handlers::friends::reject_request))
        .route("/friends/:id", delete(handlers::friends::remove))
        // Recommendations routes
        .route("/recommendations", get(handlers::recommendations::list))
        .route("/recommendations", post(handlers::recommendations::send))
        .route("/recommendations/:id/read", patch(handlers::recommendations::mark_read))
        // Notifications routes
        .route("/notifications", get(handlers::notifications::list))
        .route("/notifications/subscribe", post(handlers::notifications::subscribe))
        .route("/notifications/:id/read", patch(handlers::notifications::mark_read))
        .route("/notifications/read-all", post(handlers::notifications::mark_all_read));

    // Build main router
    let app = Router::new()
        .nest("/api", api_routes)
        // Serve static files (frontend)
        .fallback_service(ServeDir::new("../client/dist").append_index_html_on_directories(true))
        .layer(
            CorsLayer::new()
                .allow_origin(Any)
                .allow_methods(Any)
                .allow_headers(Any),
        )
        .layer(TraceLayer::new_for_http())
        .with_state(state);

    // Start server
    let addr = format!("0.0.0.0:{}", config.port);
    let listener = tokio::net::TcpListener::bind(&addr).await?;
    tracing::info!("Server running on http://{}", addr);
    
    axum::serve(listener, app).await?;

    Ok(())
}
