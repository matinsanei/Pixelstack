//! Read-only data access for the social graph.
//!
//! Deliberately raw SQLx + hand-built queries (no ORM). This service is the
//! hot read path for feeds on weak connections; an ORM's per-row hydration
//! and N+1 tendencies are exactly what we're paying to avoid. Counters are
//! denormalized on `social_posts` so a 100-post feed is ONE query, not 201.
//!
//! Follow-graph reads (followers / following / is_following) use the
//! composite PK on `social_follows (follower_id, followee_id)` plus the
//! `social_follows_followee_idx` — all point lookups, no scans.

use chrono::{DateTime, Utc};
use sqlx::postgres::PgPoolOptions;
use sqlx::{PgPool, Row};
use uuid::Uuid;

#[derive(Debug, thiserror::Error)]
pub enum DbError {
    #[error("database error: {0}")]
    Sqlx(#[from] sqlx::Error),
    #[error("not found: {0}")]
    NotFound(&'static str),
    #[error("invalid id: {0}")]
    InvalidId(String),
    /// Row-shape mismatch (usually a Drizzle/Rust type-contract drift, e.g.
    /// `timestamp` vs `timestamptz`). Surfaces as gRPC INTERNAL with the
    /// column name — never a worker panic (which the client only ever sees
    /// as a bare CANCELLED).
    #[error("row decode failed: {0}")]
    Decode(String),
}

pub type DbResult<T> = Result<T, DbError>;

/// Decode one column with contract context. `row.get()` panics on a type
/// mismatch and takes the tokio worker (and the caller's connection) down
/// with it; this maps the same failure into `DbError::Decode` carrying the
/// column name so the next drift is a one-line server log, not an outage.
fn col<T>(row: &sqlx::postgres::PgRow, name: &'static str) -> DbResult<T>
where
    T: for<'r> sqlx::Decode<'r, sqlx::Postgres> + sqlx::Type<sqlx::Postgres>,
{
    row.try_get(name)
        .map_err(|e| DbError::Decode(format!("{name}: {e}")))
}

/// A hydrated profile row. Light batch queries (feed author cards) leave
/// followers/following at 0 and is_following false — only the profile /
/// discovery queries pay for the follow-graph aggregates.
#[derive(Debug, Clone)]
pub struct ProfileRow {
    pub id: String,
    pub username: String,
    pub display_name: Option<String>,
    pub avatar_url: Option<String>,
    pub bio: Option<String>,
    pub created_at: DateTime<Utc>,
    pub followers: i64,
    pub following: i64,
    pub is_following: bool,
}

#[derive(Debug, Clone)]
pub struct PostRow {
    pub id: String,
    pub author_id: String,
    pub body: String,
    pub group_slug: Option<String>,
    pub channel_slug: Option<String>,
    pub plugin_id: Option<String>,
    pub vote_count: i32,
    pub comment_count: i32,
    pub has_voted: bool,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Clone)]
pub struct CommentRow {
    pub id: String,
    pub post_id: String,
    pub author_id: String,
    pub body: String,
    pub vote_count: i32,
    pub has_voted: bool,
    pub created_at: DateTime<Utc>,
}

/// A DM row with both parties resolved to usernames — exactly what the
/// realtime wire frame carries, so one query renders a frame with no
/// follow-up lookups.
#[derive(Debug, Clone)]
pub struct MessageRow {
    pub id: String,
    pub sender_id: String,
    pub sender_username: String,
    pub recipient_id: String,
    pub recipient_username: String,
    pub body: String,
    pub client_id: Option<String>,
    pub url: Option<String>,
    pub thumb_url: Option<String>,
    pub spoiler: bool,
    pub edited: bool,
    pub duration_ms: i64,
    pub created_at: DateTime<Utc>,
}

/// One reaction summary row: counts + whether the viewer chose it.
#[derive(Debug, Clone)]
pub struct MsgReaction {
    pub emoji: String,
    pub count: i64,
    pub chosen: bool,
}

/// Emoji gate shared by every writer (Rust realtime + BFF toggle).
/// Metric is UTF-16 code units on BOTH sides (JS `s.length` counts
/// surrogates as 2 — Rust mirrors with `encode_utf16`), so astral-plane
/// emoji validate identically. No whitespace, no controls.
pub fn valid_reaction_emoji(s: &str) -> bool {
    let units = s.encode_utf16().count();
    if units == 0 || units > 32 {
        return false;
    }
    !s.chars().any(|c| c.is_whitespace() || c.is_control())
}

/// A thread row for the REST poll fallback (BFF renders me/them from
/// sender_id — no username join needed, one less lookup on the hot path).
#[derive(Debug, Clone)]
pub struct ThreadMsg {
    pub id: String,
    pub sender_id: String,
    pub body: String,
    pub url: Option<String>,
    pub thumb_url: Option<String>,
    pub spoiler: bool,
    pub edited: bool,
    pub duration_ms: i64,
    pub created_at: DateTime<Utc>,
    pub read_at: Option<DateTime<Utc>>,
    pub client_id: Option<String>,
    /// Per-message summaries, attached in ONE aggregate query per page
    /// (never per-message — the poll path stays flat).
    pub reactions: Vec<MsgReaction>,
}

/// One inbox row: last message per partner + unread count. Mirrors the
/// BFF's DISTINCT ON query exactly (same output contract, cheaper pool).
#[derive(Debug, Clone)]
pub struct InboxRow {
    pub partner_id: String,
    pub username: String,
    pub display_name: Option<String>,
    pub avatar_url: Option<String>,
    pub last_body: String,
    pub last_at: DateTime<Utc>,
    pub last_mine: bool,
    pub last_read: Option<DateTime<Utc>>,
    pub unread_count: i64,
}

/// A live (unexpired) story with author card + viewer state — one row per
/// story, no follow-up queries to render the tray.
#[derive(Debug, Clone)]
pub struct StoryRow {    pub id: String,
    pub author_id: String,
    pub author_username: String,
    pub author_display_name: Option<String>,
    pub author_avatar_url: Option<String>,
    pub body: Option<String>,
    pub duration_ms: Option<i32>,
    pub seen: bool,
    pub view_count: i64,
    pub created_at: DateTime<Utc>,
    pub expires_at: DateTime<Utc>,
}

/// Feed ordering. NEW = strict recency keyset; HOT = votes-over-recency
/// keyset on `(vote_count, created_at, id)` — both cursor-paginated.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum FeedSortDb {
    New,
    Hot,
}

#[derive(Clone)]
pub struct Db {
    pool: PgPool,
}

impl Db {
    pub async fn connect(url: &str, max_connections: u32) -> Result<Self, DbError> {
        let pool = PgPoolOptions::new()
            .max_connections(max_connections)
            .acquire_timeout(std::time::Duration::from_secs(3))
            // Bound stale prepared statements: sqlx caches per-connection
            // prepares, and a DDL change (e.g. ALTER COLUMN TYPE) poisons
            // them ("cached plan must not change result type") until the
            // connection recycles. 10 minutes caps any such incident without
            // churning the pool under steady load.
            .max_lifetime(std::time::Duration::from_secs(10 * 60))
            .connect(url)
            .await?;
        Ok(Self { pool })
    }

    pub fn pool(&self) -> &PgPool {
        &self.pool
    }

    /// Liveness probe for /ready (cheap, no table touch).
    pub async fn ping(&self) -> DbResult<()> {
        sqlx::query("SELECT 1")
            .fetch_one(&self.pool)
            .await
            .map(|_| ())
            .map_err(DbError::Sqlx)
    }

    // ── profile ────────────────────────────────────────────────────────

    /// Full profile card: one query with scalar-subquery counters (index
    /// point-lookups) + is_following relative to the optional viewer.
    pub async fn get_profile_by_username(
        &self,
        username: &str,
        viewer: Option<Uuid>,
    ) -> DbResult<ProfileRow> {
        let row = sqlx::query(
            "SELECT p.id, p.username, p.display_name, p.avatar_url, p.bio, p.created_at, \
                    (SELECT COUNT(*) FROM social_follows f WHERE f.followee_id = p.id) AS followers, \
                    (SELECT COUNT(*) FROM social_follows f WHERE f.follower_id = p.id) AS following, \
                    ($2::uuid IS NOT NULL AND EXISTS ( \
                        SELECT 1 FROM social_follows f \
                        WHERE f.follower_id = $2::uuid AND f.followee_id = p.id \
                    )) AS is_following \
             FROM platform_profiles p WHERE p.username = $1",
        )
        .bind(username)
        .bind(viewer)
        .fetch_optional(&self.pool)
        .await?
        .ok_or(DbError::NotFound("profile"))?;

        Self::map_profile_full(row)
    }

