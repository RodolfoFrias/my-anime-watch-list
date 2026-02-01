// Database utilities
// Currently using SQLx directly, but this module can hold helper functions

use sqlx::PgPool;

pub type DbPool = PgPool;
