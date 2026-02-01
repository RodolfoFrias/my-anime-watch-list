use axum::{
    extract::{Path, State},
    http::HeaderMap,
    Json,
};
use uuid::Uuid;

use crate::{
    error::{AppError, AppResult},
    handlers::auth::require_auth,
    models::{Notification, SubscribePush},
    AppState,
};

pub async fn list(
    State(state): State<AppState>,
    headers: HeaderMap,
) -> AppResult<Json<Vec<Notification>>> {
    let user = require_auth(&state, &headers).await?;

    let notifications = sqlx::query_as::<_, Notification>(
        r#"
        SELECT * FROM notifications 
        WHERE user_id = $1 
        ORDER BY created_at DESC 
        LIMIT 50
        "#
    )
    .bind(user.id)
    .fetch_all(&state.db)
    .await?;

    Ok(Json(notifications))
}

pub async fn subscribe(
    State(state): State<AppState>,
    headers: HeaderMap,
    Json(payload): Json<SubscribePush>,
) -> AppResult<Json<serde_json::Value>> {
    let user = require_auth(&state, &headers).await?;

    // Upsert subscription
    sqlx::query(
        r#"
        INSERT INTO push_subscriptions (user_id, endpoint, p256dh_key, auth_key)
        VALUES ($1, $2, $3, $4)
        ON CONFLICT (user_id, endpoint) 
        DO UPDATE SET p256dh_key = $3, auth_key = $4
        "#
    )
    .bind(user.id)
    .bind(&payload.endpoint)
    .bind(&payload.keys.p256dh)
    .bind(&payload.keys.auth)
    .execute(&state.db)
    .await?;

    Ok(Json(serde_json::json!({ "message": "Subscribed to push notifications" })))
}

pub async fn mark_read(
    State(state): State<AppState>,
    headers: HeaderMap,
    Path(id): Path<Uuid>,
) -> AppResult<Json<serde_json::Value>> {
    let user = require_auth(&state, &headers).await?;

    let result = sqlx::query(
        "UPDATE notifications SET is_read = true WHERE id = $1 AND user_id = $2"
    )
    .bind(id)
    .bind(user.id)
    .execute(&state.db)
    .await?;

    if result.rows_affected() == 0 {
        return Err(AppError::NotFound("Notification not found".into()));
    }

    Ok(Json(serde_json::json!({ "message": "Marked as read" })))
}

pub async fn mark_all_read(
    State(state): State<AppState>,
    headers: HeaderMap,
) -> AppResult<Json<serde_json::Value>> {
    let user = require_auth(&state, &headers).await?;

    sqlx::query(
        "UPDATE notifications SET is_read = true WHERE user_id = $1 AND is_read = false"
    )
    .bind(user.id)
    .execute(&state.db)
    .await?;

    Ok(Json(serde_json::json!({ "message": "All notifications marked as read" })))
}