    /// Batch hydrate feed author cards. Light on purpose: no follow-graph
    /// aggregates — a 100-post page stays ONE cheap query.
    pub async fn get_profiles_by_ids(&self, ids: &[String]) -> DbResult<Vec<ProfileRow>> {
        if ids.is_empty() {
            return Ok(Vec::new());
        }
        // Cast the text array to uuid[] — the column is uuid and a bare
        // `= ANY($1)` would compare uuid against text.
        let rows = sqlx::query(
            "SELECT id, username, display_name, avatar_url, bio, created_at \
             FROM platform_profiles WHERE id = ANY($1::uuid[])",
        )
        .bind(ids)
        .fetch_all(&self.pool)
        .await?;

        rows.into_iter()
            .map(Self::map_profile_light)
            .collect::<DbResult<Vec<_>>>()
    }

    pub async fn get_profiles_by_usernames(&self, usernames: &[String]) -> DbResult<Vec<ProfileRow>> {
        if usernames.is_empty() {
            return Ok(Vec::new());
        }
        let rows = sqlx::query(
            "SELECT p.id, p.username, p.display_name, p.avatar_url, p.bio, p.created_at \
             FROM platform_profiles p WHERE p.username = ANY($1)",
        )
        .bind(usernames)
        .fetch_all(&self.pool)
        .await?;

        rows.into_iter()
            .map(Self::map_profile_light)
            .collect::<DbResult<Vec<_>>>()
    }

    // ── discovery ──────────────────────────────────────────────────────

    /// Who-to-follow: everyone except self and people the viewer already
    /// follows, most-followed first. Pre-aggregated join beats per-row
    /// subqueries in ORDER BY at 100k profiles.
    pub async fn list_who_to_follow(
        &self,
        viewer_id: Uuid,
        limit: i64,
    ) -> DbResult<Vec<ProfileRow>> {
        let rows = sqlx::query(
            "SELECT p.id, p.username, p.display_name, p.avatar_url, p.bio, p.created_at, \
                    COALESCE(fcnt.c, 0) AS followers, \
                    COALESCE(fing.c, 0) AS following, \
                    FALSE AS is_following \
             FROM platform_profiles p \
             LEFT JOIN (SELECT followee_id, COUNT(*) AS c FROM social_follows GROUP BY followee_id) fcnt \
                    ON fcnt.followee_id = p.id \
             LEFT JOIN (SELECT follower_id, COUNT(*) AS c FROM social_follows GROUP BY follower_id) fing \
                    ON fing.follower_id = p.id \
             WHERE p.id <> $1 \
               AND NOT EXISTS ( \
                   SELECT 1 FROM social_follows sf \
                   WHERE sf.follower_id = $1 AND sf.followee_id = p.id \
               ) \
             ORDER BY COALESCE(fcnt.c, 0) DESC, p.created_at DESC \
             LIMIT $2",
        )
        .bind(viewer_id)
        .bind(limit)
        .fetch_all(&self.pool)
        .await?;

        rows.into_iter()
            .map(Self::map_profile_full)
            .collect::<DbResult<Vec<_>>>()
    }

    /// ILIKE search over username + display_name. Leading-wildcard so the
    /// prefix index can't help — acceptable for the explore surface, which
    /// is interactive (type-then-see) and low-QPS.
    pub async fn search_profiles(
        &self,
        query: &str,
        viewer: Option<Uuid>,
        limit: i64,
    ) -> DbResult<Vec<ProfileRow>> {
        let rows = sqlx::query(
            "SELECT p.id, p.username, p.display_name, p.avatar_url, p.bio, p.created_at, \
                    COALESCE(fcnt.c, 0) AS followers, \
                    COALESCE(fing.c, 0) AS following, \
                    ($2::uuid IS NOT NULL AND EXISTS ( \
                        SELECT 1 FROM social_follows sf \
                        WHERE sf.follower_id = $2::uuid AND sf.followee_id = p.id \
                    )) AS is_following \
             FROM platform_profiles p \
             LEFT JOIN (SELECT followee_id, COUNT(*) AS c FROM social_follows GROUP BY followee_id) fcnt \
                    ON fcnt.followee_id = p.id \
             LEFT JOIN (SELECT follower_id, COUNT(*) AS c FROM social_follows GROUP BY follower_id) fing \
                    ON fing.follower_id = p.id \
             WHERE p.username ILIKE '%' || $1 || '%' \
                OR p.display_name ILIKE '%' || $1 || '%' \
             ORDER BY COALESCE(fcnt.c, 0) DESC, p.username ASC \
             LIMIT $3",
        )
        .bind(query)
        .bind(viewer)
        .bind(limit)
        .fetch_all(&self.pool)
        .await?;

        rows.into_iter()
            .map(Self::map_profile_full)
            .collect::<DbResult<Vec<_>>>()
    }

    // ── feed ───────────────────────────────────────────────────────────

    /// One page of the feed. Cursors are opaque to clients:
    ///   NEW → `"<epoch_ms>:<uuid>"`
    ///   HOT → `"<vote_count>:<epoch_ms>:<uuid>"`
    /// Malformed cursors degrade to first-page (no error leak).
    pub async fn get_feed(
        &self,
        cursor: Option<&str>,
        limit: i64,
        author_username: Option<&str>,
        group_slug: Option<&str>,
        channel_slug: Option<&str>,
        viewer: Option<Uuid>,
        sort: FeedSortDb,
    ) -> DbResult<(Vec<PostRow>, bool)> {
        // author filter arrives as a username (text) but the column is a
        // uuid FK — resolve it first so the comparison is uuid = uuid.
        let author_id = match author_username {
            Some(u) => Some(self.profile_id_by_username(u).await?),
            None => None,
        };

        // Scoped private-space feeds need an upfront membership verdict:
        // anonymous (or non-member) viewers of a group/channel feed come
        // back empty before any post SQL runs.
        if let Some(slug) = group_slug {
            let vis = self.space_visible(true, Some(slug), viewer).await?;
            if !vis {
                return Ok((Vec::new(), false));
            }
        }
        if let Some(slug) = channel_slug {
            let vis = self.space_visible(false, Some(slug), viewer).await?;
            if !vis {
                return Ok((Vec::new(), false));
            }
        }

        let rows = match sort {
            FeedSortDb::New => {
                let (c_created, c_id) = decode_cursor_new(cursor);
                sqlx::query(
                    "SELECT p.id, p.author_id, p.body, p.group_slug, p.channel_slug, p.plugin_id, \
                            p.vote_count, p.comment_count, p.created_at, \
                            (v.voter_id IS NOT NULL) AS has_voted \
                     FROM social_posts p \
                     LEFT JOIN social_votes v ON v.post_id = p.id AND v.voter_id = $3::uuid \
                     WHERE ($1::timestamptz IS NULL OR (p.created_at, p.id) < ($1::timestamptz, $2::uuid)) \
                       AND ($4::uuid IS NULL OR p.author_id = $4::uuid) \
                       AND ($5::text IS NULL OR p.group_slug = $5::text) \
                       AND ($7::text IS NULL OR p.channel_slug = $7::text) \
                       AND ($5::text IS NOT NULL OR p.group_slug IS NULL OR NOT EXISTS ( \
                             SELECT 1 FROM social_groups g \
                             WHERE g.slug = p.group_slug AND g.visibility = 'private')) \
                       AND ($7::text IS NOT NULL OR p.channel_slug IS NULL OR NOT EXISTS ( \
                             SELECT 1 FROM social_channels c \
                             WHERE c.slug = p.channel_slug AND c.visibility = 'private')) \
                     ORDER BY p.created_at DESC, p.id DESC \
                     LIMIT $6",
                )
                .bind(c_created)
                .bind(c_id)
                .bind(viewer)
                .bind(author_id)
                .bind(group_slug)
                .bind(limit + 1)
                .bind(channel_slug)
                .fetch_all(&self.pool)
                .await?
            }
            FeedSortDb::Hot => {
                let (c_vote, c_created, c_id) = decode_cursor_hot(cursor);
                sqlx::query(
                    "SELECT p.id, p.author_id, p.body, p.group_slug, p.channel_slug, p.plugin_id, \
                            p.vote_count, p.comment_count, p.created_at, \
                            (v.voter_id IS NOT NULL) AS has_voted \
                     FROM social_posts p \
                     LEFT JOIN social_votes v ON v.post_id = p.id AND v.voter_id = $3::uuid \
                     WHERE ($1::int IS NULL OR (p.vote_count, p.created_at, p.id) \
                              < ($1::int, $2::timestamptz, $4::uuid)) \
                       AND ($5::uuid IS NULL OR p.author_id = $5::uuid) \
                       AND ($6::text IS NULL OR p.group_slug = $6::text) \
                       AND ($8::text IS NULL OR p.channel_slug = $8::text) \
                       AND ($6::text IS NOT NULL OR p.group_slug IS NULL OR NOT EXISTS ( \
                             SELECT 1 FROM social_groups g \
                             WHERE g.slug = p.group_slug AND g.visibility = 'private')) \
                       AND ($8::text IS NOT NULL OR p.channel_slug IS NULL OR NOT EXISTS ( \
                             SELECT 1 FROM social_channels c \
                             WHERE c.slug = p.channel_slug AND c.visibility = 'private')) \
                     ORDER BY p.vote_count DESC, p.created_at DESC, p.id DESC \
                     LIMIT $7",
                )
                .bind(c_vote)
                .bind(c_created)
                .bind(viewer)
                .bind(c_id)
                .bind(author_id)
                .bind(group_slug)
                .bind(limit + 1)
                .bind(channel_slug)
                .fetch_all(&self.pool)
                .await?
            }
        };

        let mut posts: Vec<PostRow> = rows
            .into_iter()
            .map(Self::map_post)
            .collect::<DbResult<Vec<_>>>()?;

        let has_more = posts.len() as i64 > limit;
        if has_more {
            posts.truncate(limit as usize);
        }
        Ok((posts, has_more))
    }

