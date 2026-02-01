use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use uuid::Uuid;

#[derive(Debug, Clone, FromRow, Serialize)]
pub struct Review {
    pub id: Uuid,
    pub user_id: Option<Uuid>,
    pub anime_id: i32,
    pub watchlist_item_id: Option<Uuid>,
    pub rating: Option<i32>,
    pub comment: Option<String>,
    pub is_public: bool,
    pub author_name: Option<String>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize)]
pub struct ReviewWithUser {
    pub id: Uuid,
    pub user_id: Option<Uuid>,
    pub username: Option<String>,
    pub anime_id: i32,
    pub rating: Option<i32>,
    pub comment: Option<String>,
    pub author_name: Option<String>,  // For anonymous reviews
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Deserialize)]
pub struct CreateReview {
    pub rating: Option<i32>,
    pub comment: Option<String>,
    #[serde(default)]
    pub is_public: bool,
}

#[derive(Debug, Deserialize)]
pub struct CreateAnonymousReview {
    pub author_name: String,
    pub rating: Option<i32>,
    pub comment: Option<String>,
}

#[derive(Debug, Serialize)]
pub struct SharedReviewPage {
    pub anime_id: i32,
    pub anime_title: String,
    pub anime_image_url: Option<String>,
    pub owner_username: String,
    pub owner_review: Option<ReviewWithUser>,
    pub friend_reviews: Vec<ReviewWithUser>,
}
