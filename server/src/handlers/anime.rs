use axum::{
    extract::{Path, Query, State},
    Json,
};
use serde::Deserialize;

use crate::{
    error::AppResult,
    AppState,
};

#[derive(Debug, Deserialize)]
pub struct SearchQuery {
    pub q: String,
    #[serde(default = "default_page")]
    pub page: u32,
    #[serde(default = "default_limit")]
    pub limit: u32,
}

fn default_page() -> u32 { 1 }
fn default_limit() -> u32 { 25 }

#[derive(Debug, Deserialize)]
pub struct PaginationQuery {
    #[serde(default = "default_page")]
    pub page: u32,
    #[serde(default = "default_limit")]
    pub limit: u32,
}

#[derive(Debug, Deserialize)]
pub struct SeasonalQuery {
    pub year: Option<u32>,
    pub season: Option<String>,
}

pub async fn search(
    State(state): State<AppState>,
    Query(query): Query<SearchQuery>,
) -> AppResult<Json<serde_json::Value>> {
    let result = state.jikan.search_anime(&query.q, query.page, query.limit).await?;
    Ok(Json(result))
}

pub async fn top(
    State(state): State<AppState>,
    Query(query): Query<PaginationQuery>,
) -> AppResult<Json<serde_json::Value>> {
    let result = state.jikan.get_top_anime(query.page, query.limit).await?;
    Ok(Json(result))
}

pub async fn seasonal(
    State(state): State<AppState>,
    Query(query): Query<SeasonalQuery>,
) -> AppResult<Json<serde_json::Value>> {
    let result = state.jikan.get_seasonal_anime(query.year, query.season.as_deref()).await?;
    Ok(Json(result))
}

pub async fn get_by_id(
    State(state): State<AppState>,
    Path(id): Path<i32>,
) -> AppResult<Json<serde_json::Value>> {
    let result = state.jikan.get_anime_by_id(id).await?;
    Ok(Json(result))
}