    pub async fn get_post(&self, post_id: &str, viewer: Option<Uuid>) -> DbResult<PostRow> {
        let id = Uuid::parse_str(post_id)
            .map_err(|_| DbError::InvalidId(post_id.to_string()))?;

        let row = sqlx::query(
            "SELECT p.id, p.author_id, p.body, p.group_slug, p.channel_slug, p.plugin_id, \
                    p.vote_count, p.comment_count, p.created_at, \
                    (v.voter_id IS NOT NULL) AS has_voted \
             FROM social_posts p \
             LEFT JOIN social_votes v ON v.post_id = p.id AND v.voter_id = $2::uuid \
             WHERE p.id = $1",
        )
        .bind(id)
        .bind(viewer)
        .fetch_optional(&self.pool)
        .await?
        .ok_or(DbError::NotFound("post"))?;

        let post = Self::map_post(row)?;
        // Private-space gate: posts under private groups/channels read only
        // for members (404 outside — no existence oracle).
        if !self.post_space_visible(post.group_slug.as_deref(), post.channel_slug.as_deref(), viewer).await? {
            return Err(DbError::NotFound("post"));
        }
        Ok(post)
    }

    /// Can `viewer` read content inside these spaces?
    /// - No slugs → public → true.
    /// - Public space (or unknown/legacy slug) → true.
    /// - Private space → only members; anonymous fails closed.
    async fn space_visible(
        &self,
        is_group: bool,
        slug: Option<&str>,
        viewer: Option<Uuid>,
    ) -> DbResult<bool> {
        let Some(slug) = slug else { return Ok(true) };
        if !slug.is_empty() {
            let r = if is_group {
                sqlx::query(
                    "SELECT g.visibility = 'private' AS private, \
                            (SELECT 1 FROM social_group_members m \
                             WHERE m.group_id = g.id AND m.profile_id = $2) IS NOT NULL AS member \
                     FROM social_groups g WHERE g.slug = $1",
                )
                .bind(slug)
            } else {
                sqlx::query(
                    "SELECT c.visibility = 'private' AS private, \
                            (SELECT 1 FROM social_channel_members m \
                             WHERE m.channel_id = c.id AND m.profile_id = $2) IS NOT NULL AS member \
                     FROM social_channels c WHERE c.slug = $1",
                )
                .bind(slug)
            }
            .bind(viewer)
            .fetch_optional(&self.pool)
            .await?;
            let Some(r) = r else { return Ok(true) }; // legacy orphan slugs
            let private: bool = r
                .try_get::<bool, _>("private")
                .map_err(|e| DbError::Decode(e.to_string()))?;
            if !private {
                return Ok(true);
            }
            // `(SELECT 1 ...) IS NOT NULL` always yields a non-null bool.
            return Ok(r
                .try_get::<bool, _>("member")
                .map_err(|e| DbError::Decode(e.to_string()))?);
        }
        Ok(true)
    }

    async fn post_space_visible(
        &self,
        group_slug: Option<&str>,
        channel_slug: Option<&str>,
        viewer: Option<Uuid>,
    ) -> DbResult<bool> {
        if !self.space_visible(true, group_slug, viewer).await? {
            return Ok(false);
        }
        self.space_visible(false, channel_slug, viewer).await
    }

    pub async fn list_comments(
        &self,
        post_id: &str,
        cursor: Option<&str>,
        limit: i64,
        viewer: Option<Uuid>,
    ) -> DbResult<(Vec<CommentRow>, bool)> {
        let pid = Uuid::parse_str(post_id)
            .map_err(|_| DbError::InvalidId(post_id.to_string()))?;
        let (c_created, c_id) = decode_cursor_new(cursor);

        // Comments inherit the post's space privacy: private-space threads
        // read only for members (404-shaped empty list).
        let post_space = sqlx::query("SELECT group_slug, channel_slug FROM social_posts WHERE id = $1")
            .bind(pid)
            .fetch_optional(&self.pool)
            .await?;
        let Some(ps) = post_space else { return Ok((Vec::new(), false)) };
        let g: Option<String> = ps
            .try_get::<Option<String>, _>("group_slug")
            .map_err(|e| DbError::Decode(e.to_string()))?;
        let ch: Option<String> = ps
            .try_get::<Option<String>, _>("channel_slug")
            .map_err(|e| DbError::Decode(e.to_string()))?;
        if g.as_deref().into_iter().chain(ch.as_deref()).any(|s| !s.is_empty()) {
            let vis = self
                .post_space_visible(g.as_deref(), ch.as_deref(), viewer)
                .await?;
            if !vis {
                return Ok((Vec::new(), false));
            }
        }

        let rows = sqlx::query(
            "SELECT c.id, c.post_id, c.author_id, c.body, c.vote_count, c.created_at, \
                    (cv.voter_id IS NOT NULL) AS has_voted \
             FROM social_comments c \
             LEFT JOIN social_comment_votes cv \
                    ON cv.comment_id = c.id AND cv.voter_id = $4::uuid \
             WHERE c.post_id = $1 \
               AND ($2::timestamptz IS NULL OR (c.created_at, c.id) > ($2::timestamptz, $3::uuid)) \
             ORDER BY c.created_at ASC, c.id ASC \
             LIMIT $5",
        )
        .bind(pid)
        .bind(c_created)
        .bind(c_id)
        .bind(viewer)
        .bind(limit + 1)
        .fetch_all(&self.pool)
        .await?;

        let mut comments: Vec<CommentRow> = rows
            .into_iter()
            .map(Self::map_comment)
            .collect::<DbResult<Vec<_>>>()?;

        let has_more = comments.len() as i64 > limit;
        if has_more {
            comments.truncate(limit as usize);
        }
        Ok((comments, has_more))
    }

    // ── helpers ────────────────────────────────────────────────────────

    /// Strict: missing author is an error (empty profile page → 404).
    async fn profile_id_by_username(&self, username: &str) -> DbResult<Uuid> {
        let row = sqlx::query("SELECT id FROM platform_profiles WHERE username = $1")
            .bind(username)
            .fetch_optional(&self.pool)
            .await?
            .ok_or(DbError::NotFound("profile"))?;
        Ok(row.get("id"))
    }

    /// Lenient: a missing viewer just means "anonymous" (has_voted=false,
    /// is_following=false) — never an error, so a spoofed/bogus
    /// viewer_username degrades instead of 404-ing the whole request.
    pub async fn profile_id_by_username_opt(&self, username: &str) -> DbResult<Option<Uuid>> {
        if username.is_empty() {
            return Ok(None);
        }
        let row = sqlx::query("SELECT id FROM platform_profiles WHERE username = $1")
            .bind(username)
            .fetch_optional(&self.pool)
            .await?;
        Ok(row.map(|r| r.get("id")))
    }

    /// Authenticated-user id (JWT `userId` claim = users.id) → profile id.
    /// The JWT subject is a USERS row, but every DM/feed read keys on
    /// PLATFORM_PROFILES.id — failing to map this would both (a) 404 every
    /// authenticated viewer check and (b) silently return EMPTY inboxes
    /// (users.id never matches social_messages.sender_id).
    pub async fn profile_id_by_user_id(&self, user_id: Uuid) -> DbResult<Option<Uuid>> {
        let row = sqlx::query("SELECT id FROM platform_profiles WHERE user_id = $1 LIMIT 1")
            .bind(user_id)
            .fetch_optional(&self.pool)
            .await?;
        Ok(row.map(|r| r.get("id")))
    }

