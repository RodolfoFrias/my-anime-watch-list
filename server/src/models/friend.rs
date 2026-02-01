use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use uuid::Uuid;

#[derive(Debug, Clone, Copy, Serialize, Deserialize, sqlx::Type, PartialEq)]
#[sqlx(type_name = "varchar", rename_all = "snake_case")]
#[serde(rename_all = "snake_case")]
pub enum FriendshipStatus {
    Pending,
    Accepted,
    Blocked,
}

#[derive(Debug, Clone, FromRow, Serialize)]
pub struct Friendship {
    pub id: Uuid,
    pub user_id: Uuid,
    pub friend_id: Uuid,
    pub status: String,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize)]
pub struct FriendWithUser {
    pub friendship_id: Uuid,
    pub user_id: Uuid,
    pub username: String,
    pub status: String,
    pub since: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize)]
pub struct FriendRequest {
    pub id: Uuid,
    pub from_user_id: Uuid,
    pub from_username: String,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Deserialize)]
pub struct SendFriendRequest {
    pub username: String,  // Send request by username
}

#[derive(Debug, Clone, FromRow, Serialize)]
pub struct Recommendation {
    pub id: Uuid,
    pub from_user_id: Uuid,
    pub to_user_id: Uuid,
    pub anime_id: i32,
    pub anime_title: String,
    pub anime_image_url: Option<String>,
    pub message: Option<String>,
    pub is_read: bool,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize)]
pub struct RecommendationWithUser {
    pub id: Uuid,
    pub from_user_id: Uuid,
    pub from_username: String,
    pub anime_id: i32,
    pub anime_title: String,
    pub anime_image_url: Option<String>,
    pub message: Option<String>,
    pub is_read: bool,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Deserialize)]
pub struct SendRecommendation {
    pub to_user_id: Uuid,
    pub anime_id: i32,
    pub anime_title: String,
    pub anime_image_url: Option<String>,
    pub message: Option<String>,
}
