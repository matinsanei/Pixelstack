//! SocialRead service implementation. Read-only, one query per RPC wherever
//! possible — the feed is the hot path and must stay a single round-trip.

use std::collections::{HashMap, HashSet};
use std::sync::Arc;

use tonic::{Request, Response, Status};
use uuid::Uuid;

use social_db::{Db, DbError, FeedSortDb, PostRow, ProfileRow};
use social_proto::v1::{
    Comment, FeedSort, GetFeedRequest, GetFeedResponse, GetPostRequest, GetPostResponse,
    GetProfileRequest, GetProfileResponse, GetThreadRequest, GetThreadResponse,
    ListCommentsRequest, ListCommentsResponse, ListConversationsRequest, ListConversationsResponse,
    ListProfilesRequest, ListProfilesResponse, ListStoriesRequest, ListStoriesResponse,
    ListWhoToFollowRequest, ListWhoToFollowResponse, Page, Post, SearchProfilesRequest,
    SearchProfilesResponse, social_read_server::SocialRead,
};

use crate::mapping::{
    comment_to_proto, encode_cursor_hot, encode_cursor_new, inbox_to_proto, post_to_proto,
    profile_to_proto, story_to_proto, thread_to_proto,
};

const MAX_PAGE: i64 = 100;
const DEFAULT_PAGE: i64 = 20;
const MAX_DISCOVERY: i64 = 50;
const DEFAULT_DISCOVERY: i64 = 10;

#[derive(Clone)]
pub struct SocialReadService {
    db: Arc<Db>,
}

impl SocialReadService {
    pub fn new(db: Db) -> Self {
        Self { db: Arc::new(db) }
    }
}

fn clamp(page: Option<Page>) -> (Option<String>, i64) {
    let Some(p) = page else {
        return (None, DEFAULT_PAGE);
    };
    let limit = if p.limit <= 0 {
        DEFAULT_PAGE
    } else {
        (p.limit as i64).min(MAX_PAGE)
    };
    let cursor = if p.cursor.is_empty() {
        None
    } else {
        Some(p.cursor)
    };
    (cursor, limit)
}

fn clamp_discovery(limit: i32) -> i64 {
    if limit <= 0 {
        DEFAULT_DISCOVERY
    } else {
        (limit as i64).min(MAX_DISCOVERY)
    }
}

fn map_err(e: DbError) -> Status {
    match e {
        DbError::NotFound(_) => Status::not_found("resource not found"),
        DbError::InvalidId(_) => Status::invalid_argument("malformed id"),
        DbError::Sqlx(err) => {
            tracing::error!(error = %err, "database error");
            Status::unavailable("temporarily unavailable")
        }
        // Broken Drizzle/Rust type contract (e.g. timestamp vs timestamptz).
        // Deterministic — never retryable — and the message names the column.
        DbError::Decode(msg) => {
            tracing::error!(decode = %msg, "row contract drift");
            Status::internal("temporarily unavailable")
        }
    }
}

/// Resolve viewer.
///
/// The JWT subject is a USERS.id, but every feed/DM read keys on
/// PLATFORM_PROFILES.id — so the authenticated user is mapped through
/// profile_id_by_user_id FIRST, and all comparisons/values are profile ids.
///
/// Returns:
/// - Err(Status) if auth fails or viewer_username doesn't match
/// - Ok(None) if anonymous (no authenticated user, viewer_username empty)
/// - Ok(SomePROFILE id) if authenticated
async fn resolve_viewer(
    db: &Db,
    req_viewer_username: &str,
    authenticated_user_id: Option<Uuid>, // users.id from the JWT (interceptor)
) -> Result<Option<Uuid>, Status> {
    let Some(user_id) = authenticated_user_id else {
        // Unauthenticated: must not provide viewer_username (spoofing guard)
        if !req_viewer_username.is_empty() {
            return Err(Status::unauthenticated(
                "viewer_username provided without authentication",
            ));
        }
        return Ok(None); // Anonymous viewer
    };

    // users.id → profile id. A user without a profile is fail-closed 404.
    let auth_profile = db
        .profile_id_by_user_id(user_id)
        .await
        .map_err(map_err)?
        .ok_or_else(|| Status::not_found("viewer profile not found"))?;

    if !req_viewer_username.is_empty() {
        // Username must resolve to the SAME profile as the JWT user.
        let resolved = db
            .profile_id_by_username_opt(req_viewer_username)
            .await
            .map_err(map_err)?;
        match resolved {
            Some(profile_id) if profile_id == auth_profile => Ok(Some(auth_profile)),
            Some(_) => Err(Status::permission_denied(
                "viewer_username does not match authenticated user",
            )),
            None => Err(Status::not_found("viewer profile not found")),
        }
    } else {
        Ok(Some(auth_profile))
    }
}

/// Batch-resolve author ids → ProfileRow map so a feed page is ONE profile
/// query, not one per post.
async fn hydrate_authors(db: &Db, posts: &[PostRow]) -> Result<HashMap<String, ProfileRow>, Status> {
    let mut seen = HashSet::new();
    let mut ids: Vec<String> = Vec::new();
    for p in posts {
        if seen.insert(p.author_id.clone()) {
            ids.push(p.author_id.clone());
        }
    }
    let profiles = db.get_profiles_by_ids(&ids).await.map_err(map_err)?;
    Ok(profiles.into_iter().map(|p| (p.id.clone(), p)).collect())
}