    fn map_profile_full(row: sqlx::postgres::PgRow) -> DbResult<ProfileRow> {
        Ok(ProfileRow {
            id: col::<Uuid>(&row, "id")?.to_string(),
            username: col(&row, "username")?,
            display_name: col(&row, "display_name")?,
            avatar_url: col(&row, "avatar_url")?,
            bio: col(&row, "bio")?,
            created_at: col(&row, "created_at")?,
            followers: col(&row, "followers")?,
            following: col(&row, "following")?,
            is_following: col(&row, "is_following")?,
        })
    }

    fn map_profile_light(row: sqlx::postgres::PgRow) -> DbResult<ProfileRow> {
        Ok(ProfileRow {
            id: col::<Uuid>(&row, "id")?.to_string(),
            username: col(&row, "username")?,
            display_name: col(&row, "display_name")?,
            avatar_url: col(&row, "avatar_url")?,
            bio: col(&row, "bio")?,
            created_at: col(&row, "created_at")?,
            followers: 0,
            following: 0,
            is_following: false,
        })
    }

    fn map_post(row: sqlx::postgres::PgRow) -> DbResult<PostRow> {
        Ok(PostRow {
            id: col::<Uuid>(&row, "id")?.to_string(),
            author_id: col::<Uuid>(&row, "author_id")?.to_string(),
            body: col(&row, "body")?,
            group_slug: col(&row, "group_slug")?,
            channel_slug: col(&row, "channel_slug")?,
            plugin_id: col(&row, "plugin_id")?,
            vote_count: col(&row, "vote_count")?,
            comment_count: col(&row, "comment_count")?,
            has_voted: col(&row, "has_voted")?,
            created_at: col(&row, "created_at")?,
        })
    }

    fn map_comment(row: sqlx::postgres::PgRow) -> DbResult<CommentRow> {
        Ok(CommentRow {
            id: col::<Uuid>(&row, "id")?.to_string(),
            post_id: col::<Uuid>(&row, "post_id")?.to_string(),
            author_id: col::<Uuid>(&row, "author_id")?.to_string(),
            body: col(&row, "body")?,
            vote_count: col(&row, "vote_count")?,
            has_voted: col(&row, "has_voted")?,
            created_at: col(&row, "created_at")?,
        })
    }

    // ── direct messages (realtime write path) ────────────────────────
    //
    // The realtime service owns DM writes end-to-end (persist → outbox →
    // fan-out) so chat never queues behind the Node event loop. The BFF
    // REST send path writes the same table with the same idempotency
    // contract — both sides are safe to run concurrently.

    fn map_message(row: sqlx::postgres::PgRow) -> DbResult<MessageRow> {
        Ok(MessageRow {
            id: col::<Uuid>(&row, "id")?.to_string(),
            sender_id: col::<Uuid>(&row, "sender_id")?.to_string(),
            sender_username: col(&row, "sender_username")?,
            recipient_id: col::<Uuid>(&row, "recipient_id")?.to_string(),
            recipient_username: col(&row, "recipient_username")?,
            body: col(&row, "body")?,
            client_id: col(&row, "client_id")?,
            url: col(&row, "url")?,
            thumb_url: col(&row, "thumb_url")?,
            spoiler: col(&row, "spoiler")?,
            edited: col::<Option<DateTime<Utc>>>(&row, "edited_at")?.is_some(),
            duration_ms: col::<Option<i32>>(&row, "duration_ms")?.unwrap_or(0) as i64,
            created_at: col(&row, "created_at")?,
        })
    }

    const MESSAGE_COLS: &'static str = "m.id, m.sender_id, s.username AS sender_username, \
        m.recipient_id, r.username AS recipient_username, m.body, m.client_id, \
        m.url, m.thumb_url, m.spoiler, m.edited_at, m.duration_ms, m.created_at \
        FROM social_messages m \
        JOIN platform_profiles s ON s.id = m.sender_id \
        JOIN platform_profiles r ON r.id = m.recipient_id";

    /// Strict profile id lookup for the realtime path (unknown recipient → 404).
    pub async fn dm_profile_id(&self, username: &str) -> DbResult<Uuid> {
        self.profile_id_by_username(username).await
    }

    /// Idempotent insert. Same (sender, client_id) → returns the ORIGINAL
    /// row with `deduped = true` (partial unique index
    /// social_messages_sender_client_uq). No client_id → plain insert.
    /// Callers must enforce body length (1-2000) and no-self beforehand.
    pub async fn send_message(
        &self,
        sender: Uuid,
        recipient: Uuid,
        body: &str,
        client_id: Option<&str>,
        duration_ms: i64,
    ) -> DbResult<(MessageRow, bool)> {
        let duration = duration_ms.clamp(0, 900_000);
        if let Some(cid) = client_id {
            let inserted: Option<Uuid> = sqlx::query_scalar(
                "INSERT INTO social_messages (sender_id, recipient_id, body, client_id, duration_ms) \
                 VALUES ($1, $2, $3, $4, $5) \
                 ON CONFLICT (sender_id, client_id) WHERE client_id IS NOT NULL \
                 DO NOTHING RETURNING id",
            )
            .bind(sender)
            .bind(recipient)
            .bind(body)
            .bind(cid)
            .bind(duration as i32)
            .fetch_optional(&self.pool)
            .await?;
            if let Some(id) = inserted {
                return Ok((self.get_message(id).await?, false));
            }
            // Conflict → fetch the winner by the idempotency key.
            let row = sqlx::query(&format!(
                "SELECT {} WHERE m.sender_id = $1 AND m.client_id = $2",
                Self::MESSAGE_COLS
            ))
            .bind(sender)
            .bind(cid)
            .fetch_one(&self.pool)
            .await?;
            return Ok((Self::map_message(row)?, true));
        }
        let id: Uuid = sqlx::query_scalar(
            "INSERT INTO social_messages (sender_id, recipient_id, body, duration_ms) \
             VALUES ($1, $2, $3, $4) RETURNING id",
        )
        .bind(sender)
        .bind(recipient)
        .bind(body)
        .bind(duration as i32)
        .fetch_one(&self.pool)
        .await?;
        Ok((self.get_message(id).await?, false))
    }

    async fn get_message(&self, id: Uuid) -> DbResult<MessageRow> {
        let row = sqlx::query(&format!("SELECT {} WHERE m.id = $1", Self::MESSAGE_COLS))
            .bind(id)
            .fetch_optional(&self.pool)
            .await?
            .ok_or(DbError::NotFound("message"))?;
        Self::map_message(row)
    }

    /// Replay window after a reconnect: everything in the pair newer than
    /// `after` (by (created_at, id)), oldest-first, bounded. `after = None`
    /// → latest `limit` (same as a fresh history page).
    pub async fn thread_after(
        &self,
        a: Uuid,
        b: Uuid,
        after: Option<Uuid>,
        limit: i64,
    ) -> DbResult<Vec<MessageRow>> {
        let limit = limit.clamp(1, 100);
        let rows = if let Some(after_id) = after {
            sqlx::query(&format!(
                "SELECT {} WHERE ((m.sender_id = $1 AND m.recipient_id = $2) \
                 OR (m.sender_id = $2 AND m.recipient_id = $1)) \
                 AND (m.created_at, m.id) > ((SELECT created_at FROM social_messages WHERE id = $3), $3) \
                 ORDER BY m.created_at ASC, m.id ASC LIMIT $4",
                Self::MESSAGE_COLS
            ))
            .bind(a)
            .bind(b)
            .bind(after_id)
            .bind(limit)
            .fetch_all(&self.pool)
            .await?
        } else {
            sqlx::query(&format!(
                "SELECT {} WHERE ((m.sender_id = $1 AND m.recipient_id = $2) \
                 OR (m.sender_id = $2 AND m.recipient_id = $1)) \
                 ORDER BY m.created_at DESC, m.id DESC LIMIT $3",
                Self::MESSAGE_COLS
            ))
            .bind(a)
            .bind(b)
            .bind(limit)
            .fetch_all(&self.pool)
            .await?
        };
        let mut out = rows
            .into_iter()
            .map(Self::map_message)
            .collect::<DbResult<Vec<_>>>()?;
        if after.is_none() {
            out.reverse(); // newest-first fetch → oldest-first for the client
        }
        Ok(out)
    }

