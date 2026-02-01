use axum::{
    extract::{Path, State},
    http::HeaderMap,
    Json,
};

use crate::{
    error::{AppError, AppResult},
    handlers::auth::{extract_user, require_auth},
    models::{CreateAnonymousReview, CreateReview, Review, ReviewWithUser, SharedReviewPage, WatchlistItem},
    AppState,
};

pub async fn list_for_anime(
    State(state): State<AppState>,
    headers: HeaderMap,
    Path(anime_id): Path<i32>,
) -> AppResult<Json<Vec<ReviewWithUser>>> {
    // Try to get user (optional - public reviews are visible to anyone)
    let user = extract_user(&state, &headers).await.ok();

    let reviews = if let Some(user) = user {
        // Show user's own reviews + public reviews + reviews from friends
        sqlx::query_as::<_, (uuid::Uuid, Option<uuid::Uuid>, Option<String>, i32, Option<i32>, Option<String>, Option<String>, chrono::DateTime<chrono::Utc>)>(
            r#"
            SELECT r.id, r.user_id, u.username, r.anime_id, r.rating, r.comment, r.author_name, r.created_at
            FROM reviews r
            LEFT JOIN users u ON r.user_id = u.id
            WHERE r.anime_id = $1 AND (
                r.is_public = true OR
                r.user_id = $2 OR
                r.user_id IN (
                    SELECT CASE WHEN f.user_id = $2 THEN f.friend_id ELSE f.user_id END
                    FROM friendships f
                    WHERE (f.user_id = $2 OR f.friend_id = $2) AND f.status = 'accepted'
                )
            )
            ORDER BY r.created_at DESC
            "#
        )
        .bind(anime_id)
        .bind(user.id)
        .fetch_all(&state.db)
        .await?
    } else {
        // Only show public reviews
        sqlx::query_as::<_, (uuid::Uuid, Option<uuid::Uuid>, Option<String>, i32, Option<i32>, Option<String>, Option<String>, chrono::DateTime<chrono::Utc>)>(
            r#"
            SELECT r.id, r.user_id, u.username, r.anime_id, r.rating, r.comment, r.author_name, r.created_at
            FROM reviews r
            LEFT JOIN users u ON r.user_id = u.id
            WHERE r.anime_id = $1 AND r.is_public = true
            ORDER BY r.created_at DESC
            "#
        )
        .bind(anime_id)
        .fetch_all(&state.db)
        .await?
    };

    let reviews: Vec<ReviewWithUser> = reviews
        .into_iter()
        .map(|(id, user_id, username, anime_id, rating, comment, author_name, created_at)| {
            ReviewWithUser {
                id,
                user_id,
                username,
                anime_id,
                rating,
                comment,
                author_name,
                created_at,
            }
        })
        .collect();

    Ok(Json(reviews))
}

pub async fn create(
    State(state): State<AppState>,
    headers: HeaderMap,
    Path(anime_id): Path<i32>,
    Json(payload): Json<CreateReview>,
) -> AppResult<Json<Review>> {
    let user = require_auth(&state, &headers).await?;

    // Check if user already has a review for this anime
    let existing = sqlx::query_scalar::<_, i64>(
        "SELECT COUNT(*) FROM reviews WHERE user_id = $1 AND anime_id = $2"
    )
    .bind(user.id)
    .bind(anime_id)
    .fetch_one(&state.db)
    .await?;

    if existing > 0 {
        return Err(AppError::BadRequest("You already have a review for this anime".into()));
    }

    // Find watchlist item if exists
    let watchlist_item = sqlx::query_as::<_, WatchlistItem>(
        "SELECT * FROM watchlist_items WHERE user_id = $1 AND anime_id = $2"
    )
    .bind(user.id)
    .bind(anime_id)
    .fetch_optional(&state.db)
    .await?;

    let review = sqlx::query_as::<_, Review>(
        r#"
        INSERT INTO reviews (user_id, anime_id, watchlist_item_id, rating, comment, is_public)
        VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING *
        "#
    )
    .bind(user.id)
    .bind(anime_id)
    .bind(watchlist_item.map(|w| w.id))
    .bind(payload.rating)
    .bind(&payload.comment)
    .bind(payload.is_public)
    .fetch_one(&state.db)
    .await?;

    Ok(Json(review))
}