#[tonic::async_trait]
impl SocialRead for SocialReadService {
    async fn get_profile(
        &self,
        request: Request<GetProfileRequest>,
    ) -> Result<Response<GetProfileResponse>, Status> {
        let req = request.get_ref();
        let authenticated_user = request.extensions().get::<Uuid>().copied();
        
        let username = if !req.username.is_empty() {
            req.username.as_str()
        } else if !req.viewer_username.is_empty() {
            req.viewer_username.as_str()
        } else {
            return Err(Status::invalid_argument("username required"));
        }
        .to_string();

        let viewer = resolve_viewer(&self.db, &req.viewer_username, authenticated_user).await?;

        let profile = self
            .db
            .get_profile_by_username(&username, viewer)
            .await
            .map_err(map_err)?;

        Ok(Response::new(GetProfileResponse {
            profile: Some(profile_to_proto(&profile)),
        }))
    }

    async fn list_profiles(
        &self,
        request: Request<ListProfilesRequest>,
    ) -> Result<Response<ListProfilesResponse>, Status> {
        let req = request.into_inner();
        let profiles = self
            .db
            .get_profiles_by_usernames(&req.usernames)
            .await
            .map_err(map_err)?;

        Ok(Response::new(ListProfilesResponse {
            profiles: profiles.iter().map(profile_to_proto).collect(),
        }))
    }

    async fn get_post(
        &self,
        request: Request<GetPostRequest>,
    ) -> Result<Response<GetPostResponse>, Status> {
        let req = request.get_ref();
        let authenticated_user = request.extensions().get::<Uuid>().copied();
        
        let viewer = resolve_viewer(&self.db, &req.viewer_username, authenticated_user).await?;

        let post = self
            .db
            .get_post(&req.id, viewer)
            .await
            .map_err(map_err)?;

        let authors = hydrate_authors(&self.db, std::slice::from_ref(&post)).await?;
        let author = authors.get(&post.author_id);

        Ok(Response::new(GetPostResponse {
            post: Some(post_to_proto(&post, author)),
        }))
    }

    async fn get_feed(
        &self,
        request: Request<GetFeedRequest>,
    ) -> Result<Response<GetFeedResponse>, Status> {
        let req = request.get_ref();
        let authenticated_user = request.extensions().get::<Uuid>().copied();
        
        let sort = match req.sort() {
            FeedSort::Hot => FeedSortDb::Hot,
            _ => FeedSortDb::New,
        };
        let (cursor, limit) = clamp(req.page.clone());

        let viewer = resolve_viewer(&self.db, &req.viewer_username, authenticated_user).await?;
        let author = if req.author_username.is_empty() {
            None
        } else {
            Some(req.author_username.as_str())
        };
        let group = if req.group_slug.is_empty() {
            None
        } else {
            Some(req.group_slug.as_str())
        };
        let channel = if req.channel_slug.is_empty() {
            None
        } else {
            Some(req.channel_slug.as_str())
        };

        let (posts, has_more) = self
            .db
            .get_feed(cursor.as_deref(), limit, author, group, channel, viewer, sort)
            .await
            .map_err(map_err)?;

        let authors = hydrate_authors(&self.db, &posts).await?;

        // Next cursor points at the LAST row returned so the next page
        // resumes exactly after it (strict < on the tuple).
        let next_cursor = if has_more {
            match (sort, posts.last()) {
                (FeedSortDb::Hot, Some(p)) => {
                    encode_cursor_hot(p.vote_count, p.created_at, &p.id)
                }
                (_, Some(p)) => encode_cursor_new(p.created_at, &p.id),
                (_, None) => String::new(),
            }
        } else {
            String::new()
        };

        let mapped: Vec<Post> = posts
            .iter()
            .map(|p| post_to_proto(p, authors.get(&p.author_id)))
            .collect();

        Ok(Response::new(GetFeedResponse {
            posts: mapped,
            next_cursor,
        }))
    }

    async fn list_comments(
        &self,
        request: Request<ListCommentsRequest>,
    ) -> Result<Response<ListCommentsResponse>, Status> {
        let req = request.get_ref();
        let authenticated_user = request.extensions().get::<Uuid>().copied();
        
        let (cursor, limit) = clamp(req.page.clone());
        let viewer = resolve_viewer(&self.db, &req.viewer_username, authenticated_user).await?;

        let (comments, has_more) = self
            .db
            .list_comments(&req.post_id, cursor.as_deref(), limit, viewer)
            .await
            .map_err(map_err)?;

        let next_cursor = if has_more {
            comments
                .last()
                .map(|c| encode_cursor_new(c.created_at, &c.id))
                .unwrap_or_default()
        } else {
            String::new()
        };

        // Resolve comment authors in one batched call.
        let mut seen = HashSet::new();
        let mut author_ids: Vec<String> = Vec::new();
        for c in &comments {
            if seen.insert(c.author_id.clone()) {
                author_ids.push(c.author_id.clone());
            }
        }
        let authors = self
            .db
            .get_profiles_by_ids(&author_ids)
            .await
            .map_err(map_err)?;
        let by_id: HashMap<String, ProfileRow> = authors
            .into_iter()
            .map(|p| (p.id.clone(), p))
            .collect();

        let mapped: Vec<Comment> = comments
            .iter()
            .map(|c| comment_to_proto(c, by_id.get(&c.author_id)))
            .collect();

        Ok(Response::new(ListCommentsResponse {
            comments: mapped,
            next_cursor,
        }))
    }

