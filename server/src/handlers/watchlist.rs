use axum::{
    extract::{Path, State},
    http::HeaderMap,
    Json,
};
use rand::Rng;
use uuid::Uuid;

use crate::{
    error::{AppError, AppResult},
    handlers::auth::require_auth,
    models::{AddToWatchlist, ShareLink, ShareLinkResponse, UpdateWatchlistItem, WatchlistItem, WatchStatus},
    AppState,
};

pub async fn list(
    State(state): State<AppState>,
    headers: HeaderMap,
) -> AppResult<Json<Vec<WatchlistItem>>> {
    let user = require_auth(&state, &headers).await?;

    let items = sqlx::query_as::<_, WatchlistItem>(
        "SELECT * FROM watchlist_items WHERE user_id = $1 ORDER BY updated_at DESC"
    )
    .bind(user.id)
    .fetch_all(&state.db)
    .await?;

    Ok(Json(items))
}

pub async fn add(
    State(state): State<AppState>,
    headers: HeaderMap,
    Json(payload): Json<AddToWatchlist>,
) -> AppResult<Json<WatchlistItem>> {
    let user = require_auth(&state, &headers).await?;

    // Check if already in watchlist
    let existing = sqlx::query_scalar::<_, i64>(
        "SELECT COUNT(*) FROM watchlist_items WHERE user_id = $1 AND anime_id = $2"
    )
    .bind(user.id)
    .bind(payload.anime_id)
    .fetch_one(&state.db)
    .await?;

    if existing > 0 {
        return Err(AppError::BadRequest("Anime already in watchlist".into()));
    }

    let status = match payload.status {
        WatchStatus::Watching => "watching",
        WatchStatus::Completed => "completed",
        WatchStatus::OnHold => "on_hold",
        WatchStatus::Dropped => "dropped",
        WatchStatus::PlanToWatch => "plan_to_watch",
    };

    let item = sqlx::query_as::<_, WatchlistItem>(
        r#"
        INSERT INTO watchlist_items (user_id, anime_id, anime_title, anime_image_url, status)
        VALUES ($1, $2, $3, $4, $5)
        RETURNING *
        "#
    )
    .bind(user.id)
    .bind(payload.anime_id)
    .bind(&payload.anime_title)
    .bind(&payload.anime_image_url)
    .bind(status)
    .fetch_one(&state.db)
    .await?;

    Ok(Json(item))
}

pub async fn update(
    State(state): State<AppState>,
    headers: HeaderMap,
    Path(id): Path<Uuid>,
    Json(payload): Json<UpdateWatchlistItem>,
) -> AppResult<Json<WatchlistItem>> {
    let user = require_auth(&state, &headers).await?;

    // Verify ownership
    let item = sqlx::query_as::<_, WatchlistItem>(
        "SELECT * FROM watchlist_items WHERE id = $1 AND user_id = $2"
    )
    .bind(id)
    .bind(user.id)
    .fetch_optional(&state.db)
    .await?
    .ok_or(AppError::NotFound("Watchlist item not found".into()))?;

    let new_status = payload.status.map(|s| match s {
        WatchStatus::Watching => "watching",
        WatchStatus::Completed => "completed",
        WatchStatus::OnHold => "on_hold",
        WatchStatus::Dropped => "dropped",
        WatchStatus::PlanToWatch => "plan_to_watch",
    }).unwrap_or(&item.status);

    let new_episodes = payload.episodes_watched.unwrap_or(item.episodes_watched);

    let updated = sqlx::query_as::<_, WatchlistItem>(
        r#"
        UPDATE watchlist_items 
        SET status = $1, episodes_watched = $2
        WHERE id = $3
        RETURNING *
        "#
    )
    .bind(new_status)
    .bind(new_episodes)
    .bind(id)
    .fetch_one(&state.db)
    .await?;

    Ok(Json(updated))
}

pub async fn remove(
    State(state): State<AppState>,
    headers: HeaderMap,
    Path(id): Path<Uuid>,
) -> AppResult<Json<serde_json::Value>> {
    let user = require_auth(&state, &headers).await?;

    let result = sqlx::query(
        "DELETE FROM watchlist_items WHERE id = $1 AND user_id = $2"
    )
    .bind(id)
    .bind(user.id)
    .execute(&state.db)
    .await?;

    if result.rows_affected() == 0 {
        return Err(AppError::NotFound("Watchlist item not found".into()));
    }

    Ok(Json(serde_json::json!({ "message": "Removed from watchlist" })))
}

pub async fn create_share_link(
    State(state): State<AppState>,
    headers: HeaderMap,
    Path(id): Path<Uuid>,
) -> AppResult<Json<ShareLinkResponse>> {
    let user = require_auth(&state, &headers).await?;

    // Verify ownership
    let _item = sqlx::query_as::<_, WatchlistItem>(
        "SELECT * FROM watchlist_items WHERE id = $1 AND user_id = $2"
    )
    .bind(id)
    .bind(user.id)
    .fetch_optional(&state.db)
    .await?
    .ok_or(AppError::NotFound("Watchlist item not found".into()))?;

    // Generate random token
    let token: String = rand::thread_rng()
        .sample_iter(&rand::distributions::Alphanumeric)
        .take(32)
        .map(char::from)
        .collect();

    // Check if share link already exists
    let existing = sqlx::query_as::<_, ShareLink>(
        "SELECT * FROM share_links WHERE watchlist_item_id = $1"
    )
    .bind(id)
    .fetch_optional(&state.db)
    .await?;

    let share_link = if let Some(existing) = existing {
        existing
    } else {
        sqlx::query_as::<_, ShareLink>(
            "INSERT INTO share_links (watchlist_item_id, token) VALUES ($1, $2) RETURNING *"
        )
        .bind(id)
        .bind(&token)
        .fetch_one(&state.db)
        .await?
    };

    Ok(Json(ShareLinkResponse {
        token: share_link.token.clone(),
        url: format!("/share/{}", share_link.token),
    }))
}
