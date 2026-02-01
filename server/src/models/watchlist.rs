use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use uuid::Uuid;

#[derive(Debug, Clone, Copy, Serialize, Deserialize, sqlx::Type, PartialEq)]
#[sqlx(type_name = "varchar", rename_all = "snake_case")]
#[serde(rename_all = "snake_case")]
pub enum WatchStatus {
    Watching,
    Completed,
    OnHold,
    Dropped,
    PlanToWatch,
}

impl Default for WatchStatus {
    fn default() -> Self {
        WatchStatus::PlanToWatch
    }
}

#[derive(Debug, Clone, FromRow, Serialize)]
pub struct WatchlistItem {
    pub id: Uuid,
    pub user_id: Uuid,
    pub anime_id: i32,
    pub anime_title: String,
    pub anime_image_url: Option<String>,
    pub status: String,
    pub episodes_watched: i32,
    pub added_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Deserialize)]
pub struct AddToWatchlist {
    pub anime_id: i32,
    pub anime_title: String,
    pub anime_image_url: Option<String>,
    #[serde(default)]
    pub status: WatchStatus,
}

#[derive(Debug, Deserialize)]
pub struct UpdateWatchlistItem {
    pub status: Option<WatchStatus>,
    pub episodes_watched: Option<i32>,
}

#[derive(Debug, Clone, FromRow, Serialize)]
pub struct ShareLink {
    pub id: Uuid,
    pub watchlist_item_id: Uuid,
    pub token: String,
    pub expires_at: Option<DateTime<Utc>>,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Serialize)]
pub struct ShareLinkResponse {
    pub token: String,
    pub url: String,
}