    async fn list_who_to_follow(
        &self,
        request: Request<ListWhoToFollowRequest>,
    ) -> Result<Response<ListWhoToFollowResponse>, Status> {
        let req = request.get_ref();
        let authenticated_user = request.extensions().get::<Uuid>().copied();

        // list_who_to_follow requires authentication (personalized feed).
        // resolve_viewer also validates a provided viewer_username against
        // the JWT user and maps users.id → profile id.
        let viewer = resolve_viewer(&self.db, &req.viewer_username, authenticated_user)
            .await?
            .ok_or_else(|| {
                Status::unauthenticated("authentication required for personalized recommendations")
            })?;

        let profiles = self
            .db
            .list_who_to_follow(viewer, clamp_discovery(req.limit))
            .await
            .map_err(map_err)?;

        Ok(Response::new(ListWhoToFollowResponse {
            profiles: profiles.iter().map(profile_to_proto).collect(),
        }))
    }

    async fn search_profiles(
        &self,
        request: Request<SearchProfilesRequest>,
    ) -> Result<Response<SearchProfilesResponse>, Status> {
        let req = request.get_ref();
        let authenticated_user = request.extensions().get::<Uuid>().copied();
        
        let query = req.query.trim();
        if query.is_empty() {
            return Ok(Response::new(SearchProfilesResponse {
                profiles: Vec::new(),
            }));
        }
        let viewer = resolve_viewer(&self.db, &req.viewer_username, authenticated_user).await?;

        let profiles = self
            .db
            .search_profiles(query, viewer, clamp_discovery(req.limit))
            .await
            .map_err(map_err)?;

        Ok(Response::new(SearchProfilesResponse {
            profiles: profiles.iter().map(profile_to_proto).collect(),
        }))
    }

    async fn list_stories(
        &self,
        request: Request<ListStoriesRequest>,
    ) -> Result<Response<ListStoriesResponse>, Status> {
        let req = request.get_ref();
        let authenticated_user = request.extensions().get::<Uuid>().copied();
        
        let viewer = resolve_viewer(&self.db, &req.viewer_username, authenticated_user).await?;
        let author = if req.author_username.trim().is_empty() {
            None
        } else {
            Some(req.author_username.trim())
        };
        let limit = if req.limit <= 0 { 50 } else { req.limit as i64 };
        let stories = self
            .db
            .list_stories(viewer, author, limit)
            .await
            .map_err(map_err)?;
        Ok(Response::new(ListStoriesResponse {
            stories: stories.iter().map(story_to_proto).collect(),
        }))
    }

    async fn get_thread(
        &self,
        request: Request<GetThreadRequest>,
    ) -> Result<Response<GetThreadResponse>, Status> {
        let req = request.get_ref();
        let authenticated_user = request.extensions().get::<Uuid>().copied();

        // CRITICAL: get_thread requires authentication (it's private DMs).
        // resolve_viewer validates viewer_username against the JWT user and
        // maps users.id → profile id — the manual cross-check block that
        // duplicated that logic is intentionally gone.
        let viewer = resolve_viewer(&self.db, &req.viewer_username, authenticated_user)
            .await?
            .ok_or_else(|| {
                Status::unauthenticated("authentication required for direct messages")
            })?;

        let partner = self
            .db
            .dm_profile_id(req.with_username.trim())
            .await
            .map_err(|_| Status::not_found("no such user"))?;

        let limit = if req.limit <= 0 { 50 } else { req.limit as i64 };
        let (messages, has_more) = self
            .db
            .thread_page_with_reactions(viewer, partner, Some(viewer), Some(req.before.as_str()), limit)
            .await
            .map_err(map_err)?;
        Ok(Response::new(GetThreadResponse {
            messages: messages.iter().map(thread_to_proto).collect(),
            has_more,
        }))
    }

    async fn list_conversations(
        &self,
        request: Request<ListConversationsRequest>,
    ) -> Result<Response<ListConversationsResponse>, Status> {
        let req = request.get_ref();
        let authenticated_user = request.extensions().get::<Uuid>().copied();

        // CRITICAL: list_conversations requires authentication (private inbox).
        let viewer = resolve_viewer(&self.db, &req.viewer_username, authenticated_user)
            .await?
            .ok_or_else(|| Status::unauthenticated("authentication required for inbox"))?;

        let rows = self.db.inbox(viewer).await.map_err(map_err)?;
        Ok(Response::new(ListConversationsResponse {
            conversations: rows.iter().map(inbox_to_proto).collect(),
        }))
    }
}
