/**
 * Artemis Proxy Routes
 * Phase 12: Universal Canvas & DOM Interceptor
 * 
 * Proxies external URLs and injects DOM manipulation script
 */

import { Router, type Router as RouterType } from 'express';
import { proxyController } from '../controllers/proxy.controller';

const router: RouterType = Router();

/**
 * GET /api/proxy?url=TARGET_URL
 * Fetches external URL, strips security headers, injects artemis-interceptor.js
 */
router.get('/', proxyController.proxyURL);

/**
 * GET /api/proxy/interceptor.js
 * Serves the artemis-interceptor client script
 */
router.get('/interceptor.js', proxyController.serveInterceptor);

/**
 * GET /api/proxy/asset?url=ASSET_URL
 * Phase 16: Proxy assets (CSS, JS, images) to bypass CORS
 */
router.get('/asset', proxyController.proxyAsset);

export default router;