    /// Backward paging for HistoryReq: page ending before `before`
    /// (exclusive), oldest-first + has_more. `before = None` → latest page.
    pub async fn thread_page_before(
        &self,
        a: Uuid,
        b: Uuid,
        before: Option<Uuid>,
        limit: i64,
    ) -> DbResult<(Vec<MessageRow>, bool)> {
        let limit = limit.clamp(1, 100);
        let rows = if let Some(before_id) = before {
            sqlx::query(&format!(
                "SELECT {} WHERE ((m.sender_id = $1 AND m.recipient_id = $2) \
                 OR (m.sender_id = $2 AND m.recipient_id = $1)) \
                 AND (m.created_at, m.id) < ((SELECT created_at FROM social_messages WHERE id = $3), $3) \
                 ORDER BY m.created_at DESC, m.id DESC LIMIT $4",
                Self::MESSAGE_COLS
            ))
            .bind(a)
            .bind(b)
            .bind(before_id)
            .bind(limit + 1)
            .fetch_all(&self.pool)
            .await?
        } else {
            sqlx::query(&format!(
                "SELECT {} WHERE ((m.sender_id = $1 AND m.recipient_id = $2) \
                 OR (m.sender_id = $2 AND m.recipient_id = $1)) \
                 ORDER BY m.created_at DESC, m.id DESC LIMIT $3",
                Self::MESSAGE_COLS
            ))
            .bind(a)
            .bind(b)
            .bind(limit + 1)
            .fetch_all(&self.pool)
            .await?
        };
        let mut out = rows
            .into_iter()
            .map(Self::map_message)
            .collect::<DbResult<Vec<_>>>()?;
        let has_more = out.len() as i64 > limit;
        if has_more {
            out.truncate(limit as usize);
        }
        out.reverse();
        Ok((out, has_more))
    }

    /// Mark inbound (sender → recipient) as read. Returns newest covered id.
    pub async fn mark_thread_read(
        &self,
        sender: Uuid,
        recipient: Uuid,
    ) -> DbResult<Option<Uuid>> {
        // UPDATE has no ORDER BY/LIMIT in Postgres — the CTE marks every
        // unread row, the outer query picks the newest covered id.
        let id: Option<Uuid> = sqlx::query_scalar(
            "WITH marked AS ( \
               UPDATE social_messages SET read_at = NOW() \
               WHERE sender_id = $1 AND recipient_id = $2 AND read_at IS NULL \
               RETURNING id, created_at \
             ) SELECT id FROM marked ORDER BY created_at DESC, id DESC LIMIT 1",
        )
        .bind(sender)
        .bind(recipient)
        .fetch_optional(&self.pool)
        .await?
        .flatten();
        Ok(id)
    }

    /// Total unread inbound for the Connected frame badge.
    pub async fn unread_total(&self, recipient: Uuid) -> DbResult<i64> {
        let n: i64 = sqlx::query_scalar(
            "SELECT COUNT(*) FROM social_messages \
             WHERE recipient_id = $1 AND read_at IS NULL",
        )
        .bind(recipient)
        .fetch_one(&self.pool)
        .await?;
        Ok(n)
    }

    /// Last-seen breadcrumb (Telegram parity). Written on every WS connect,
    /// heartbeat and the offline transition; the privacy policy is applied
    /// on read (BFF `GET /profiles/:username` → `lastSeenPolicy`).
    pub async fn touch_last_seen(&self, id: Uuid) -> DbResult<()> {
        sqlx::query("UPDATE platform_profiles SET last_seen_at = now() WHERE id = $1")
            .bind(id)
            .execute(&self.pool)
            .await
            .map_err(|e| DbError::Decode(e.to_string()))
            .map(|_| ())
    }

    /// Recipient-wide replay fallback: everything inbound to `recipient`
    /// newer than `after` (by (created_at, id)), oldest-first, bounded.
    /// Used when `after` aged out of the 200-entry Redis outbox.
    pub async fn inbox_after(
        &self,
        recipient: Uuid,
        after: Uuid,
        limit: i64,
    ) -> DbResult<Vec<MessageRow>> {
        let limit = limit.clamp(1, 100);
        let rows = sqlx::query(&format!(
            "SELECT {} WHERE m.recipient_id = $1 \
             AND (m.created_at, m.id) > ((SELECT created_at FROM social_messages WHERE id = $2), $2) \
             ORDER BY m.created_at ASC, m.id ASC LIMIT $3",
            Self::MESSAGE_COLS
        ))
        .bind(recipient)
        .bind(after)
        .bind(limit)
        .fetch_all(&self.pool)
        .await?;
        rows.into_iter()
            .map(Self::map_message)
            .collect::<DbResult<Vec<_>>>()
    }

    // ── REST poll fallback (highest-frequency social reads) ──────────
    //
    // The 10s thread poll and the inbox poll bypass the Node pool entirely:
    // one indexed query each on the direct Rust pool, so chat polling never
    // queues behind checkout/payment writes on PgBouncer. Mark-read stays a
    // BFF write (same tx discipline as the vote toggles).

    fn map_thread(row: sqlx::postgres::PgRow) -> DbResult<ThreadMsg> {
        Ok(ThreadMsg {
            id: col::<Uuid>(&row, "id")?.to_string(),
            sender_id: col::<Uuid>(&row, "sender_id")?.to_string(),
            body: col(&row, "body")?,
            url: col(&row, "url")?,
            thumb_url: col(&row, "thumb_url")?,
            spoiler: col(&row, "spoiler")?,
            edited: col::<Option<DateTime<Utc>>>(&row, "edited_at")?.is_some(),
            duration_ms: col::<Option<i32>>(&row, "duration_ms")?.unwrap_or(0) as i64,
            created_at: col(&row, "created_at")?,
            read_at: col(&row, "read_at")?,
            client_id: col(&row, "client_id")?,
            reactions: Vec::new(),
        })
    }

    /// Thread page, newest-first + has_more, with reaction summaries
    /// resolved for `viewer`. Aggregates ride ONE GROUP BY per page
    /// (never N+1). `None` viewer → empty summaries.
    pub async fn thread_page_with_reactions(
        &self,
        a: Uuid,
        b: Uuid,
        viewer: Option<Uuid>,
        before: Option<&str>,
        limit: i64,
    ) -> DbResult<(Vec<ThreadMsg>, bool)> {
        self.thread_page_as(a, b, before, limit, viewer).await
    }

    async fn thread_page_as(
        &self,
        a: Uuid,
        b: Uuid,
        before: Option<&str>,
        limit: i64,
        viewer: Option<Uuid>,
    ) -> DbResult<(Vec<ThreadMsg>, bool)> {
        let limit = limit.clamp(1, 100);
        let before_dt: Option<DateTime<Utc>> = before
            .filter(|s| !s.is_empty())
            .and_then(|s| s.parse::<DateTime<Utc>>().ok());
        let rows = sqlx::query(
            "SELECT m.id, m.sender_id, m.body, m.url, m.thumb_url, m.spoiler, \
                    m.edited_at, m.duration_ms, m.created_at, m.read_at, m.client_id \
             FROM social_messages m \
             WHERE ((m.sender_id = $1 AND m.recipient_id = $2) \
                OR (m.sender_id = $2 AND m.recipient_id = $1)) \
               AND ($3::timestamptz IS NULL OR m.created_at < $3::timestamptz) \
             ORDER BY m.created_at DESC, m.id DESC LIMIT $4",
        )
        .bind(a)
        .bind(b)
        .bind(before_dt)
        .bind(limit + 1)
        .fetch_all(&self.pool)
        .await?;
        let mut out = rows
            .into_iter()
            .map(Self::map_thread)
            .collect::<DbResult<Vec<_>>>()?;
        let has_more = out.len() as i64 > limit;
        if has_more {
            out.truncate(limit as usize);
        }
        // One aggregate for the whole page (never N+1): counts per
        // (message, emoji) + the viewer's chosen flag in the same row.
        if !out.is_empty() {
            let ids: Vec<Uuid> = out
                .iter()
                .filter_map(|m| Uuid::parse_str(&m.id).ok())
                .collect();
            let agg = sqlx::query(
                "SELECT r.message_id, r.emoji, COUNT(*) AS n, \
                        BOOL_OR(r.profile_id = $2::uuid) AS chosen \
                 FROM social_message_reactions r \
                 WHERE r.message_id = ANY($1) \
                 GROUP BY r.message_id, r.emoji",
            )
            .bind(&ids)
            .bind(viewer)
            .fetch_all(&self.pool)
            .await?;
            let mut by_msg: std::collections::HashMap<String, Vec<MsgReaction>> =
                std::collections::HashMap::new();
            for row in agg {
                let mid: Uuid = row.get("message_id");
                let entry = by_msg.entry(mid.to_string()).or_default();
                entry.push(MsgReaction {
                    emoji: row.get("emoji"),
                    count: row.get::<i64, _>("n"),
                    chosen: row.get::<bool, _>("chosen"),
                });
            }
            for m in out.iter_mut() {
                if let Some(list) = by_msg.remove(&m.id) {
                    m.reactions = list;
                }
            }
        }
        Ok((out, has_more))
    }

