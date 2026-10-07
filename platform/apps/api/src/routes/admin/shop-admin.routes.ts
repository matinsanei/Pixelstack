import { Router } from "express";
import adminCatalogRoutes from "./catalog.routes.js";
import adminShopMembersRoutes from "./shop-members.routes.js";
import adminShopSecretsRoutes from "./shop-secrets.routes.js";

// Shop-admin self-service namespace (Phase-1 multi-tenancy).
//
// Mounted in app.ts as:
//   /api/shop-admin → authMiddleware → shopAdminMiddleware → this router
//
// Unlike /api/admin (platform-only), this namespace GRANTS tenant staff
// access — but every route inside binds caller-supplied shop selectors to
// the caller's OWN token shop (see bindShopParam / withParamShop), and the
// routers re-scope request context to that shop. A shop-A token physically
// cannot read or mutate shop-B data here.
//
// Client contract: call WITH your shop selected — x-pixelstack-shop header
// or ?shop=<own-shop> (the storefront apiFetch helper already does this).
// Without it the request context defaults to 'default' and the token↔shop
// gate in authMiddleware rejects the call with 403.

const router = Router();

// GET|POST|PATCH|DELETE /api/shop-admin/catalog[?shop=<own-shop>]
router.use("/catalog", adminCatalogRoutes);

// GET|POST|DELETE /api/shop-admin/:shopId/members (shopId MUST be own shop)
router.use("/", adminShopMembersRoutes);

// Secrets manager: GET /api/shop-admin/secrets (names), GET /:key/reveal,
// PUT / {key,value}, DELETE /:key, POST /rotate-master (platform only).
// Non-platform callers are bound to their own token shop.
router.use("/secrets", adminShopSecretsRoutes);

export default router;
