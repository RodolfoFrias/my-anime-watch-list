use std::time::Duration;

use moka::future::Cache;
use reqwest::Client;
use serde_json::Value;

use crate::error::{AppError, AppResult};

const JIKAN_BASE_URL: &str = "https://api.jikan.moe/v4";

#[derive(Clone)]
pub struct JikanClient {
    client: Client,
    cache: Cache<String, Value>,
}

impl JikanClient {
    pub fn new() -> Self {
        let cache = Cache::builder()
            .max_capacity(500)
            .time_to_live(Duration::from_secs(15 * 60))
            .build();

        Self {
            client: Client::new(),
            cache,
        }
    }

    async fn get(&self, endpoint: &str) -> AppResult<Value> {
        if let Some(cached) = self.cache.get(endpoint).await {
            tracing::debug!("Cache hit for {}", endpoint);
            return Ok(cached);
        }

        tracing::debug!("Cache miss for {}", endpoint);
        let url = format!("{}{}", JIKAN_BASE_URL, endpoint);

        let response = self
            .client
            .get(&url)
            .send()
            .await
            .map_err(|e| AppError::ExternalApi(format!("Request failed: {}", e)))?;

        if !response.status().is_success() {
            let status = response.status();
            let body = response.text().await.unwrap_or_default();
            return Err(AppError::ExternalApi(format!(
                "Jikan API error: {} - {}",
                status, body
            )));
        }

        let value: Value = response
            .json()
            .await
            .map_err(|e| AppError::ExternalApi(format!("Failed to parse response: {}", e)))?;

        self.cache.insert(endpoint.to_string(), value.clone()).await;

        Ok(value)
    }

    pub async fn search_anime(&self, query: &str, page: u32, limit: u32) -> AppResult<Value> {
        let endpoint = format!(
            "/anime?q={}&page={}&limit={}&sfw=true",
            urlencoding::encode(query),
            page,
            limit.min(25) // Jikan max is 25
        );
        self.get(&endpoint).await
    }

    pub async fn get_top_anime(&self, page: u32, limit: u32) -> AppResult<Value> {
        tracing::info!("Getting top anime: page {}, limit {}", page, limit);
        let endpoint = format!("/top/anime?page={}&limit={}", page, limit.min(25));
        tracing::info!("Fetching top anime from endpoint: {}", endpoint);
        self.get(&endpoint).await
    }

    pub async fn get_seasonal_anime(
        &self,
        year: Option<u32>,
        season: Option<&str>,
    ) -> AppResult<Value> {
        let endpoint = match (year, season) {
            (Some(y), Some(s)) => format!("/seasons/{}/{}", y, s),
            _ => "/seasons/now".to_string(),
        };
        self.get(&endpoint).await
    }

    pub async fn get_anime_by_id(&self, id: i32) -> AppResult<Value> {
        let endpoint = format!("/anime/{}/full", id);
        self.get(&endpoint).await
    }
}

impl Default for JikanClient {
    fn default() -> Self {
        Self::new()
    }
}
