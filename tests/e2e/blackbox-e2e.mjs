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
const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL || `e2e-admin-${RUN_ID}@artemify.cloud`;
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD || "E2eAdmin!Pass#2026";
const USER_A_EMAIL = `e2e-buyer-a-${RUN_ID}@artemify.cloud`;
const USER_B_EMAIL = `e2e-buyer-b-${RUN_ID}@artemify.cloud`;
const USER_PASSWORD = "E2eBuyer!Pass#2026";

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

async function registerAndLogin(email, password, firstName, lastName) {
  const reg = await httpJson(`${API_URL}/api/auth/register`, {
    method: "POST",
    body: { email, password, firstName, lastName },
  });
  assert.ok(
    reg.status === 200 || reg.status === 201 || reg.status === 409,
    `register ${email} unexpected status ${reg.status}: ${JSON.stringify(reg.json)}`,
  );

  const login = await httpJson(`${API_URL}/api/auth/login`, {
    method: "POST",
    body: { email, password },
  });
  assert.equal(login.status, 200, `login ${email} failed: ${JSON.stringify(login.json)}`);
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

  // 2. Check available payment gateways
  const gws = await httpJson(`${API_URL}/api/payments/gateways`);
  assert.equal(gws.status, 200, `${label}: GET /api/payments/gateways failed (${gws.status})`);
  const gatewayList = Array.isArray(gws.json?.data) ? gws.json.data : [];
  const gatewaySlug = gatewayList[0]?.slug;

  // 3. Complete purchase via catalog checkout (if a gateway is active) or authenticated order API
  let orderId = null;
  let via = null;
  if (gatewaySlug) {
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
    if (co.status === 201 || co.status === 200) {
      orderId = co.json?.orderId || co.json?.data?.orderId || null;
      via = "catalog-checkout";
    }
  }

  // Always exercise authenticated cart + orders APIs as well
  const cartRes = await httpJson(`${API_URL}/api/cart`, { token: buyer.token });
  assert.ok(cartRes.status === 200, `${label}: GET /api/cart failed (${cartRes.status})`);

  if (!orderId) {
    const ord = await httpJson(`${API_URL}/api/orders`, {
      method: "POST",
      token: buyer.token,
      body: {
        items: [
          {
            productId: product.id || product.slug,
            productName: product.names?.en || product.slug,
            quantity: 1,
            unitPrice: Number(product.price || 150000),
          },
        ],
        shippingAddress: {
          fullName: `${label} Buyer`,
          phone: `0912000${phoneSuffix}`,
          city: "Tehran",
          street: "E2E Test Ave",
        },
        currency: "IRT",
      },
    });
    assert.ok(
      ord.status === 200 || ord.status === 201,
      `${label}: POST /api/orders failed (${ord.status}): ${JSON.stringify(ord.json)}`,
    );
    orderId = ord.json?.id || ord.json?.data?.id || ord.json?.order?.id;
    via = "orders-api";
  }

  assert.ok(orderId, `${label}: failed to obtain created orderId`);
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
  await step("first-admin-bootstrap-and-lockout", async () => {
    const st = await httpJson(`${API_URL}/api/auth/setup/status`);
    assert.equal(st.status, 200, `setup/status failed (${st.status})`);

    if (st.json?.setupRequired) {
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

    const saveAuth = await httpJson(`${API_URL}/api/admin/system/shops/default/auth-methods`, {
      method: "PUT",
      token: adminToken,
      body: { emailPassword: true, phoneOtp: true },
    });
    assert.ok(saveAuth.status === 200 || saveAuth.status === 204, `save auth-methods failed (${saveAuth.status})`);
    return { shopsCount: Array.isArray(shops.json) ? shops.json.length : 1 };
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

    // If created via orders-api, verify User A cannot read User B's order
    if (purchaseA.via === "orders-api" && purchaseB.via === "orders-api") {
      const own = await httpJson(`${API_URL}/api/orders/${purchaseA.orderId}`, { token: buyerA.token });
      assert.equal(own.status, 200, `UserA failed to read own order (${own.status})`);
      const cross = await httpJson(`${API_URL}/api/orders/${purchaseB.orderId}`, { token: buyerA.token });
      assert.ok(
        cross.status === 403 || cross.status === 404,
        `cross-user order read should be 403/404, got ${cross.status}`,
      );
    }

    const adminOrders = await httpJson(`${API_URL}/api/admin/catalog/orders/list?shop=default`, {
      token: adminToken,
    });
    assert.equal(adminOrders.status, 200, `admin catalog orders list failed (${adminOrders.status})`);
    return { purchaseA, purchaseB, socialResult };
  });

  await step("web-frontend-ssr-routes", async () => {
    const routes = ["/", "/fa", "/fa/feed", "/fa/products"];
    const statuses = {};
    for (const r of routes) {
      const res = await fetch(`${WEB_URL}${r}`, { redirect: "manual" });
      assert.ok(
        res.status >= 200 && res.status < 400,
        `Web SSR ${r} returned HTTP ${res.status}`,
      );
      statuses[r] = res.status;
    }
    return statuses;
  });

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
