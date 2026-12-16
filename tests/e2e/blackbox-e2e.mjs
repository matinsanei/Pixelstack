#!/usr/bin/env node
/**
 * PixelStack Enterprise — Full-Stack Black-Box E2E Suite
 *
 * Exercises the live running stack strictly from the outside (HTTP/GraphQL only,
 * zero internal code imports) simulating:
 *   1. Fail-closed unauthenticated security boundaries
 *   2. First admin bootstrap + default store/auth settings + setup lockout
 *   3. Admin catalog product creation + public catalog & Saleor GraphQL checks
 *   4. Concurrent dual-user purchases alongside concurrent admin Hub Social
 *      feed posting, voting, commenting, saved posts, and saved messages
 *   5. Post-purchase order isolation, RBAC privilege boundary, and Web SSR
 */

import assert from "node:assert/strict";
import fs from "node:fs";

const API_URL = (process.env.E2E_API_URL || "http://custom-api:3000").replace(/\/+$/, "");
const SALEOR_URL = (process.env.E2E_SALEOR_URL || "http://saleor-rust:8000/graphql/").replace(/\/+$/, "/");
const WEB_URL = (process.env.E2E_WEB_URL || "http://web-frontend:3000").replace(/\/+$/, "");
const REPORT_PATH = process.env.E2E_REPORT_PATH || "";

const RUN_ID = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
// Stable identity so repeated runs against an initialized stack can log in.
const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL || "e2e-admin@artemify.cloud";
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD || "E2eAdmin!Pass#2026";
// Bootstrapping the first admin mutates the stack (creates an account with a
// known password). Only allow it when the operator confirms the target is a
// disposable test instance.
const ALLOW_ADMIN_BOOTSTRAP = process.env.E2E_ALLOW_FIRST_ADMIN_SETUP === "1";
const MAILPIT_URL = (process.env.E2E_MAILPIT_URL || "").replace(/\/+$/, "");
const USER_A_EMAIL = process.env.E2E_BUYER_A_EMAIL || `e2e-buyer-a-${RUN_ID}@artemify.cloud`;
const USER_B_EMAIL = process.env.E2E_BUYER_B_EMAIL || `e2e-buyer-b-${RUN_ID}@artemify.cloud`;
const USER_PASSWORD = process.env.E2E_BUYER_PASSWORD || "E2eBuyer!Pass#2026";

const results = [];

async function step(name, fn) {
  const start = Date.now();
  try {
    const detail = await fn();
    const ms = Date.now() - start;
    console.log(`  [PASS] ${name} (${ms}ms)`);
    results.push({ name, status: "PASS", ms, detail: detail ?? null });
    return detail;
  } catch (err) {
    const ms = Date.now() - start;
    console.error(`  [FAIL] ${name} (${ms}ms): ${err?.message || err}`);
    results.push({ name, status: "FAIL", ms, error: String(err?.message || err) });
    throw err;
  }
}

async function httpJson(url, opts = {}) {
  const { method = "GET", token, headers = {}, body, timeoutMs = 20000 } = opts;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const reqHeaders = {
      Accept: "application/json",
      ...headers,
    };
    if (token) reqHeaders.Authorization = `Bearer ${token}`;
    if (body !== undefined && !reqHeaders["Content-Type"]) {
      reqHeaders["Content-Type"] = "application/json";
    }
    const res = await fetch(url, {
      method,
      headers: reqHeaders,
      body: body !== undefined ? (typeof body === "string" ? body : JSON.stringify(body)) : undefined,
      signal: controller.signal,
    });
    const text = await res.text();
    let json = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = { raw: text.slice(0, 500) };
    }
    return { status: res.status, ok: res.ok, headers: res.headers, json, text };
  } finally {
    clearTimeout(timer);
  }
}

function extractToken(loginRes) {
  const j = loginRes?.json || {};
  return (
    j.accessToken ||
    j.token ||
    j.data?.accessToken ||
    j.data?.token ||
    null
  );
}