pub async fn get_shared(
    State(state): State<AppState>,
    Path(token): Path<String>,
) -> AppResult<Json<SharedReviewPage>> {
    // Find share link and related data
    let share_data = sqlx::query_as::<_, (uuid::Uuid, i32, String, Option<String>, uuid::Uuid, String)>(
        r#"
        SELECT w.id, w.anime_id, w.anime_title, w.anime_image_url, u.id, u.username
        FROM share_links s
        JOIN watchlist_items w ON s.watchlist_item_id = w.id
        JOIN users u ON w.user_id = u.id
        WHERE s.token = $1 AND (s.expires_at IS NULL OR s.expires_at > NOW())
        "#
    )
    .bind(&token)
    .fetch_optional(&state.db)
    .await?
    .ok_or(AppError::NotFound("Share link not found or expired".into()))?;

    let (watchlist_item_id, anime_id, anime_title, anime_image_url, owner_id, owner_username) = share_data;

    // Get owner's review
    let owner_review = sqlx::query_as::<_, (uuid::Uuid, Option<uuid::Uuid>, Option<String>, i32, Option<i32>, Option<String>, Option<String>, chrono::DateTime<chrono::Utc>)>(
        r#"
        SELECT r.id, r.user_id, u.username, r.anime_id, r.rating, r.comment, r.author_name, r.created_at
        FROM reviews r
        LEFT JOIN users u ON r.user_id = u.id
        WHERE r.user_id = $1 AND r.anime_id = $2
        "#
    )
    .bind(owner_id)
    .bind(anime_id)
    .fetch_optional(&state.db)
    .await?
    .map(|(id, user_id, username, anime_id, rating, comment, author_name, created_at)| {
        ReviewWithUser { id, user_id, username, anime_id, rating, comment, author_name, created_at }
    });

    // Get friend reviews (anonymous reviews linked to this watchlist item)
    let friend_reviews: Vec<ReviewWithUser> = sqlx::query_as::<_, (uuid::Uuid, Option<uuid::Uuid>, Option<String>, i32, Option<i32>, Option<String>, Option<String>, chrono::DateTime<chrono::Utc>)>(
        r#"
        SELECT r.id, r.user_id, u.username, r.anime_id, r.rating, r.comment, r.author_name, r.created_at
        FROM reviews r
        LEFT JOIN users u ON r.user_id = u.id
        WHERE r.watchlist_item_id = $1 AND r.user_id IS NULL
        ORDER BY r.created_at DESC
        "#
    )
    .bind(watchlist_item_id)
    .fetch_all(&state.db)
    .await?
    .into_iter()
    .map(|(id, user_id, username, anime_id, rating, comment, author_name, created_at)| {
        ReviewWithUser { id, user_id, username, anime_id, rating, comment, author_name, created_at }
    })
    .collect();

    Ok(Json(SharedReviewPage {
        anime_id,
        anime_title,
        anime_image_url,
        owner_username,
        owner_review,
        friend_reviews,
    }))
}

pub async fn create_anonymous(
    State(state): State<AppState>,
    Path(token): Path<String>,
    Json(payload): Json<CreateAnonymousReview>,
) -> AppResult<Json<Review>> {
    // Find share link
    let share_data = sqlx::query_as::<_, (uuid::Uuid, i32)>(
        r#"
        SELECT w.id, w.anime_id
        FROM share_links s
        JOIN watchlist_items w ON s.watchlist_item_id = w.id
        WHERE s.token = $1 AND (s.expires_at IS NULL OR s.expires_at > NOW())
        "#
    )
    .bind(&token)
    .fetch_optional(&state.db)
    .await?
    .ok_or(AppError::NotFound("Share link not found or expired".into()))?;

    let (watchlist_item_id, anime_id) = share_data;

    if payload.author_name.trim().is_empty() {
        return Err(AppError::BadRequest("Author name is required".into()));
    }

    let review = sqlx::query_as::<_, Review>(
        r#"
        INSERT INTO reviews (anime_id, watchlist_item_id, rating, comment, author_name, is_public)
        VALUES ($1, $2, $3, $4, $5, false)
        RETURNING *
        "#
    )
    .bind(anime_id)
    .bind(watchlist_item_id)
    .bind(payload.rating)
    .bind(&payload.comment)
    .bind(&payload.author_name)
    .fetch_one(&state.db)
    .await?;

    Ok(Json(review))
}
