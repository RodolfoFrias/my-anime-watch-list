use axum::{
    extract::{Path, State},
    http::HeaderMap,
    Json,
};
use uuid::Uuid;

use crate::{
    error::{AppError, AppResult},
    handlers::auth::require_auth,
    models::{RecommendationWithUser, SendRecommendation},
    // services::push::send_push_notification,  // TODO: Uncomment after installing OpenSSL
    AppState,
};

pub async fn list(
    State(state): State<AppState>,
    headers: HeaderMap,
) -> AppResult<Json<Vec<RecommendationWithUser>>> {
    let user = require_auth(&state, &headers).await?;

    let recommendations = sqlx::query_as::<_, (Uuid, Uuid, String, i32, String, Option<String>, Option<String>, bool, chrono::DateTime<chrono::Utc>)>(
        r#"
        SELECT r.id, r.from_user_id, u.username, r.anime_id, r.anime_title, r.anime_image_url, r.message, r.is_read, r.created_at
        FROM recommendations r
        JOIN users u ON r.from_user_id = u.id
        WHERE r.to_user_id = $1
        ORDER BY r.created_at DESC
        "#
    )
    .bind(user.id)
    .fetch_all(&state.db)
    .await?
    .into_iter()
    .map(|(id, from_user_id, from_username, anime_id, anime_title, anime_image_url, message, is_read, created_at)| {
        RecommendationWithUser {
            id,
            from_user_id,
            from_username,
            anime_id,
            anime_title,
            anime_image_url,
            message,
            is_read,
            created_at,
        }
    })
    .collect();

    Ok(Json(recommendations))
}

pub async fn send(
    State(state): State<AppState>,
    headers: HeaderMap,
    Json(payload): Json<SendRecommendation>,
) -> AppResult<Json<serde_json::Value>> {
    let user = require_auth(&state, &headers).await?;

    // Verify they are friends
    let is_friend = sqlx::query_scalar::<_, i64>(
        r#"
        SELECT COUNT(*) FROM friendships 
        WHERE ((user_id = $1 AND friend_id = $2) OR (user_id = $2 AND friend_id = $1))
        AND status = 'accepted'
        "#
    )
    .bind(user.id)
    .bind(payload.to_user_id)
    .fetch_one(&state.db)
    .await?;

    if is_friend == 0 {
        return Err(AppError::Forbidden("You can only recommend anime to friends".into()));
    }

    // Create recommendation
    sqlx::query(
        r#"
        INSERT INTO recommendations (from_user_id, to_user_id, anime_id, anime_title, anime_image_url, message)
        VALUES ($1, $2, $3, $4, $5, $6)
        "#
    )
    .bind(user.id)
    .bind(payload.to_user_id)
    .bind(payload.anime_id)
    .bind(&payload.anime_title)
    .bind(&payload.anime_image_url)
    .bind(&payload.message)
    .execute(&state.db)
    .await?;

    // Create in-app notification
    sqlx::query(
        r#"
        INSERT INTO notifications (user_id, notification_type, title, body, data)
        VALUES ($1, 'recommendation', $2, $3, $4)
        "#
    )
    .bind(payload.to_user_id)
    .bind(format!("{} recommended an anime!", user.username))
    .bind(format!("Check out {}", payload.anime_title))
    .bind(serde_json::json!({
        "from_user_id": user.id,
        "from_username": user.username,
        "anime_id": payload.anime_id,
        "anime_title": payload.anime_title
    }))
    .execute(&state.db)
    .await?;

    // TODO: Uncomment after installing OpenSSL
    // Send push notification
    // let push_result = send_push_notification(
    //     &state,
    //     payload.to_user_id,
    //     &format!("{} recommended an anime!", user.username),
    //     &format!("Check out {}", payload.anime_title),
    //     Some(serde_json::json!({
    //         "type": "recommendation",
    //         "anime_id": payload.anime_id
    //     })),
    // )
    // .await;
    //
    // if let Err(e) = push_result {
    //     tracing::warn!("Failed to send push notification: {}", e);
    // }

    Ok(Json(serde_json::json!({ "message": "Recommendation sent" })))
}

pub async fn mark_read(
    State(state): State<AppState>,
    headers: HeaderMap,
    Path(id): Path<Uuid>,
) -> AppResult<Json<serde_json::Value>> {
    let user = require_auth(&state, &headers).await?;

    let result = sqlx::query(
        "UPDATE recommendations SET is_read = true WHERE id = $1 AND to_user_id = $2"
    )
    .bind(id)
    .bind(user.id)
    .execute(&state.db)
    .await?;

    if result.rows_affected() == 0 {
        return Err(AppError::NotFound("Recommendation not found".into()));
    }

    Ok(Json(serde_json::json!({ "message": "Marked as read" })))
}
