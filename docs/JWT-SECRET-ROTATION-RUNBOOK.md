# JWT Secret Rotation Runbook

> The API verifies access tokens with `JWT_ACCESS_SECRET` and refresh tokens
> with `JWT_REFRESH_SECRET`. During rotation the outgoing secrets are honored
> via `JWT_ACCESS_SECRET_PREVIOUS` / `JWT_REFRESH_SECRET_PREVIOUS`
> (see `verifyToken` in `platform/apps/api/src/services/token.service.ts`).

## Rules

1. **Expiry fails fast.** An expired token is rejected even if it would verify
   under the previous secret (expiry is payload fact, not a signature issue).
2. **Previous secrets are verify-only.** Minting always uses the current secret,
   so the blast radius of a leaked previous secret shrinks to zero as tokens
   turn over (15 min for access, ≤30 days for refresh).
3. **One rotation at a time.** Never rotate access and refresh simultaneously —
   do access first, confirm, then refresh.

## Procedure (per secret)

```bash
# 1. Stage the outgoing secret as PREVIOUS (no behavior change yet —
#    current secret still verifies first):
JWT_ACCESS_SECRET=<old>               # unchanged
JWT_ACCESS_SECRET_PREVIOUS=<old>      # new line, same value
# rolling restart custom-api

# 2. Swap current to the new secret:
JWT_ACCESS_SECRET=<new>               # rotated
JWT_ACCESS_SECRET_PREVIOUS=<old>      # still honored for old tokens
# rolling restart custom-api

# 3. Wait out the longest token life, then drop PREVIOUS:
#    access → 15 minutes (+ clock skew margin: 1 hour is plenty)
#    refresh → 30 days (JWT_REFRESH_EXPIRES_IN; check env, default 30d)
# unset JWT_ACCESS_SECRET_PREVIOUS
# rolling restart custom-api
```

## Verification after each step

```bash
# Old token (minted before step 2) still works after step 2:
curl -s -H "Authorization: Bearer <old-token>" \
  http://127.0.0.1:3000/api/me | head -c 120
# New login works and carries jti + shop claims:
# (decode at jwt.io — expect jti, shop, sid)
```

## Emergency (secret leaked)

1. Swap `JWT_*_SECRET` immediately (step 2, skip staging) — all access tokens
   die within 15 minutes; refresh tokens survive up to 30 days.
2. To kill refresh tokens NOW: rotate + run the session-purge for affected
   users (`DELETE FROM sessions WHERE user_id = ...` as owner), and/or set a
   short `JWT_REFRESH_EXPIRES_IN` temporarily.
3. Single-token kill (no rotation): `revokeTokenByJti(jti, ttl)` via a Rails-
   style console — needs the token's `jti` (decode the leaked token).

## Monitoring

- `Token verified with PREVIOUS secret` warnings in logs = rotation still in
  flight (or someone replaying ancient tokens — investigate if prolonged).
- Alert if PREVIOUS env vars are set for > 35 days (forgotten step 3).