    /// Toggle one emoji reaction. The message MUST belong to the
    /// (viewer, partner) pair — otherwise NotFound (no cross-thread oracle).
    /// Returns (summary for the message, reacted?).
    pub async fn react_toggle(
        &self,
        viewer: Uuid,
        partner: Uuid,
        message_id: Uuid,
        emoji: &str,
    ) -> DbResult<(Vec<MsgReaction>, bool)> {
        if !valid_reaction_emoji(emoji) {
            return Err(DbError::InvalidId("bad emoji".into()));
        }
        let scope: Option<Uuid> = sqlx::query_scalar(
            "SELECT id FROM social_messages \
             WHERE id = $1 AND ((sender_id = $2 AND recipient_id = $3) \
                             OR (sender_id = $3 AND recipient_id = $2))",
        )
        .bind(message_id)
        .bind(viewer)
        .bind(partner)
        .fetch_optional(&self.pool)
        .await?
        .flatten();
        if scope.is_none() {
            return Err(DbError::NotFound("message"));
        }
        let deleted: u64 = sqlx::query(
            "DELETE FROM social_message_reactions \
             WHERE message_id = $1 AND profile_id = $2 AND emoji = $3",
        )
        .bind(message_id)
        .bind(viewer)
        .bind(emoji)
        .execute(&self.pool)
        .await?
        .rows_affected();
        let reacted = if deleted == 0 {
            sqlx::query(
                "INSERT INTO social_message_reactions (message_id, profile_id, emoji) \
                 VALUES ($1, $2, $3) ON CONFLICT DO NOTHING",
            )
            .bind(message_id)
            .bind(viewer)
            .bind(emoji)
            .execute(&self.pool)
            .await?;
            true
        } else {
            false
        };
        Ok((self.reaction_summary(message_id, viewer).await?, reacted))
    }

    /// Full per-message summary (counts + viewer chosen), emoji-sorted for
    /// stable wire output.
    pub async fn reaction_summary(
        &self,
        message_id: Uuid,
        viewer: Uuid,
    ) -> DbResult<Vec<MsgReaction>> {
        let rows = sqlx::query(
            "SELECT r.emoji, COUNT(*) AS n, \
                    BOOL_OR(r.profile_id = $2) AS chosen \
             FROM social_message_reactions r \
             WHERE r.message_id = $1 \
             GROUP BY r.emoji ORDER BY r.emoji",
        )
        .bind(message_id)
        .bind(viewer)
        .fetch_all(&self.pool)
        .await?;
        rows.into_iter()
            .map(|row| {
                Ok(MsgReaction {
                    emoji: row.get("emoji"),
                    count: row.get::<i64, _>("n"),
                    chosen: row.get::<bool, _>("chosen"),
                })
            })
            .collect::<DbResult<Vec<_>>>()
    }

    /// Inbox: last message per partner + unread counts. Byte-equivalent to
    /// the BFF's DISTINCT ON query (BFF keeps its mapper + cache + sort).
    pub async fn inbox(&self, viewer: Uuid) -> DbResult<Vec<InboxRow>> {
        let rows = sqlx::query(
            "WITH pair AS ( \
               SELECT m.*, \
                 CASE WHEN m.sender_id = $1 THEN m.recipient_id ELSE m.sender_id END AS partner_id \
               FROM social_messages m \
               WHERE m.sender_id = $1 OR m.recipient_id = $1 \
             ) \
             SELECT DISTINCT ON (p.partner_id) \
               p.partner_id, prof.username, prof.display_name, prof.avatar_url, \
               p.body AS last_body, p.created_at AS last_at, \
               (p.sender_id = $1) AS last_mine, p.read_at AS last_read, \
               (SELECT COUNT(*) FROM social_messages u \
                WHERE u.sender_id = p.partner_id AND u.recipient_id = $1 \
                  AND u.read_at IS NULL) AS unread_count \
             FROM pair p \
             JOIN platform_profiles prof ON prof.id = p.partner_id \
             ORDER BY p.partner_id, p.created_at DESC LIMIT 50",
        )
        .bind(viewer)
        .fetch_all(&self.pool)
        .await?;
        rows.into_iter()
            .map(|row| {
                Ok(InboxRow {
                    partner_id: col::<Uuid>(&row, "partner_id")?.to_string(),
                    username: col(&row, "username")?,
                    display_name: col(&row, "display_name")?,
                    avatar_url: col(&row, "avatar_url")?,
                    last_body: col(&row, "last_body")?,
                    last_at: col(&row, "last_at")?,
                    last_mine: col(&row, "last_mine")?,
                    last_read: col(&row, "last_read")?,
                    unread_count: col(&row, "unread_count")?,
                })
            })
            .collect::<DbResult<Vec<_>>>()
    }

    // ── stories ──────────────────────────────────────────────────────
    fn map_story(row: sqlx::postgres::PgRow) -> DbResult<StoryRow> {
        Ok(StoryRow {
            id: col::<Uuid>(&row, "id")?.to_string(),
            author_id: col::<Uuid>(&row, "author_id")?.to_string(),
            author_username: col(&row, "author_username")?,
            author_display_name: col(&row, "author_display_name")?,
            author_avatar_url: col(&row, "author_avatar_url")?,
            body: col(&row, "body")?,
            duration_ms: col(&row, "duration_ms")?,
            seen: col(&row, "seen")?,
            view_count: col(&row, "view_count")?,
            created_at: col(&row, "created_at")?,
            expires_at: col(&row, "expires_at")?,
        })
    }

    /// Live stories, newest-first. `author = Some` → that author's tray
    /// (public, viewer only drives `seen`). `None` → follow-graph tray:
    /// self + followed users. Anonymous (`viewer = None`) with no author →
    /// empty (no follow graph to read). Expiry is a hard filter here; the
    /// hourly BFF cron reaps the corpses.
    pub async fn list_stories(
        &self,
        viewer: Option<Uuid>,
        author: Option<&str>,
        limit: i64,
    ) -> DbResult<Vec<StoryRow>> {
        let limit = limit.clamp(1, 100);
        let author_id = match author {
            Some(u) if !u.is_empty() => Some(self.profile_id_by_username(u).await?),
            _ => None,
        };
        let rows = sqlx::query(
            "SELECT s.id, s.author_id, pa.username AS author_username, \
                    pa.display_name AS author_display_name, \
                    pa.avatar_url AS author_avatar_url, \
                    s.body, s.duration_ms, s.created_at, s.expires_at, \
                    ($1::uuid IS NOT NULL AND EXISTS ( \
                        SELECT 1 FROM social_story_views v \
                        WHERE v.story_id = s.id AND v.viewer_id = $1::uuid \
                    )) AS seen, \
                    (SELECT COUNT(*) FROM social_story_views v \
                     WHERE v.story_id = s.id) AS view_count \
             FROM social_stories s \
             JOIN platform_profiles pa ON pa.id = s.author_id \
             WHERE s.expires_at > NOW() \
               AND ($2::uuid IS NULL OR s.author_id = $2::uuid) \
               AND ($2::uuid IS NOT NULL OR $1::uuid IS NULL OR s.author_id = $1::uuid \
                    OR EXISTS (SELECT 1 FROM social_follows f \
                               WHERE f.follower_id = $1::uuid AND f.followee_id = s.author_id)) \
               AND NOT ($2::uuid IS NULL AND $1::uuid IS NULL) \
             ORDER BY s.created_at DESC LIMIT $3",
        )
        .bind(viewer)
        .bind(author_id)
        .bind(limit)
        .fetch_all(&self.pool)
        .await?;
        rows.into_iter()
            .map(Self::map_story)
            .collect::<DbResult<Vec<_>>>()
    }
}

// ── cursor codec ────────────────────────────────────────────────────────
// Opaque to clients. We only ever compare, never trust, so a malformed
// cursor degrades to first-page (no error leak).

fn decode_cursor_new(cursor: Option<&str>) -> (Option<DateTime<Utc>>, Option<Uuid>) {
    let Some(c) = cursor else {
        return (None, None);
    };
    let Some((millis, id)) = c.split_once(':') else {
        return (None, None);
    };
    let (Ok(ms), Ok(uuid)) = (millis.parse::<i64>(), Uuid::parse_str(id)) else {
        return (None, None);
    };
    (DateTime::from_timestamp_millis(ms), Some(uuid))
}

fn decode_cursor_hot(
    cursor: Option<&str>,
) -> (Option<i32>, Option<DateTime<Utc>>, Option<Uuid>) {
    let Some(c) = cursor else {
        return (None, None, None);
    };
    let Some((vote, rest)) = c.split_once(':') else {
        return (None, None, None);
    };
    let Some((millis, id)) = rest.split_once(':') else {
        return (None, None, None);
    };
    let (Ok(vc), Ok(ms), Ok(uuid)) = (
        vote.parse::<i32>(),
        millis.parse::<i64>(),
        Uuid::parse_str(id),
    ) else {
        return (None, None, None);
    };
    (Some(vc), DateTime::from_timestamp_millis(ms), Some(uuid))
}

// ── Room chats (group / channel threads) ────────────────────────────────

#[derive(Debug, Clone)]
pub struct RoomMessageRow {
    pub id: String,
    pub room: String,
    pub sender_id: String,
    pub sender_username: String,
    pub body: String,
    pub client_id: Option<String>,
    pub url: Option<String>,
    pub thumb_url: Option<String>,
    pub spoiler: bool,
    pub edited: bool,
    pub duration_ms: i64,
    pub created_at: DateTime<Utc>,
}

/// Resolve + authorize a room reference ("g:{slug}" | "c:{slug}").
/// Membership gate for reading/posting; `posting` on a channel requires
/// owner/admin (Telegram broadcast model). Returns member profile ids so
/// the caller fans one Msg to each member's socket + outbox.
#[derive(Debug, Clone)]
pub struct RoomInfo {
    pub kind: String, // "group" | "channel"
    pub slug: String,
    pub members: Vec<Uuid>,
}

impl Db {
    pub async fn room_member_ids(&self, room: &str) -> DbResult<Vec<Uuid>> {
        let Some((kind, slug)) = parse_room_ref(room) else {
            return Err(DbError::InvalidId("bad room".into()));
        };
        match kind {
            'g' => {
                let rows: Vec<Uuid> = sqlx::query_scalar(
                    "SELECT gm.profile_id::uuid FROM social_group_members gm \
                     JOIN social_groups g ON g.id = gm.group_id \
                     WHERE g.slug = $1",
                )
                .bind(slug)
                .fetch_all(&self.pool)
                .await?;
                Ok(rows)
            }
            'r' => {
                // Discussion room: members = parent group's members.
                Uuid::parse_str(slug).map_err(|_| DbError::InvalidId("bad room".into()))?;
                let rows: Vec<Uuid> = sqlx::query_scalar(
                    "SELECT gm.profile_id::uuid FROM social_group_members gm \
                     JOIN social_group_rooms gr ON gr.group_id = gm.group_id \
                     WHERE gr.id = $1",
                )
                .bind(Uuid::parse_str(slug).unwrap())
                .fetch_all(&self.pool)
                .await?;
                Ok(rows)
            }
            _ => {
                let rows: Vec<Uuid> = sqlx::query_scalar(
                    "SELECT cm.profile_id::uuid FROM social_channel_members cm \
                     JOIN social_channels c ON c.id = cm.channel_id \
                     WHERE c.slug = $1",
                )
                .bind(slug)
                .fetch_all(&self.pool)
                .await?;
                Ok(rows)
            }
        }
    }