async function fetchVerificationTokenFromMailpit(email) {
  if (!MAILPIT_URL) return null;
  const deadline = Date.now() + 15000;
  while (Date.now() < deadline) {
    const list = await httpJson(`${MAILPIT_URL}/api/v1/messages?limit=50`);
    const messages = Array.isArray(list.json?.messages) ? list.json.messages : [];
    const match = messages.find((m) =>
      Array.isArray(m.To) && m.To.some((t) => String(t.Address || "").toLowerCase() === email.toLowerCase()),
    );
    if (match?.ID) {
      const msg = await httpJson(`${MAILPIT_URL}/api/v1/message/${encodeURIComponent(match.ID)}`);
      const body = `${msg.json?.HTML || ""}\n${msg.json?.Text || ""}`;
      const tokenMatch = body.match(/[?&]token=([A-Za-z0-9_.-]+)/);
      if (tokenMatch?.[1]) return tokenMatch[1];
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  return null;
}

async function registerAndLogin(email, password, firstName, lastName) {
  const reg = await httpJson(`${API_URL}/api/auth/register`, {
    method: "POST",
    body: { email, password, firstName, lastName },
  });
  assert.ok(
    reg.status === 200 || reg.status === 201 || reg.status === 409,
    `register ${email} unexpected status ${reg.status}: ${JSON.stringify(reg.json)}`,
  );

  if (reg.status === 200 || reg.status === 201) {
    const token = await fetchVerificationTokenFromMailpit(email);
    if (token) {
      const verify = await httpJson(`${API_URL}/api/auth/verify-email`, {
        method: "POST",
        body: { token },
      });
      assert.equal(verify.status, 200, `verify-email ${email} failed: ${JSON.stringify(verify.json)}`);
    }
  }

  const login = await httpJson(`${API_URL}/api/auth/login`, {
    method: "POST",
    body: { email, password },
  });
  assert.equal(
    login.status,
    200,
    `login ${email} failed (${login.status}): ${JSON.stringify(login.json)}` +
      (login.status === 403 && !MAILPIT_URL ? " (set E2E_MAILPIT_URL for email verification or pre-verified E2E_BUYER_*_EMAIL)" : ""),
  );
  const token = extractToken(login);
  assert.ok(token, `missing accessToken for ${email}`);
  return { email, token, user: login.json?.user || login.json?.data?.user || null };
}

async function runUserPurchaseJourney(label, buyer, product, phoneSuffix) {
  // 1. Browse public catalog
  const cat = await httpJson(`${API_URL}/api/catalog/items`);
  assert.equal(cat.status, 200, `${label}: GET /api/catalog/items failed (${cat.status})`);
  const itemsList = Array.isArray(cat.json?.items) ? cat.json.items : Array.isArray(cat.json?.data) ? cat.json.data : [];
  assert.ok(
    itemsList.some((p) => p.slug === product.slug),
    `${label}: created product ${product.slug} not visible in public catalog`,
  );

  // 2. Check available payment gateways. Use the seeded COD gateway, which
  // needs no merchant credentials, and refuse any live payment gateway so the
  // verifier can never create a real payment intent on a non-test stack.
  const gws = await httpJson(`${API_URL}/api/payments/gateways`);
  assert.equal(gws.status, 200, `${label}: GET /api/payments/gateways failed (${gws.status})`);
  const gatewayList = Array.isArray(gws.json?.data) ? gws.json.data : [];
  const TEST_SAFE_GATEWAYS = new Set(["cod", "mock"]);
  const gatewaySlug = gatewayList.find((g) => g.slug === "cod")?.slug;
  assert.ok(gatewaySlug, `${label}: seeded COD test gateway not found in /api/payments/gateways`);
  assert.ok(
    TEST_SAFE_GATEWAYS.has(gatewaySlug),
    `${label}: refusing non-test payment gateway ${gatewaySlug}`,
  );

  // 3. Complete purchase via the supported catalog checkout flow
  const co = await httpJson(`${API_URL}/api/catalog/checkout`, {
    method: "POST",
    token: buyer.token,
    body: {
      items: [{ slug: product.slug, quantity: 1 }],
      name: `${label} Buyer`,
      phone: `0912000${phoneSuffix}`,
      address: "Tehran E2E Test Street 1",
      note: `Concurrent E2E ${label}`,
      gateway: gatewaySlug,
    },
  });
  assert.ok(
    co.status === 201 || co.status === 200,
    `${label}: POST /api/catalog/checkout failed (${co.status}): ${JSON.stringify(co.json)}`,
  );
  const orderId = co.json?.orderId || co.json?.data?.orderId || null;
  assert.ok(orderId, `${label}: catalog checkout returned no orderId: ${JSON.stringify(co.json)}`);
  const via = "catalog-checkout";

  // Always exercise authenticated cart + orders APIs as well
  const cartRes = await httpJson(`${API_URL}/api/cart`, { token: buyer.token });
  assert.ok(cartRes.status === 200, `${label}: GET /api/cart failed (${cartRes.status})`);

  return { label, orderId, via, productSlug: product.slug };
}

async function runAdminSocialAndSavedFlow(adminToken) {
  const postBody = `E2E live feed post ${RUN_ID} — concurrent with user checkouts`;
  const created = await httpJson(`${API_URL}/api/hub/social/posts`, {
    method: "POST",
    token: adminToken,
    body: { body: postBody },
  });
  assert.ok(
    created.status === 200 || created.status === 201,
    `POST /api/hub/social/posts failed (${created.status}): ${JSON.stringify(created.json)}`,
  );
  const postId = created.json?.post?.id || created.json?.data?.id || created.json?.id;
  assert.ok(postId, `missing post id from create post response: ${JSON.stringify(created.json)}`);

  // Verify feed lists the post
  const feed = await httpJson(`${API_URL}/api/hub/social/feed?sort=new&limit=20`, {
    token: adminToken,
  });
  assert.equal(feed.status, 200, `GET /api/hub/social/feed failed (${feed.status})`);
  const posts = Array.isArray(feed.json?.posts) ? feed.json.posts : [];
  assert.ok(
    posts.some((p) => String(p.id) === String(postId)),
    `created post ${postId} not found in /api/hub/social/feed`,
  );

  // Vote, comment, and save post
  const vote = await httpJson(`${API_URL}/api/hub/social/posts/${postId}/vote`, {
    method: "POST",
    token: adminToken,
    body: { value: 1 },
  });
  assert.ok(vote.status === 200 || vote.status === 201, `vote failed (${vote.status})`);

  const comment = await httpJson(`${API_URL}/api/hub/social/posts/${postId}/comments`, {
    method: "POST",
    token: adminToken,
    body: { body: `E2E comment on ${RUN_ID}` },
  });
  assert.ok(comment.status === 200 || comment.status === 201, `comment failed (${comment.status})`);

  const savePost = await httpJson(`${API_URL}/api/hub/social/posts/${postId}/save`, {
    method: "POST",
    token: adminToken,
  });
  assert.equal(savePost.status, 200, `save post failed (${savePost.status})`);
  assert.equal(savePost.json?.saved, true, "expected saved=true after save toggle");

  const savedPosts = await httpJson(`${API_URL}/api/hub/social/saved/posts?limit=20&offset=0`, {
    token: adminToken,
  });
  assert.equal(savedPosts.status, 200, `GET /api/hub/social/saved/posts failed (${savedPosts.status})`);
  const savedList = Array.isArray(savedPosts.json?.posts) ? savedPosts.json.posts : [];
  assert.ok(
    savedList.some((p) => String(p.id) === String(postId)),
    `saved post ${postId} not found in /api/hub/social/saved/posts`,
  );

  // Saved Messages check
  const savedMsgs = await httpJson(`${API_URL}/api/hub/social/messages/saved`, {
    token: adminToken,
  });
  assert.equal(savedMsgs.status, 200, `GET /api/hub/social/messages/saved failed (${savedMsgs.status})`);

  return { postId, savedCount: savedList.length };
}

async function main() {
  console.log(`\n=== PixelStack Full-Stack Black-Box E2E (Run ${RUN_ID}) ===`);
  console.log(`Targets: API=${API_URL} | SALEOR=${SALEOR_URL} | WEB=${WEB_URL}`);

  // ── 1. Security boundaries (fail-closed) ──────────────────────────────────
  await step("unauthenticated-admin-blocked", async () => {
    const r1 = await httpJson(`${API_URL}/api/admin/system/status`);
    assert.equal(r1.status, 401, `expected 401 on /api/admin/system/status, got ${r1.status}`);
    const r2 = await httpJson(`${API_URL}/api/admin/catalog`, { method: "POST", body: { slug: "x" } });
    assert.equal(r2.status, 401, `expected 401 on POST /api/admin/catalog, got ${r2.status}`);
    const r3 = await httpJson(`${API_URL}/api/orders`);
    assert.equal(r3.status, 401, `expected 401 on GET /api/orders, got ${r3.status}`);
    return { statuses: [r1.status, r2.status, r3.status] };
  });

  // ── 2. First admin bootstrap & default settings ───────────────────────────
  let adminToken = null;
  let originalAuthMethods = null;
  let mainErr = null;
  try {
  await step("first-admin-bootstrap-and-lockout", async () => {
    const st = await httpJson(`${API_URL}/api/auth/setup/status`);
    assert.equal(st.status, 200, `setup/status failed (${st.status})`);

    if (st.json?.setupRequired) {
      assert.ok(
        ALLOW_ADMIN_BOOTSTRAP,
        "Stack has no admin. Refusing to create one unless E2E_ALLOW_FIRST_ADMIN_SETUP=1 is set for a disposable test stack.",
      );
      const setup = await httpJson(`${API_URL}/api/auth/setup`, {
        method: "POST",
        body: {
          email: ADMIN_EMAIL,
          password: ADMIN_PASSWORD,
          firstName: "E2E",
          lastName: "Admin",
        },
      });
      assert.ok(
        setup.status === 200 || setup.status === 201,
        `POST /api/auth/setup failed (${setup.status}): ${JSON.stringify(setup.json)}`,
      );
      adminToken = extractToken(setup);
      if (!adminToken) {
        const login = await httpJson(`${API_URL}/api/auth/login`, {
          method: "POST",
          body: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
        });
        assert.equal(login.status, 200, `admin login failed (${login.status})`);
        adminToken = extractToken(login);
      }
    } else {
      // Pre-seeded stack: login with configured admin credentials
      const login = await httpJson(`${API_URL}/api/auth/login`, {
        method: "POST",
        body: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
      });
      assert.equal(login.status, 200, `pre-seeded admin login failed (${login.status})`);
      adminToken = extractToken(login);
    }

    assert.ok(adminToken, "admin accessToken missing after bootstrap/login");

    // Verify second setup call is forbidden (403)
    const lockout = await httpJson(`${API_URL}/api/auth/setup`, {
      method: "POST",
      body: { email: `attacker-${RUN_ID}@evil.local`, password: "Password123!" },
    });
    assert.equal(lockout.status, 403, `expected 403 lockout on second /api/auth/setup, got ${lockout.status}`);
    return { adminEmail: ADMIN_EMAIL, lockoutStatus: lockout.status };
  });

  await step("admin-default-settings-and-system-status", async () => {
    const sys = await httpJson(`${API_URL}/api/admin/system/status`, { token: adminToken });
    assert.equal(sys.status, 200, `admin system/status failed (${sys.status})`);

    const shops = await httpJson(`${API_URL}/api/admin/system/shops`, { token: adminToken });
    assert.equal(shops.status, 200, `admin system/shops failed (${shops.status})`);

    const shopSettings = await httpJson(`${API_URL}/api/admin/system/shops/default/settings`, {
      token: adminToken,
    });
    assert.equal(shopSettings.status, 200, `default shop settings failed (${shopSettings.status})`);

    const authMethods = await httpJson(`${API_URL}/api/admin/system/shops/default/auth-methods`, {
      token: adminToken,
    });
    assert.equal(authMethods.status, 200, `default auth-methods failed (${authMethods.status})`);

    const priorMethods = authMethods.json?.authMethods || authMethods.json?.data?.authMethods;
    if (Array.isArray(priorMethods) && priorMethods.length > 0) {
      originalAuthMethods = priorMethods;
      const saveAuth = await httpJson(`${API_URL}/api/admin/system/shops/default/auth-methods`, {
        method: "PUT",
        token: adminToken,
        body: { authMethods: priorMethods },
      });
      assert.ok(saveAuth.status === 200 || saveAuth.status === 204, `save auth-methods failed (${saveAuth.status})`);
    }
    return { shopsCount: Array.isArray(shops.json) ? shops.json.length : 1 };
  });

  await step("admin-claim-profile-username", async () => {
    // The social post handler requires a platform profile. Claim a unique
    // handle for a freshly bootstrapped admin; a pre-seeded admin that already
    // has a profile returns 409 (already claimed), which we preserve.
    const claim = await httpJson(`${API_URL}/api/auth/profile/username`, {
      method: "POST",
      token: adminToken,
      body: { username: `e2e_admin_${RUN_ID}`.replace(/[^a-zA-Z0-9_]/g, "_").slice(0, 30) },
    });
    assert.ok(
      claim.status === 200 || claim.status === 201 || claim.status === 409,
      `claim admin username failed (${claim.status}): ${JSON.stringify(claim.json)}`,
    );
    return { status: claim.status };
  });

  // ── 3. Product creation & Saleor GraphQL verification ─────────────────────
  const createdProducts = [];
  await step("admin-create-catalog-products", async () => {
    const specs = [
      { slug: `e2e-laptop-${RUN_ID}`, titleFa: "لپ‌تاپ تست", titleEn: "E2E Laptop Pro", price: "250000" },
      { slug: `e2e-mouse-${RUN_ID}`, titleFa: "ماوس تست", titleEn: "E2E Wireless Mouse", price: "45000" },
      { slug: `e2e-keyboard-${RUN_ID}`, titleFa: "کیبورد تست", titleEn: "E2E Mechanical Keyboard", price: "95000" },
    ];
    for (const spec of specs) {
      const res = await httpJson(`${API_URL}/api/admin/catalog?shop=default`, {
        method: "POST",
        token: adminToken,
        body: {
          slug: spec.slug,
          names: { fa: spec.titleFa, en: spec.titleEn },
          descriptions: { fa: "محصول تست E2E", en: "Automated black-box E2E product" },
          price: spec.price,
          currency: "IRT",
          active: true,
        },
      });
      assert.equal(res.status, 201, `create catalog item ${spec.slug} failed (${res.status}): ${JSON.stringify(res.json)}`);
      createdProducts.push(res.json.item);
    }

    // Verify Saleor GraphQL public endpoint responds cleanly
    const gql = await httpJson(SALEOR_URL, {
      method: "POST",
      body: { query: "{ shop { name } products(first: 5) { totalCount } }" },
    });
    assert.equal(gql.status, 200, `Saleor GraphQL failed (${gql.status})`);
    assert.ok(!gql.json?.errors, `Saleor GraphQL returned errors: ${JSON.stringify(gql.json?.errors)}`);
    return { createdCount: createdProducts.length };
  });

  // ── 4. Register two buyers + run concurrent purchases & admin feed/saved ──
  const [buyerA, buyerB] = await step("register-two-buyers", async () =>
    Promise.all([
      registerAndLogin(USER_A_EMAIL, USER_PASSWORD, "Buyer", "Alpha"),
      registerAndLogin(USER_B_EMAIL, USER_PASSWORD, "Buyer", "Beta"),
    ]),
  );

  const [purchaseA, purchaseB, socialResult] = await step(
    "concurrent-dual-purchases-and-admin-social-feed",
    async () =>
      Promise.all([
        runUserPurchaseJourney("UserA", buyerA, createdProducts[0], "1001"),
        runUserPurchaseJourney("UserB", buyerB, createdProducts[1], "1002"),
        runAdminSocialAndSavedFlow(adminToken),
      ]),
  );

  // ── 5. Post-purchase isolation, RBAC & Web SSR ────────────────────────────
  await step("order-isolation-and-rbac-boundaries", async () => {
    // Non-admin user cannot access admin routes
    const forbid = await httpJson(`${API_URL}/api/admin/system/status`, { token: buyerA.token });
    assert.equal(forbid.status, 403, `expected 403 for non-admin buyer, got ${forbid.status}`);

    // Authenticated own-order vs cross-user isolation only applies when orders
    // are buyer-owned. Catalog checkout creates guest orders (no buyer
    // association), so report that contract as unexercised instead of
    // recording a false pass. Always verify another user cannot read the order.
    let orderIsolation = {
      exercised: false,
      reason: "catalog checkout creates guest orders without buyer association",
    };
    const cross = await httpJson(`${API_URL}/api/orders/${purchaseB.orderId}`, { token: buyerA.token });
    assert.ok(
      cross.status === 403 || cross.status === 404,
      `cross-user order read should be 403/404, got ${cross.status}`,
    );
    if (purchaseA.via === "orders-api" && purchaseB.via === "orders-api") {
      const own = await httpJson(`${API_URL}/api/orders/${purchaseA.orderId}`, { token: buyerA.token });
      assert.equal(own.status, 200, `UserA failed to read own order (${own.status})`);
      orderIsolation = { exercised: true };
    } else {
      console.log(`  [SKIP] authenticated own-order isolation unexercised: ${orderIsolation.reason}`);
    }

    const adminOrders = await httpJson(`${API_URL}/api/admin/catalog/orders/list?shop=default`, {
      token: adminToken,
    });
    assert.equal(adminOrders.status, 200, `admin catalog orders list failed (${adminOrders.status})`);
    return { purchaseA, purchaseB, socialResult, orderIsolation };
  });

  await step("web-frontend-ssr-routes", async () => {
    const routes = ["/", "/fa", "/fa/feed", "/fa/products"];
    const statuses = {};
    for (const r of routes) {
      // Follow redirects with a bounded hop count and keep the abort timer
      // active until the final response body is fully consumed.
      let url = `${WEB_URL}${r}`;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 15000);
      try {
        let final = null;
        for (let hop = 0; hop <= 5; hop++) {
          const res = await fetch(url, { redirect: "manual", signal: controller.signal });
          if (res.status >= 300 && res.status < 400 && res.headers.get("location")) {
            await res.body?.cancel().catch(() => {});
            url = new URL(res.headers.get("location"), url).toString();
            continue;
          }
          final = res;
          break;
        }
        assert.ok(final, `Web SSR ${r} exceeded redirect limit`);
        assert.ok(
          final.status >= 200 && final.status < 300,
          `Web SSR ${r} final response HTTP ${final.status}`,
        );
        const html = await final.text();
        assert.ok(html.length > 0, `Web SSR ${r} returned empty HTML`);
        statuses[r] = final.status;
      } finally {
        clearTimeout(timer);
      }
    }
    return statuses;
  });
  } catch (err) {
    mainErr = err;
    throw err;
  } finally {
    if (adminToken && Array.isArray(originalAuthMethods)) {
      try {
        const restore = await httpJson(`${API_URL}/api/admin/system/shops/default/auth-methods`, {
          method: "PUT",
          token: adminToken,
          body: { authMethods: originalAuthMethods },
        });
        if (!restore.ok) {
          const msg = `cleanup: restore auth-methods failed (${restore.status}): ${JSON.stringify(restore.json)}`;
          console.error(`  [FAIL] ${msg}`);
          results.push({ name: "cleanup-restore-auth-methods", status: "FAIL", ms: 0, error: msg });
          if (!mainErr) throw new Error(msg);
        }
      } catch (cleanupErr) {
        if (!results.some((r) => r.name === "cleanup-restore-auth-methods")) {
          const msg = `cleanup: restore auth-methods failed: ${cleanupErr?.message || cleanupErr}`;
          console.error(`  [FAIL] ${msg}`);
          results.push({ name: "cleanup-restore-auth-methods", status: "FAIL", ms: 0, error: msg });
        }
        if (!mainErr) throw cleanupErr;
      }
    }
  }

  if (REPORT_PATH) {
    fs.writeFileSync(
      REPORT_PATH,
      JSON.stringify({ runId: RUN_ID, ok: true, results }, null, 2),
      "utf8",
    );
  }
  console.log(`\n=== ALL ${results.length} BLACK-BOX E2E STEPS PASSED ===`);
}

main().catch((err) => {
  if (REPORT_PATH) {
    try {
      fs.writeFileSync(
        REPORT_PATH,
        JSON.stringify({ runId: RUN_ID, ok: false, error: String(err?.message || err), results }, null, 2),
        "utf8",
      );
    } catch { /* ignore */ }
  }
  process.exit(1);
});
