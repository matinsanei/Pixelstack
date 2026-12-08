# Realtime Chat Protocol — `rt.v1`

Rust service: `platform/apps/api/social-rust/crates/realtime` (binary `realtime-server`,
same image as `social-rust`, compose service **`realtime`**).
Wire spec: `crates/proto/proto/realtime.proto` — **this doc is downstream of the
.proto; on any conflict the .proto wins.**

## 1. Transports (pick best-available, same protocol)

| Transport | URL | When |
|---|---|---|
| **WebTransport (QUIC/HTTP-3)** | `https://rt.<domain>/wt` (UDP :443) | Chrome/Edge 97+, Safari 26+, Firefox 131+. Connection **migration** (WiFi→4G keeps the session), **0-RTT** reconnect, **datagrams** for typing/presence (no retransmit delay). |
| **WebSocket** | `wss://rt.<domain>/ws` | Everyone else. Same frames, resumable sessions (see §4). |

Client picks WT when `WebTransport` exists in `window`, else WS. Both carry
`ClientFrame` up / `ServerFrame` down:
- **Binary frames** = raw protobuf (fast path — always prefer).
- **WS text frames** = the same structs as JSON (debug/thin clients; server replies in kind).
- **WT bi-stream** = `u32 BE length + protobuf` (reliable: connect/send/history/msg/ack).
- **WT datagrams** = raw protobuf (unreliable: typing/heartbeat in; typing/presence/read/pong out).

`GET /api/hub/social/realtime/config` advertises `{wsUrl, wtUrl, heartbeatS:25,
maxBodyChars:2000, protocol:"rt.v1"}` — no auth needed.

## 2. Connect (ticket + resume)

```
POST /api/hub/social/realtime/ticket   (cookie session)
→ {ticket, expiresAt, wsUrl, wtUrl, heartbeatS, protocol}
```

Ticket: `v1.{profileId}.{username}.{exp}.{hmac}` — 60s TTL, single-connect.
First frame **must** be:

```
Connect {ticket, device_id, after_id}
```

- `device_id`: stable per device (`[A-Za-z0-9_-]{1,64}`, e.g. stored UUID).
  Same-device reconnect **replaces** the stale socket — no ghosts.
- `after_id`: last `Msg.id` you have (`""` = fresh). Server replies:

```
Connected {server_time_ms, missed[0..100] (oldest-first), resumed, unread_total}
```

## 3. Frames

Client → server: `SendMsg{client_id, to, body, req_id, duration_ms}`,
`Typing{to}`, `Heartbeat{}`, `MarkRead{with_user}`, `HistoryReq{req_id,
with_user, before_id, limit}`, `React{to, message_id, emoji, req_id}` +
voice/stage frames (§9).

Server → client: `Msg{id, from, to, body, url, thumb_url, spoiler, edited,
created_at_ms, client_id, duration_ms, reactions[]}`, `TypingEv{from}`,
`PresenceEv{user, online}`, `ReadEv{by, up_to_id}`,
`SendAck{req_id, client_id, msg, deduped}`,
`HistoryRes{req_id, messages (oldest-first), has_more}`, `Pong`,
`ReactionEv{message_id, from, reactions[]}`, `RtError{code, message,
retryable, req_id}`.

Rules:
- **`client_id`** (uuid, `[A-Za-z0-9-]{8,64}`) is REQUIRED for sends. Retry a
  send on a dying connection with the SAME `client_id` → `SendAck{deduped:true}`
  with the original row. Never a duplicate.
- **Dedup inbound by `Msg.id`** (mandatory). Echo of your own sends, replay
  overlap and multi-instance redelivery can all repeat an id.
- `from` is the sender **username** (`me`/`them` is render concern).
- Photo messages stay on REST multipart (`POST …/messages/:u/photo`).
- Opening a thread (`HistoryReq`) subscribes you to that partner's
  `PresenceEv` until disconnect. No other presence traffic is pushed.
- Rate limits per connection: **15 sends/min, 30 typing/min, 30 history/min**
  (429 + `retryable:true`). 64KB max inbound frame. 90s without any inbound
  frame → server closes (send `Heartbeat{}` every 25s).

