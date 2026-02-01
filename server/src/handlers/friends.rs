use axum::{
    extract::{Path, Query, State},
    http::HeaderMap,
    Json,
};
use serde::Deserialize;
use uuid::Uuid;

use crate::{
    error::{AppError, AppResult},
    handlers::auth::require_auth,
    models::{FriendRequest, FriendWithUser, SendFriendRequest, User},
    AppState,
};

#[derive(Debug, Deserialize)]
pub struct SearchUsersQuery {
    pub q: String,
}

pub async fn list(
    State(state): State<AppState>,
    headers: HeaderMap,
) -> AppResult<Json<Vec<FriendWithUser>>> {
    let user = require_auth(&state, &headers).await?;

    // Get accepted friendships (both directions)
    let friends = sqlx::query_as::<_, (Uuid, Uuid, String, String, chrono::DateTime<chrono::Utc>)>(
        r#"
        SELECT f.id, u.id, u.username, f.status, f.created_at
        FROM friendships f
        JOIN users u ON (
            (f.user_id = $1 AND f.friend_id = u.id) OR
            (f.friend_id = $1 AND f.user_id = u.id)
        )
        WHERE (f.user_id = $1 OR f.friend_id = $1) AND f.status = 'accepted'
        "#
    )
    .bind(user.id)
    .fetch_all(&state.db)
    .await?
    .into_iter()
    .map(|(fid, uid, username, status, since)| FriendWithUser {
        friendship_id: fid,
        user_id: uid,
        username,
        status,
        since,
    })
    .collect();

    Ok(Json(friends))
}

pub async fn search_users(
    State(state): State<AppState>,
    headers: HeaderMap,
    Query(query): Query<SearchUsersQuery>,
) -> AppResult<Json<Vec<serde_json::Value>>> {
    let user = require_auth(&state, &headers).await?;

    if query.q.len() < 2 {
        return Ok(Json(vec![]));
    }

    let users = sqlx::query_as::<_, User>(
        r#"
        SELECT * FROM users 
        WHERE LOWER(username) LIKE LOWER($1) AND id != $2
        LIMIT 10
        "#
    )
    .bind(format!("%{}%", query.q))
    .bind(user.id)
    .fetch_all(&state.db)
    .await?;

    let result: Vec<serde_json::Value> = users
        .into_iter()
        .map(|u| serde_json::json!({
            "id": u.id,
            "username": u.username
        }))
        .collect();

    Ok(Json(result))
}

pub async fn list_requests(
    State(state): State<AppState>,
    headers: HeaderMap,
) -> AppResult<Json<Vec<FriendRequest>>> {
    let user = require_auth(&state, &headers).await?;

    let requests = sqlx::query_as::<_, (Uuid, Uuid, String, chrono::DateTime<chrono::Utc>)>(
        r#"
        SELECT f.id, u.id, u.username, f.created_at
        FROM friendships f
        JOIN users u ON f.user_id = u.id
        WHERE f.friend_id = $1 AND f.status = 'pending'
        ORDER BY f.created_at DESC
        "#
    )
    .bind(user.id)
    .fetch_all(&state.db)
    .await?
    .into_iter()
    .map(|(id, from_user_id, from_username, created_at)| FriendRequest {
        id,
        from_user_id,
        from_username,
        created_at,
    })
    .collect();

    Ok(Json(requests))
}

