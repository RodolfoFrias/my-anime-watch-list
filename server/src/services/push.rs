use uuid::Uuid;
use web_push::{
    ContentEncoding, SubscriptionInfo, VapidSignatureBuilder, WebPushClient,
    WebPushMessageBuilder,
};

use crate::{
    error::{AppError, AppResult},
    models::PushSubscription,
    AppState,
};

pub async fn send_push_notification(
    state: &AppState,
    user_id: Uuid,
    title: &str,
    body: &str,
    data: Option<serde_json::Value>,
) -> AppResult<()> {
    // Check if VAPID keys are configured
    let (public_key, private_key) = match (
        &state.config.vapid_public_key,
        &state.config.vapid_private_key,
    ) {
        (Some(_pub_key), Some(priv_key)) => (_pub_key.clone(), priv_key.clone()),
        _ => {
            tracing::debug!("VAPID keys not configured, skipping push notification");
            return Ok(());
        }
    };

    // Get user's push subscriptions
    let subscriptions = sqlx::query_as::<_, PushSubscription>(
        "SELECT * FROM push_subscriptions WHERE user_id = $1"
    )
    .bind(user_id)
    .fetch_all(&state.db)
    .await?;

    if subscriptions.is_empty() {
        tracing::debug!("No push subscriptions found for user {}", user_id);
        return Ok(());
    }

    let payload = serde_json::json!({
        "title": title,
        "body": body,
        "icon": "/icons/icon-192.png",
        "data": data
    });
    let payload_str = serde_json::to_string(&payload)
        .map_err(|e| AppError::Internal(format!("Failed to serialize payload: {}", e)))?;

    let client = WebPushClient::new().map_err(|e| {
        AppError::Internal(format!("Failed to create web push client: {}", e))
    })?;

    for subscription in subscriptions {
        let subscription_info = SubscriptionInfo::new(
            &subscription.endpoint,
            &subscription.p256dh_key,
            &subscription.auth_key,
        );

        let sig_builder = VapidSignatureBuilder::from_base64(
            &private_key,
            web_push::URL_SAFE_NO_PAD,
            &subscription_info,
        )
        .map_err(|e| AppError::Internal(format!("Failed to build VAPID signature: {}", e)))?;

        let signature = sig_builder
            .build()
            .map_err(|e| AppError::Internal(format!("Failed to create signature: {}", e)))?;

        let mut message_builder = WebPushMessageBuilder::new(&subscription_info);
        message_builder.set_payload(ContentEncoding::Aes128Gcm, payload_str.as_bytes());
        message_builder.set_vapid_signature(signature);

        let message = message_builder
            .build()
            .map_err(|e| AppError::Internal(format!("Failed to build message: {}", e)))?;

        match client.send(message).await {
            Ok(_) => {
                tracing::debug!("Push notification sent to {}", subscription.endpoint);
            }
            Err(e) => {
                tracing::warn!("Failed to send push notification: {}", e);
                // Remove invalid subscriptions (410 Gone or 404 Not Found)
                if e.to_string().contains("410") || e.to_string().contains("404") {
                    let _ = sqlx::query("DELETE FROM push_subscriptions WHERE id = $1")
                        .bind(subscription.id)
                        .execute(&state.db)
                        .await;
                }
            }
        }
    }

    Ok(())
}