## 4. Flap-proof reconnect (the core guarantee)

```text
on close/error:
  backoff = min(1s * 2^attempt, 30s) + jitter
  ticket = POST /realtime/ticket          # fresh 60s ticket every time
  connect WT (or WS) → Connect{ticket, device_id, after_id: lastMsgId}
  → Connected{missed} → append missed (dedup by id) → attempt = 0
```

- WiFi→4G **on WebTransport**: nothing happens — QUIC migrates the
  connection, no reconnect at all.
- Real drop: server-side per-user **outbox** (last 200 inbound, 24h) replays
  everything newer than `after_id`; older gaps fall back to a bounded
  Postgres query. Resume is the normal path, not an edge case.
- Presence grace: disconnects announce offline only after **45s** without a
  reconnect — flapping never flickers contacts.

## 5. Cache & invalidation (backend-owned)

| Key | Value | TTL | Writer |
|---|---|---|---|
| `rt:outbox:{id}` | recent inbound Msgs (JSON) | 24h / cap 200 | Rust |
| `rt:online:{id}` | `"1"` | 40s (heartbeat refresh) | Rust |
| `social:typing:{x}:{y}` | typer profile id | 5s | Rust **and** BFF (same key — WS typing lights up REST polls) |
| `rt:thread:{x}:{y}` | first page, proto-JSON | 15s | Rust |
| `social:thread:{x}:{y}:l{20,50,100}` | first page, BFF DTO | 15s | BFF |
| `social:inbox:{id}` | conversations | 15s | BFF |

Every send / mark-read / edit / delete — from **either** writer — drops all
six slots of the pair (`thread_invalidate_both` / `invalidateThreadCaches`).
REST thread/inbox endpoints are cache-first with the same keys.

## 6. Offline

