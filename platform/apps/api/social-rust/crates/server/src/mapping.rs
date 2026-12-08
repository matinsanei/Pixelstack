//! Row → proto mappers. Kept dumb and total on purpose: the service layer
//! decides paging/auth, this layer only converts. Times go out as RFC3339
//! strings so the browser never has to parse a raw proto timestamp.

use social_db::{CommentRow, InboxRow, MsgReaction, PostRow, ProfileRow, StoryRow, ThreadMsg};
use social_proto::v1::{ChatMessage, Comment, Conversation, Post, Profile, Reaction, Story};

pub fn profile_to_proto(p: &ProfileRow) -> Profile {
    Profile {
        id: p.id.clone(),
        username: p.username.clone(),
        display_name: p.display_name.clone().unwrap_or_default(),
        avatar_url: p.avatar_url.clone().unwrap_or_default(),
        bio: p.bio.clone().unwrap_or_default(),
        followers: p.followers,
        following: p.following,
        is_following: p.is_following,
        created_at: p.created_at.to_rfc3339(),
    }
}

/// `author` is the hydrated ProfileRow for the post's author (batch-loaded
/// by the service). Fall back to empty strings if hydration missed.
pub fn post_to_proto(p: &PostRow, author: Option<&ProfileRow>) -> Post {
    Post {
        id: p.id.clone(),
        author_username: author.map(|a| a.username.clone()).unwrap_or_default(),
        body: p.body.clone(),
        group_slug: p.group_slug.clone().unwrap_or_default(),
        channel_slug: p.channel_slug.clone().unwrap_or_default(),
        plugin_id: p.plugin_id.clone().unwrap_or_default(),
        vote_count: p.vote_count,
        comment_count: p.comment_count,
        has_voted: p.has_voted,
        created_at: p.created_at.to_rfc3339(),
        author_display_name: author
            .and_then(|a| a.display_name.clone())
            .unwrap_or_default(),
        author_avatar_url: author
            .and_then(|a| a.avatar_url.clone())
            .unwrap_or_default(),
    }
}

pub fn comment_to_proto(c: &CommentRow, author: Option<&ProfileRow>) -> Comment {
    Comment {
        id: c.id.clone(),
        post_id: c.post_id.clone(),
        author_username: author.map(|a| a.username.clone()).unwrap_or_default(),
        body: c.body.clone(),
        vote_count: c.vote_count,
        created_at: c.created_at.to_rfc3339(),
        has_voted: c.has_voted,
        author_display_name: author
            .and_then(|a| a.display_name.clone())
            .unwrap_or_default(),
        author_avatar_url: author
            .and_then(|a| a.avatar_url.clone())
            .unwrap_or_default(),
    }
}

/// Stories arrive author-hydrated from the row itself (join in the query) —
/// no second hydration round-trip.
pub fn story_to_proto(s: &StoryRow) -> Story {
    Story {
        id: s.id.clone(),
        author_username: s.author_username.clone(),
        author_display_name: s.author_display_name.clone().unwrap_or_default(),
        author_avatar_url: s.author_avatar_url.clone().unwrap_or_default(),
        body: s.body.clone().unwrap_or_default(),
        duration_ms: s.duration_ms.unwrap_or(0) as i64,
        seen: s.seen,
        view_count: s.view_count,
        created_at: s.created_at.to_rfc3339(),
        expires_at: s.expires_at.to_rfc3339(),
    }
}

/// REST poll shapes. Timestamps stay RFC3339 strings; empty read_at means
/// unread — the BFF normalizes to its Date|string DTOs.
pub fn thread_to_proto(m: &ThreadMsg) -> ChatMessage {
    ChatMessage {
        id: m.id.clone(),
        sender_id: m.sender_id.clone(),
        body: m.body.clone(),
        url: m.url.clone().unwrap_or_default(),
        thumb_url: m.thumb_url.clone().unwrap_or_default(),
        spoiler: m.spoiler,
        edited: m.edited,
        duration_ms: m.duration_ms,
        created_at: m.created_at.to_rfc3339(),
        read_at: m.read_at.map(|t| t.to_rfc3339()).unwrap_or_default(),
        client_id: m.client_id.clone().unwrap_or_default(),
        reactions: m.reactions.iter().map(reaction_to_proto).collect(),
    }
}

pub fn reaction_to_proto(r: &MsgReaction) -> Reaction {
    Reaction {
        emoji: r.emoji.clone(),
        count: r.count,
        chosen: r.chosen,
    }
}

pub fn inbox_to_proto(r: &InboxRow) -> Conversation {
    Conversation {
        partner_id: r.partner_id.clone(),
        username: r.username.clone(),
        display_name: r.display_name.clone().unwrap_or_default(),
        avatar_url: r.avatar_url.clone().unwrap_or_default(),
        last_body: r.last_body.clone(),
        last_at: r.last_at.to_rfc3339(),
        last_mine: r.last_mine,
        last_read: r.last_read.map(|t| t.to_rfc3339()).unwrap_or_default(),
        unread_count: r.unread_count,
    }
}

/// Encode a page boundary as an opaque cursor string.
/// NEW → `"<epoch_ms>:<uuid>"`; HOT → `"<vote_count>:<epoch_ms>:<uuid>"`.
pub fn encode_cursor_new(created_at: chrono::DateTime<chrono::Utc>, id: &str) -> String {
    format!("{}:{}", created_at.timestamp_millis(), id)
}

pub fn encode_cursor_hot(
    vote_count: i32,
    created_at: chrono::DateTime<chrono::Utc>,
    id: &str,
) -> String {
    format!("{}:{}:{}", vote_count, created_at.timestamp_millis(), id)
}