pub async fn send_request(
    State(state): State<AppState>,
    headers: HeaderMap,
    Json(payload): Json<SendFriendRequest>,
) -> AppResult<Json<serde_json::Value>> {
    let user = require_auth(&state, &headers).await?;

    // Find target user
    let target = sqlx::query_as::<_, User>(
        "SELECT * FROM users WHERE LOWER(username) = LOWER($1)"
    )
    .bind(&payload.username)
    .fetch_optional(&state.db)
    .await?
    .ok_or(AppError::NotFound("User not found".into()))?;

    if target.id == user.id {
        return Err(AppError::BadRequest("Cannot send friend request to yourself".into()));
    }

    // Check if friendship already exists (in either direction)
    let existing = sqlx::query_scalar::<_, i64>(
        r#"
        SELECT COUNT(*) FROM friendships 
        WHERE (user_id = $1 AND friend_id = $2) OR (user_id = $2 AND friend_id = $1)
        "#
    )
    .bind(user.id)
    .bind(target.id)
    .fetch_one(&state.db)
    .await?;

    if existing > 0 {
        return Err(AppError::BadRequest("Friendship or request already exists".into()));
    }

    // Create friend request
    sqlx::query(
        "INSERT INTO friendships (user_id, friend_id, status) VALUES ($1, $2, 'pending')"
    )
    .bind(user.id)
    .bind(target.id)
    .execute(&state.db)
    .await?;

    // Create notification for target user
    sqlx::query(
        r#"
        INSERT INTO notifications (user_id, notification_type, title, body, data)
        VALUES ($1, 'friend_request', $2, $3, $4)
        "#
    )
    .bind(target.id)
    .bind("New Friend Request")
    .bind(format!("{} wants to be your friend", user.username))
    .bind(serde_json::json!({ "from_user_id": user.id, "from_username": user.username }))
    .execute(&state.db)
    .await?;

    // TODO: Send push notification

    Ok(Json(serde_json::json!({ "message": "Friend request sent" })))
}

pub async fn accept_request(
    State(state): State<AppState>,
    headers: HeaderMap,
    Path(id): Path<Uuid>,
) -> AppResult<Json<serde_json::Value>> {
    let user = require_auth(&state, &headers).await?;

    // Find and update the friendship (must be addressed to current user)
    let result = sqlx::query(
        r#"
        UPDATE friendships 
        SET status = 'accepted'
        WHERE id = $1 AND friend_id = $2 AND status = 'pending'
        "#
    )
    .bind(id)
    .bind(user.id)
    .execute(&state.db)
    .await?;

    if result.rows_affected() == 0 {
        return Err(AppError::NotFound("Friend request not found".into()));
    }

    // Get the requester to notify them
    let friendship = sqlx::query_as::<_, (Uuid,)>(
        "SELECT user_id FROM friendships WHERE id = $1"
    )
    .bind(id)
    .fetch_one(&state.db)
    .await?;

    // Create notification for the requester
    sqlx::query(
        r#"
        INSERT INTO notifications (user_id, notification_type, title, body, data)
        VALUES ($1, 'friend_accepted', $2, $3, $4)
        "#
    )
    .bind(friendship.0)
    .bind("Friend Request Accepted")
    .bind(format!("{} accepted your friend request", user.username))
    .bind(serde_json::json!({ "user_id": user.id, "username": user.username }))
    .execute(&state.db)
    .await?;

    Ok(Json(serde_json::json!({ "message": "Friend request accepted" })))
}

pub async fn reject_request(
    State(state): State<AppState>,
    headers: HeaderMap,
    Path(id): Path<Uuid>,
) -> AppResult<Json<serde_json::Value>> {
    let user = require_auth(&state, &headers).await?;

    let result = sqlx::query(
        "DELETE FROM friendships WHERE id = $1 AND friend_id = $2 AND status = 'pending'"
    )
    .bind(id)
    .bind(user.id)
    .execute(&state.db)
    .await?;

    if result.rows_affected() == 0 {
        return Err(AppError::NotFound("Friend request not found".into()));
    }

    Ok(Json(serde_json::json!({ "message": "Friend request rejected" })))
}

pub async fn remove(
    State(state): State<AppState>,
    headers: HeaderMap,
    Path(id): Path<Uuid>,
) -> AppResult<Json<serde_json::Value>> {
    let user = require_auth(&state, &headers).await?;

    // Remove friendship in either direction
    let result = sqlx::query(
        r#"
        DELETE FROM friendships 
        WHERE id = $1 AND (user_id = $2 OR friend_id = $2)
        "#
    )
    .bind(id)
    .bind(user.id)
    .execute(&state.db)
    .await?;

    if result.rows_affected() == 0 {
        return Err(AppError::NotFound("Friendship not found".into()));
    }

    Ok(Json(serde_json::json!({ "message": "Friend removed" })))
}