Recipient online anywhere (`rt:online` set by any instance's heartbeat) →
live delivery only. Else Rust publishes `rt:push` → BFF relay (master process
only — exactly one subscriber per deployment) → existing web-push/VAPID.
REST fallback (`POST …/messages/:u`) keeps working and keeps its own push.

## 7. Observability

- `GET :8081/health` → `ok` (Docker healthcheck).
- `GET :8081/ready` → `ready` only when Redis PING + `SELECT 1` pass.
- Structured logs: `WT accept failed`, `send_message failed`, `rt:bus publish
  failed` (all best-effort paths warn, never crash the session).
- Load profile: 8 PG conns + 1 Redis multiplex + pub/sub per instance;
  per-user fan-out is O(sockets), hub ops are lock-free (DashMap).

## 8. Local dev

```bash
# BFF ticket (needs REALTIME_TICKET_SECRET in .env — already added)
# realtime-server directly (no compose needed for WS):
SOCIAL_DATABASE_URL=postgres://pixelstack:pw@localhost:5432/pixelstack_db \
REDIS_URL=redis://localhost:6379 \
REALTIME_TICKET_SECRET=<same> \
cargo run -p social-realtime --bin realtime-server
# WS: ws://localhost:7001/ws · health: :8081/health
# WT needs RT_TLS_CERT/KEY (self-signed ok for Chrome with --ignore-certificate-errors... use cert hash pinning instead)
```

## 9. Voice + stage (Discord parity, signaling only)

Media NEVER touches the realtime server: clients do WebRTC P2P/mesh and
only fall back to TURN relay (coturn, §10) when NATs refuse P2P — the norm
on Iranian mobile networks. The server owns room presence, mute/deafen
state, stage roles and the offer/answer/ICE relay.

Rooms: `g:{groupSlug}` / `c:{channelSlug}` / `dm:{a}:{b}` (charset
`[a-z0-9:_-]`, ≤80 chars). Stage rooms end in `:stage` (e.g.
`g:backend:stage`): joiners arrive as LISTENER, the server rejects
listener unmute (raise a hand instead), only owner/MOD move roles, the
owner row is locked. First joiner becomes owner. Rooms are ephemeral Redis
hashes (`rt:voice:{room}`, 6h sliding TTL, deleted when empty) — no DB.

Client flow:
```
VoiceJoin{room} → VoiceEv{room, members[]} (full state, render don't merge)
VoiceState{room, muted, deaf, video, screenshare}
Speaking{room, speaking} → SpeakingEv to other members (datagram, not stored)
Signal{to, room, kind: offer|answer|ice, payload≤8KB} → SignalEv (both must share the room)
RaiseHand{room, raised} / SetRole{room, user, role} (stage; MOD/owner only)
```
Rate limit: 60 voice frames/min/connection. Disconnect parts every joined
room automatically (other devices keep theirs).

## 10. TURN (coturn — the actual audio bytes)

Compose service **`coturn`**: STUN+TURN on `:3478` (udp/tcp), TURNS on
`:5349`, relay range `49160-49260/udp`. Direct host ports (no Traefik —
raw UDP). Requires DNS `turn.<domain>` → server IP and `TURN_EXTERNAL_IP`
(public IPv4, else relay candidates break).

Browser: `POST /api/hub/social/realtime/turn` (cookie session) →
`{username: "{exp}:{profileId}", password: base64(HMAC_SHA1(secret,
username)), ttl: 43200, urls: [stun/turn/turns]}` → `new RTCPeerConnection
({iceServers: [{urls, username, credential: password}]})`. Refresh on
reconnect (12h TTL covers long stage sessions).

## 11. Stories (ephemeral 24h tray)

- `POST /api/hub/social/stories {body≤500, mediaIds[] (staged /media
  uploads), durationMs}` → 201, `expiresAt = now+24h`. Media attaches from
  staging (`story_id` on `social_post_media`, same ownership-checked
  pattern as posts).
- `GET /api/hub/social/stories/feed?author=&limit=` → gRPC
  `SocialRead.ListStories` (follow-graph tray, or public author tray) +
  one-query media enrich. Anonymous + no author → `[]`.
- `POST /stories/:id/view` (idempotent toggle), `DELETE /stories/:id`
  (author only, cascades views + media rows).
- Expiry is lazy (`expires_at > NOW()` on every read); hourly BFF cron
  (`startStoriesGcCron`, worker-1/master only) reaps rows older than 7d.

## 12. Weak-link contract (LITE mode)

`Connect.link`: `LINK_FULL` (default) or `LINK_LITE` (client-declared on
save-data / 2G / high RTT). Server adapts with zero extra round-trips:
replay capped at 20 (vs 100), `HistoryReq` clamped to 10/page (vs 100,
`has_more` stays truthful — client pages on). Presence/typing unchanged
(tiny). Pair with: 60s heartbeats, capped backoff (`min(2^attempt, 30s)` +
jitter), protobuf binary frames, and `durationMs`-driven audio preload
instead of auto-fetch.

## 13. Reactions (live)

- Thread payloads carry `reactions[]` per message (`{emoji, count,
  chosen}` — `chosen` is viewer-relative, counts are global).
- Toggle live: `React{to, message_id, emoji, req_id}` (60/min) →
  `ReactionEv{message_id, from, reactions[]}` to BOTH parties, each with
  their own `chosen` flags. Idempotent (re-send removes).
- Toggle REST (poll fallback / offline queue drain):
  `POST /api/hub/social/messages/:u/:id/reactions {emoji}` →
  `{reacted, reactions[]}` (same pair-scope + emoji gate).
- Emoji gate: 1..32 UTF-16 units, no whitespace/controls (shared
  Rust↔BFF rule — astral emoji count 2 units on both sides).
- Dedup inbound evs by `(message_id)` + replace the whole summary (same
  rule as Msg echo).

## 14. Server pin (cross-device pin bar)

- `POST /api/hub/social/messages/:u/pin {id}` →
  `{pinned: {body, createdAt}}` (one pin per owner+partner, upsert).
- `DELETE /api/hub/social/messages/:u/pin` → `{unpinned: true}`.
- Thread first-page carries `pinned: {body, createdAt} | null` (matches the
  `ThreadPage.pinned` type; deleting the message clears it via FK cascade).
- This replaces the `localStorage dm-pin:*` path — same UI, durable.