    /// Membership + broadcast-role gate. `Allowed` false → caller answers 403.
    pub async fn room_resolve(
        &self,
        room: &str,
        viewer: Uuid,
        posting: bool,
    ) -> DbResult<RoomInfo> {
        let members = self.room_member_ids(room).await?;
        if members.is_empty() {
            return Err(DbError::NotFound("room"));
        }
        let is_member = members.contains(&viewer);
        if !is_member {
            return Err(DbError::InvalidId("not a member".into()));
        }
        if posting {
            if let Some(('c', slug)) = parse_room_ref(room) {
                let admin: Option<String> = sqlx::query_scalar(
                    "SELECT cm.role FROM social_channel_members cm \
                     JOIN social_channels c ON c.id = cm.channel_id \
                     WHERE c.slug = $1 AND cm.profile_id = $2",
                )
                .bind(slug)
                .bind(viewer)
                .fetch_optional(&self.pool)
                .await?;
                match admin.as_deref() {
                    Some("owner") | Some("admin") => {}
                    _ => return Err(DbError::InvalidId("broadcast only".into())),
                }
            }
            // Groups + discussion rooms: every member may post.
        }
        let (kind, slug) = parse_room_ref(room).ok_or(DbError::InvalidId("bad room".into()))?;
        let kind_name = match kind {
            'g' => "group",
            'r' => "room",
            _ => "channel",
        };
        Ok(RoomInfo {
            kind: kind_name.into(),
            slug: slug.into(),
            members,
        })
    }

    const ROOM_COLS: &'static str = "m.id, m.room, m.sender_id, s.username AS sender_username, \
        m.body, m.client_id, m.url, m.thumb_url, m.spoiler, m.edited_at, m.duration_ms, m.created_at \
        FROM social_room_messages m \
        JOIN platform_profiles s ON s.id = m.sender_id";

    fn map_room_message(row: sqlx::postgres::PgRow) -> DbResult<RoomMessageRow> {
        fn col(row: &sqlx::postgres::PgRow, name: &str) -> Option<String> {
            row.try_get::<Option<String>, _>(name).ok().flatten()
        }
        Ok(RoomMessageRow {
            id: row.try_get::<Uuid, _>("id").map_err(|e| DbError::Decode(e.to_string()))?.to_string(),
            room: col(&row, "room").ok_or_else(|| DbError::Decode("room".into()))?,
            sender_id: row
                .try_get::<Uuid, _>("sender_id")
                .map_err(|e| DbError::Decode(e.to_string()))?
                .to_string(),
            sender_username: col(&row, "sender_username")
                .ok_or_else(|| DbError::Decode("sender_username".into()))?,
            body: col(&row, "body").ok_or_else(|| DbError::Decode("body".into()))?,
            client_id: col(&row, "client_id"),
            url: col(&row, "url"),
            thumb_url: col(&row, "thumb_url"),
            spoiler: row
                .try_get::<bool, _>("spoiler")
                .map_err(|e| DbError::Decode(e.to_string()))?,
            edited: row
                .try_get::<Option<DateTime<Utc>>, _>("edited_at")
                .map_err(|e| DbError::Decode(e.to_string()))?
                .is_some(),
            duration_ms: row
                .try_get::<Option<i32>, _>("duration_ms")
                .map_err(|e| DbError::Decode(e.to_string()))?
                .unwrap_or(0) as i64,
            created_at: row
                .try_get::<DateTime<Utc>, _>("created_at")
                .map_err(|e| DbError::Decode(e.to_string()))?,
        })
    }

    /// Idempotent room send: same (room, sender, client_id) → original row
    /// + deduped flag (social_room_messages_sender_client_uq). Body length
    /// is enforced by callers (1-2000, same rule as DM).
    pub async fn send_room_message(
        &self,
        sender: Uuid,
        room: &str,
        body: &str,
        client_id: Option<&str>,
        duration_ms: i64,
    ) -> DbResult<(RoomMessageRow, bool)> {
        let duration = duration_ms.clamp(0, 900_000);
        if let Some(cid) = client_id {
            let inserted: Option<Uuid> = sqlx::query_scalar(
                "INSERT INTO social_room_messages (room, sender_id, body, client_id, duration_ms) \
                 VALUES ($1, $2, $3, $4, $5) \
                 ON CONFLICT (room, sender_id, client_id) WHERE client_id IS NOT NULL \
                 DO NOTHING RETURNING id",
            )
            .bind(room)
            .bind(sender)
            .bind(body)
            .bind(cid)
            .bind(duration as i32)
            .fetch_optional(&self.pool)
            .await?;
            if let Some(id) = inserted {
                return Ok((self.get_room_message(id).await?, false));
            }
            let row = sqlx::query(&format!(
                "SELECT {} WHERE m.room = $1 AND m.sender_id = $2 AND m.client_id = $3",
                Self::ROOM_COLS
            ))
            .bind(room)
            .bind(sender)
            .bind(cid)
            .fetch_one(&self.pool)
            .await?;
            return Ok((Self::map_room_message(row)?, true));
        }
        let id: Uuid = sqlx::query_scalar(
            "INSERT INTO social_room_messages (room, sender_id, body, duration_ms) \
             VALUES ($1, $2, $3, $4) RETURNING id",
        )
        .bind(room)
        .bind(sender)
        .bind(body)
        .bind(duration as i32)
        .fetch_one(&self.pool)
        .await?;
        Ok((self.get_room_message(id).await?, false))
    }

    async fn get_room_message(&self, id: Uuid) -> DbResult<RoomMessageRow> {
        let row = sqlx::query(&format!("SELECT {} WHERE m.id = $1", Self::ROOM_COLS))
            .bind(id)
            .fetch_optional(&self.pool)
            .await?
            .ok_or(DbError::NotFound("message"))?;
        Self::map_room_message(row)
    }

    /// Room thread page (newest-`limit`, before-paged). Viewer drives the
    /// `chosen` flag in the reactions aggregate only.
    pub async fn room_page_with_reactions(
        &self,
        room: &str,
        viewer: Uuid,
        before: Option<&str>,
        limit: i64,
    ) -> DbResult<(Vec<RoomMsg>, bool)> {
        let limit = limit.clamp(1, 100);
        let before_dt: Option<DateTime<Utc>> = before
            .filter(|s| !s.is_empty())
            .and_then(|s| s.parse::<DateTime<Utc>>().ok());
        let rows = sqlx::query(
            "SELECT m.id, m.room, m.sender_id, m.body, m.url, m.thumb_url, \
                    m.spoiler, m.edited_at, m.duration_ms, m.created_at, m.client_id \
             FROM social_room_messages m \
             WHERE m.room = $1 \
               AND ($2::timestamptz IS NULL OR m.created_at < $2::timestamptz) \
             ORDER BY m.created_at DESC, m.id DESC LIMIT $3",
        )
        .bind(room)
        .bind(before_dt)
        .bind(limit + 1)
        .fetch_all(&self.pool)
        .await?;
        let mut out = rows
            .into_iter()
            .map(Self::map_room_msg)
            .collect::<DbResult<Vec<_>>>()?;
        let has_more = out.len() as i64 > limit;
        if has_more {
            out.truncate(limit as usize);
        }
        if !out.is_empty() {
            let ids: Vec<Uuid> = out
                .iter()
                .filter_map(|m| Uuid::parse_str(&m.id).ok())
                .collect();
            let agg = sqlx::query(
                "SELECT r.message_id, r.emoji, COUNT(*) AS n, \
                        BOOL_OR(r.profile_id = $2::uuid) AS chosen \
                 FROM social_room_reactions r \
                 WHERE r.message_id = ANY($1) \
                 GROUP BY r.message_id, r.emoji",
            )
            .bind(&ids)
            .bind(viewer)
            .fetch_all(&self.pool)
            .await?;
            let mut by_msg: std::collections::HashMap<String, Vec<MsgReaction>> =
                std::collections::HashMap::new();
            for row in agg {
                let mid: Uuid = row.get("message_id");
                let entry = by_msg.entry(mid.to_string()).or_default();
                entry.push(MsgReaction {
                    emoji: row.get("emoji"),
                    count: row.get::<i64, _>("n"),
                    chosen: row.get::<bool, _>("chosen"),
                });
            }
            for m in out.iter_mut() {
                if let Some(list) = by_msg.remove(&m.id) {
                    m.reactions = list;
                }
            }
        }
        Ok((out, has_more))
    }

    fn map_room_msg(row: sqlx::postgres::PgRow) -> DbResult<RoomMsg> {
        fn col(row: &sqlx::postgres::PgRow, name: &str) -> Option<String> {
            row.try_get::<Option<String>, _>(name).ok().flatten()
        }
        let id = row
            .try_get::<Uuid, _>("id")
            .map_err(|e| DbError::Decode(e.to_string()))?
            .to_string();
        let created_at: DateTime<Utc> = row
            .try_get("created_at")
            .map_err(|e| DbError::Decode(e.to_string()))?;
        let edited = row
            .try_get::<Option<DateTime<Utc>>, _>("edited_at")
            .map_err(|e| DbError::Decode(e.to_string()))?
            .is_some();
        let reactions: Vec<MsgReaction> = Vec::new(); // attached by page read
        Ok(RoomMsg {
            id,
            sender_id: row
                .try_get::<Uuid, _>("sender_id")
                .map_err(|e| DbError::Decode(e.to_string()))?
                .to_string(),
            body: col(&row, "body").ok_or_else(|| DbError::Decode("body".into()))?,
            url: col(&row, "url"),
            thumb_url: col(&row, "thumb_url"),
            spoiler: row
                .try_get::<bool, _>("spoiler")
                .map_err(|e| DbError::Decode(e.to_string()))?,
            edited,
            duration_ms: row
                .try_get::<Option<i32>, _>("duration_ms")
                .map_err(|e| DbError::Decode(e.to_string()))?
                .unwrap_or(0) as i64,
            client_id: col(&row, "client_id"),
            created_at,
            reactions,
        })
    }

    /// Toggle a room-message reaction. Scope-checked to the room so a
    /// client can't reach across threads; returns the fresh summary.
    pub async fn room_react_toggle(
        &self,
        viewer: Uuid,
        room: &str,
        message_id: Uuid,
        emoji: &str,
    ) -> DbResult<(Vec<MsgReaction>, bool)> {
        if !valid_reaction_emoji(emoji) {
            return Err(DbError::InvalidId("bad emoji".into()));
        }
        let scope: Option<Uuid> = sqlx::query_scalar(
            "SELECT id FROM social_room_messages WHERE id = $1 AND room = $2",
        )
        .bind(message_id)
        .bind(room)
        .fetch_optional(&self.pool)
        .await?
        .flatten();
        if scope.is_none() {
            return Err(DbError::NotFound("message"));
        }
        let deleted: u64 = sqlx::query(
            "DELETE FROM social_room_reactions \
             WHERE message_id = $1 AND profile_id = $2 AND emoji = $3",
        )
        .bind(message_id)
        .bind(viewer)
        .bind(emoji)
        .execute(&self.pool)
        .await?
        .rows_affected();
        let reacted = if deleted == 0 {
            sqlx::query(
                "INSERT INTO social_room_reactions (message_id, profile_id, emoji) \
                 VALUES ($1, $2, $3) ON CONFLICT DO NOTHING",
            )
            .bind(message_id)
            .bind(viewer)
            .bind(emoji)
            .execute(&self.pool)
            .await?;
            true
        } else {
            false
        };
        Ok((self.room_reaction_summary(message_id, viewer).await?, reacted))
    }

    pub async fn room_reaction_summary(
        &self,
        message_id: Uuid,
        viewer: Uuid,
    ) -> DbResult<Vec<MsgReaction>> {
        let rows = sqlx::query(
            "SELECT r.emoji, COUNT(*) AS n, \
                    BOOL_OR(r.profile_id = $2) AS chosen \
             FROM social_room_reactions r \
             WHERE r.message_id = $1 \
             GROUP BY r.emoji ORDER BY r.emoji",
        )
        .bind(message_id)
        .bind(viewer)
        .fetch_all(&self.pool)
        .await?;
        rows.into_iter()
            .map(|row| {
                Ok(MsgReaction {
                    emoji: row.get("emoji"),
                    count: row.get::<i64, _>("n"),
                    chosen: row.get::<bool, _>("chosen"),
                })
            })
            .collect::<DbResult<Vec<_>>>()
    }
}

/// "g:slug" | "c:slug" → (kind, slug). Slugs reuse the group/channel
/// charset enforced at creation ([a-z0-9-] up to 60); copy the cap here.
pub fn parse_room_ref(room: &str) -> Option<(char, &str)> {
    let room = room.trim();
    let (kind, slug) = room.split_once(':')?;
    // "r:" = Discord-style group discussion room (uuid slug, membership =
    // parent group). Same social_room_messages table; see social_group_rooms.
    if kind != "g" && kind != "c" && kind != "r" {
        return None;
    }
    if slug.is_empty() || slug.len() > 60 {
        return None;
    }
    if !slug.chars().all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == '-') {
        return None;
    }
    Some((kind.chars().next()?, slug))
}

fn slug_of(room: &str) -> &str {
    room.split_once(':').map(|(_, s)| s).unwrap_or(room)
}

/// Room-thread row for the poll fallback (BFF renders me/them via
/// sender_id; room comes back up in every row).
#[derive(Debug, Clone)]
pub struct RoomMsg {
    pub id: String,
    pub sender_id: String,
    pub body: String,
    pub url: Option<String>,
    pub thumb_url: Option<String>,
    pub spoiler: bool,
    pub edited: bool,
    pub duration_ms: i64,
    pub client_id: Option<String>,
    pub created_at: DateTime<Utc>,
    pub reactions: Vec<MsgReaction>,
}

#[cfg(test)]
mod tests {
    use super::valid_reaction_emoji;

    #[test]
    fn emoji_gate_accepts_real_emoji() {
        for e in ["❤️", "👍", "🔥", "🎉", "😁", "😮", "😢", "👨‍👩‍👧‍👦"] {
            assert!(valid_reaction_emoji(e), "{e}");
        }
    }

    #[test]
    fn emoji_gate_counts_utf16_units_like_js_length() {
        // 😀 is 1 char but 2 UTF-16 units — same as JS "😀".length.
        assert!(valid_reaction_emoji(&"😀".repeat(16))); // 32 units
        assert!(!valid_reaction_emoji(&"😀".repeat(17))); // 34 units
        assert!(valid_reaction_emoji(&"x".repeat(32)));
        assert!(!valid_reaction_emoji(&"x".repeat(33)));
    }

    #[test]
    fn emoji_gate_rejects_blanks_and_controls() {
        for bad in ["", " ", "a b", "❤️ ", "a\nb", "a\0b", "a\u{7f}b"] {
            assert!(!valid_reaction_emoji(bad), "{bad:?}");
        }
    }
}
