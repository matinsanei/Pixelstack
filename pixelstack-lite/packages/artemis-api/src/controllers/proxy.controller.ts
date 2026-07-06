/**
 * Artemis Proxy Controller
 * Phase 12: Universal Canvas & DOM Interceptor
 * 
 * Handles external URL fetching, header stripping, and script injection
 */

import fetch from 'node-fetch';
import { logger } from '../config/logger.js';
import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

/**
 * Phase 19/20: Sanitize response headers - remove security blocks
 */
function sanitizeHeaders(res: any) {
  // Inject permissive CORS
  res.set({
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS, PATCH',
    'Access-Control-Allow-Headers': '*',
    'Access-Control-Allow-Credentials': 'true',
    'Access-Control-Allow-Private-Network': 'true',
    'Access-Control-Expose-Headers': '*',
    'Timing-Allow-Origin': '*' // Phase 20: Help with asset loading metrics
  });
  
  // Remove security headers that block iframes/embedding
  res.removeHeader('Content-Security-Policy');
  res.removeHeader('X-Frame-Options');
  res.removeHeader('Cross-Origin-Opener-Policy');
  res.removeHeader('Origin-Agent-Cluster');
  res.removeHeader('X-Content-Type-Options');
}

/**
 * Phase 19: Check if URL is an asset based on extension or Accept header
 */
function isAssetRequest(url: URL, acceptHeader: string): boolean {
  // Check file extension
  const assetExtensions = /\.(js|mjs|css|woff2?|ttf|otf|eot|png|jpe?g|gif|svg|webp|avif|ico|mp4|webm|mp3|wav|json)$/i;
  if (assetExtensions.test(url.pathname)) {
    return true;
  }
  
  // Check Accept header
  if (acceptHeader) {
    const assetAcceptTypes = [
      'application/javascript',
      'text/javascript',
      'text/css',
      'font/',
      'image/',
      'video/',
      'audio/',
      'application/json'
    ];
    
    if (assetAcceptTypes.some(type => acceptHeader.includes(type))) {
      return true;
    }
  }
  
  return false;
}

/**
 * Phase 20: Simplified minimal HTML injection
 * Inject: History patch + base tag + interceptor
 */
function injectArtemisMinimal(html: string, targetOrigin: string, parentOrigin: string): string {
  // Ensure trailing slash for base tag
  const baseURL = targetOrigin.endsWith('/') ? targetOrigin : `${targetOrigin}/`;
  
  // Phase 20: Strip integrity and crossorigin attributes to prevent SRI blocks
  html = html.replace(/\s+(integrity|crossorigin)="[^"]*"/gi, '');
  
  // 1. Inject History API Monkey-Patch IMMEDIATELY after <head> (before any scripts)
  const historyPatch = `
    <script>
      // Phase 20: Disable History API to prevent SecurityError in proxied environment
      (function() {
        const noop = () => {};
        window.history.pushState = noop;
        window.history.replaceState = noop;
        console.log("🔒 Artemis: History API Neutralized to prevent SecurityError");
      })();
    </script>
  `;
  
  if (html.includes('<head>')) {
    html = html.replace('<head>', `<head>${historyPatch}`);
  } else if (html.includes('<html>')) {
    html = html.replace('<html>', `<html><head>${historyPatch}</head>`);
  } else {
    html = historyPatch + html;
  }
  
  // 2. Inject base tag after history patch
  const baseTag = `<base href="${baseURL}">`;
  if (html.includes('</head>')) {
    html = html.replace('</head>', `${baseTag}</head>`);
  } else if (html.includes(historyPatch)) {
    html = html.replace(historyPatch, `${historyPatch}${baseTag}`);
  }
  
  // 3. Inject interceptor at end of body (for React hydration)
  const interceptorScript = `
    <script>
      window.ARTEMIS_PROXY_BASE = window.location.origin;
      window.ARTEMIS_TARGET_URL = "${targetOrigin}";
      window.ARTEMIS_PARENT_ORIGIN = "${parentOrigin}";
    </script>
    <script src="/api/proxy/interceptor.js" defer></script>
  `;
  
  if (html.includes('</body>')) {
    html = html.replace('</body>', `${interceptorScript}</body>`);
  } else if (html.includes('</html>')) {
    html = html.replace('</html>', `${interceptorScript}</html>`);
  } else {
    html += interceptorScript;
  }
  
  return html;
}

/**
 * GET /api/proxy?url=TARGET_URL
 * Proxies external URL and injects artemis-interceptor.js
 */
export const proxyController = {
  async proxyURL(req: any, res: any) {
    try {
      // Phase 19: Handle OPTIONS preflight locally
      if (req.method === 'OPTIONS') {
        sanitizeHeaders(res);
        return res.status(200).end();
      }

      const targetURL = req.query.url;

      if (!targetURL) {
        return res.status(400).json({
          success: false,
          error: 'Missing url parameter'
        });
      }

      // Validate URL
      let validURL;
      try {
        // Add protocol if missing
        const urlWithProtocol = targetURL.startsWith('http') 
          ? targetURL 
          : `https://${targetURL}`;
        validURL = new URL(urlWithProtocol);
      } catch (error) {
        return res.status(400).json({
          success: false,
          error: 'Invalid URL format'
        });
      }
      
      // Phase 20: Domain Blacklisting - Block tracking/analytics domains
      const blacklistedDomains = [
        'rocket.new',
        'application.rocket.new',
        'analytics.google.com',
        'googletagmanager.com'
      ];
      
      if (blacklistedDomains.some(domain => validURL.host.includes(domain))) {
        logger.info({ url: validURL.href }, '🚫 Blocked blacklisted domain');
        return res.status(204).end(); // No Content
      }
      
      // Phase 19: Detect Next.js RSC (React Server Component) requests
      // These need special handling - proxy directly without HTML modifications
      const isNextRSC = 
        validURL.pathname.includes('/_next/data/') ||
        validURL.searchParams.has('_rsc') ||
        req.headers['rsc'] === '1';
      
      if (isNextRSC) {
        // RSC requests MUST be proxied transparently
        const rscResponse = await fetch(validURL.href, {
          method: req.method,
          headers: {
            'User-Agent': req.headers['user-agent'] || 'Mozilla/5.0',
            'Accept': req.headers['accept'] || '*/*',
            'Accept-Language': req.headers['accept-language'] || 'en-US,en;q=0.9',
            'Referer': validURL.origin + '/',
            'Origin': validURL.origin,
            'Host': validURL.host,
            'RSC': '1',
            ...(req.headers.cookie && { 'Cookie': req.headers.cookie })
          }
        });
        
        sanitizeHeaders(res);
        const rscData = await rscResponse.arrayBuffer();
        res.set('Content-Type', rscResponse.headers.get('content-type') || 'text/x-component');
        return res.send(Buffer.from(rscData));
      }

      logger.info({ url: validURL.href }, 'Proxying URL');

      // Phase 19: Check if this is an asset request (not HTML page)
      const acceptHeader = req.headers['accept'] || '';
      const isAsset = isAssetRequest(validURL, acceptHeader);

      // Phase 19: Build request headers with proper spoofing
      const requestHeaders: Record<string, string> = {
        'User-Agent': req.headers['user-agent'] || 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Accept': acceptHeader || '*/*',
        'Accept-Language': 'en-US,en;q=0.5',
        'DNT': '1',
        'Connection': 'keep-alive',
        'Cache-Control': 'no-cache',
        // CRITICAL: Spoof origin and referer to match target
        'Origin': validURL.origin,
        'Referer': validURL.origin + '/',
        // CRITICAL: Replace Host header with target host (Next.js security bypass)
        'Host': validURL.host
      };
      
      // Set proper Sec-Fetch headers based on request type
      if (isAsset) {
        requestHeaders['Sec-Fetch-Dest'] = 'script';
        requestHeaders['Sec-Fetch-Mode'] = 'no-cors';
        requestHeaders['Sec-Fetch-Site'] = 'same-origin';
      } else {
        requestHeaders['Sec-Fetch-Dest'] = 'document';
        requestHeaders['Sec-Fetch-Mode'] = 'navigate';
        requestHeaders['Sec-Fetch-Site'] = 'none';
        requestHeaders['Upgrade-Insecure-Requests'] = '1';
      }

      // Copy cookies if present
      if (req.headers.cookie) {
        requestHeaders['Cookie'] = req.headers.cookie;
      }

      logger.info({ 
        url: validURL.href, 
        isAsset, 
        host: requestHeaders['Host'] 
      }, 'Fetching with spoofed headers');

      // Fetch the target URL
      const response = await fetch(validURL.href, {
        headers: requestHeaders,
        redirect: 'follow'
      });

      if (!response.ok) {
        logger.error({ 
          url: validURL.href, 
          status: response.status,
          statusText: response.statusText
        }, 'Fetch failed');
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      // Phase 21: CRITICAL - Get content type from TARGET response
      const contentType = response.headers.get('content-type') || '';
      
      logger.info({ 
        url: validURL.href, 
        contentType,
        isAsset,
        size: response.headers.get('content-length')
      }, 'Response received from target');
      
      // Phase 21: UNBREAKABLE RULE - Content-Type Isolation
      // Rule A: If Content-Type is NOT text/html, use Direct Stream Piping
      // Rule B: Only if Content-Type contains text/html, apply string manipulations
      
      const isHTML = contentType.toLowerCase().includes('text/html');
      const isJavaScript = contentType.toLowerCase().includes('javascript') || 
                          contentType.toLowerCase().includes('application/json');
      const isCSS = contentType.toLowerCase().includes('text/css');
      const isFont = contentType.toLowerCase().includes('font/');
      const isImage = contentType.toLowerCase().includes('image/');
      
      // Phase 19/20/21: Sanitize headers (remove security blocks, add CORS)
      sanitizeHeaders(res);
      
      // Phase 21: ABSOLUTE GUARD - If NOT HTML, NEVER touch the body
      if (!isHTML) {
        // DIRECT STREAM - No string conversion, no regex, no manipulation
        const arrayBuffer = await response.arrayBuffer();
        const buffer = Buffer.from(arrayBuffer);
        
        logger.info({ 
          url: validURL.href, 
          contentType,
          size: buffer.length,
          isJavaScript,
          isCSS,
          isFont,
          isImage
        }, '✓ Streaming non-HTML asset (zero-interference)');
        
        // Set EXACT content type from target (critical for JS/CSS)
        res.set('Content-Type', contentType || 'application/octet-stream');
        return res.send(buffer);
      }

      // Only reach here if Content-Type is text/html
      logger.info({ url: validURL.href, contentType }, 'Processing HTML document');
      
      let html = await response.text();

      // Get parent origin from query or default
      const parentOrigin = req.query.parentOrigin || 'http://localhost:32003';

      // Phase 19: MINIMAL HTML INJECTION - Only base tag + interceptor
      const targetOrigin = `${validURL.protocol}//${validURL.host}`;
      html = injectArtemisMinimal(html, targetOrigin, parentOrigin);
      
      // Set HTML content type
      res.set('Content-Type', 'text/html; charset=utf-8');

      logger.info({ 
        url: validURL.href, 
        htmlSize: html.length 
      }, '✓ HTML processed with minimal injection');

      res.send(html);

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to proxy URL';
      const errorStack = error instanceof Error ? error.stack : undefined;
      
      logger.error({ error: errorMessage, stack: errorStack }, 'Proxy error');

      res.status(500).json({
        success: false,
        error: errorMessage
      });
    }
  },

  /**
   * GET /api/proxy/interceptor.js
   * Serves the artemis-interceptor client script
   */
  async serveInterceptor(req: any, res: any) {
    try {
      const scriptPath = join(__dirname, '../public/artemis-interceptor.js');
      const script = readFileSync(scriptPath, 'utf-8');
      
      res.set({
        'Content-Type': 'application/javascript',
        'Cache-Control': 'no-cache'
      });
      
      res.send(script);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      logger.error({ error: errorMessage }, 'Failed to serve interceptor script');
      
      // Fallback: serve inline script
      res.set('Content-Type', 'application/javascript');
      res.send('console.log("Artemis Interceptor placeholder");');
    }
  },

  /**
   * GET /api/proxy/asset?url=ASSET_URL
   * Phase 16: Proxy assets (CSS, JS, images) to bypass CORS
   */
  async proxyAsset(req: any, res: any) {
    try {
      const assetURL = req.query.url;

      if (!assetURL) {
        return res.status(400).json({
          success: false,
          error: 'Missing url parameter'
        });
      }
      
      logger.info({ rawURL: assetURL }, 'Asset proxy request received');

      // Validate URL
      let validURL;
      try {
        validURL = new URL(assetURL);
      } catch (error) {
        logger.error({ assetURL, error }, 'Invalid asset URL');
        return res.status(400).json({
          success: false,
          error: 'Invalid URL format'
        });
      }

      logger.info({ url: validURL.href }, 'Proxying asset');

      // Phase 21: Detect if this is a Next.js image request
      const isNextImage = validURL.pathname.includes('/_next/image');

      // Phase 21: Build headers with proper spoofing for Next.js bypass
      const assetHeaders: Record<string, string> = {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Accept': req.headers['accept'] || '*/*', // Pass through original Accept
        'Referer': validURL.origin + '/', // Trailing slash important
        'Origin': validURL.origin,
        'Host': validURL.host, // CRITICAL: Spoof Host header for Next.js
        'Cache-Control': 'no-cache'
      };
      
      // For Next.js images, add specific headers
      if (isNextImage) {
        assetHeaders['Accept'] = 'image/webp,image/apng,image/*,*/*;q=0.8';
        assetHeaders['Sec-Fetch-Dest'] = 'image';
        assetHeaders['Sec-Fetch-Mode'] = 'no-cors';
        assetHeaders['Sec-Fetch-Site'] = 'same-origin';
      }

      logger.info({ 
        url: validURL.href,
        isNextImage,
        host: assetHeaders['Host']
      }, 'Fetching asset with spoofed headers');

      // Fetch the asset (node-fetch will auto-decompress gzip/deflate)
      const response = await fetch(validURL.href, {
        headers: assetHeaders
      });

      if (!response.ok) {
        logger.error({ 
          url: validURL.href, 
          status: response.status,
          statusText: response.statusText,
          isNextImage
        }, 'Asset fetch failed');
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      // Get content type
      const contentType = response.headers.get('content-type') || '';
      
      logger.info({ 
        url: validURL.href, 
        contentType,
        status: response.status 
      }, 'Asset fetched');
      
      // Phase 21: CRITICAL ERROR CHECK - Detect HTML being served as asset
      if (contentType.includes('text/html') && validURL.pathname.match(/\.(js|css|woff2?|ttf|otf|png|jpe?g|gif|svg|webp|avif)$/i)) {
        logger.error({ 
          url: validURL.href,
          pathname: validURL.pathname,
          expectedType: 'asset',
          gotType: 'text/html',
          targetOrigin: validURL.origin
        }, '🚨 CRITICAL: Server returned HTML instead of asset! This means the target URL is wrong or 404.');
        
        // Return empty content with proper type to prevent JS errors
        const ext = validURL.pathname.split('.').pop()?.toLowerCase();
        const mimeTypes: Record<string, string> = {
          'js': 'application/javascript',
          'css': 'text/css',
          'woff2': 'font/woff2',
          'woff': 'font/woff',
          'ttf': 'font/ttf',
          'png': 'image/png',
          'jpg': 'image/jpeg',
          'jpeg': 'image/jpeg',
          'gif': 'image/gif',
          'svg': 'image/svg+xml',
          'webp': 'image/webp'
        };
        
        res.set('Content-Type', mimeTypes[ext || 'js'] || 'text/plain');
        return res.status(404).send(`/* Asset not found: ${validURL.pathname} */`);
      }
      
      // Phase 21: Rewrite CSS files to proxy nested assets (fonts, images)
      if (contentType.includes('text/css') || contentType.includes('css')) {
        let css = await response.text();
        const targetOrigin = `${validURL.protocol}//${validURL.host}`;
        
        // Rewrite relative url() in CSS to use our proxy (RELATIVE PATH for same-origin)
        css = css.replace(/url\(['"]?(?!\/\/|http|data:)([^'")\s]+)['"]?\)/gi, (match, url) => {
          const cleanUrl = url.trim();
          const absoluteUrl = cleanUrl.startsWith('/')
            ? `${targetOrigin}${cleanUrl}`
            : `${targetOrigin}/${cleanUrl}`;
          // Use RELATIVE path to avoid CORS issues
          const proxiedUrl = `/api/proxy/asset?url=${encodeURIComponent(absoluteUrl)}`;
          return `url('${proxiedUrl}')`;
        });
        
        // Also handle absolute URLs in CSS
        css = css.replace(/url\(['"]?(https?:\/\/[^'")\s]+)['"]?\)/gi, (match, url) => {
          // Only proxy if same origin, otherwise let it fail naturally
          if (url.startsWith(targetOrigin)) {
            // Use RELATIVE path to avoid CORS issues
            const proxiedUrl = `/api/proxy/asset?url=${encodeURIComponent(url)}`;
            return `url('${proxiedUrl}')`;
          }
          return match;
        });
        
        res.set({
          'Content-Type': 'text/css',
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
          'Access-Control-Allow-Headers': '*',
          'Access-Control-Allow-Credentials': 'true',
          'Access-Control-Allow-Private-Network': 'true',
          'Timing-Allow-Origin': '*',
          'Cache-Control': 'public, max-age=31536000'
        });
        
        return res.send(css);
      }
      
      // Phase 21: For all other assets (fonts, images, JS), proxy as-is
      const arrayBuffer = await response.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);
      
      logger.info({
        url: validURL.href,
        size: buffer.length,
        originalContentType: contentType
      }, 'Streaming asset buffer');
      
      // Determine content type from URL extension if not provided
      let finalContentType = contentType || 'application/octet-stream';
      if (!contentType || contentType === 'application/octet-stream') {
        const ext = validURL.pathname.split('.').pop()?.toLowerCase();
        const mimeTypes: Record<string, string> = {
          'js': 'application/javascript',
          'mjs': 'application/javascript',
          'json': 'application/json',
          'css': 'text/css',
          'html': 'text/html',
          'htm': 'text/html',
          'png': 'image/png',
          'jpg': 'image/jpeg',
          'jpeg': 'image/jpeg',
          'gif': 'image/gif',
          'svg': 'image/svg+xml',
          'webp': 'image/webp',
          'avif': 'image/avif',
          'ico': 'image/x-icon',
          'woff2': 'font/woff2',
          'woff': 'font/woff',
          'ttf': 'font/ttf',
          'otf': 'font/otf',
          'eot': 'application/vnd.ms-fontobject'
        };
        if (ext && mimeTypes[ext]) {
          finalContentType = mimeTypes[ext];
        }
      }
      
      // Phase 21: Set EXACT content type and full CORS headers
      res.set({
        'Content-Type': finalContentType,
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
        'Access-Control-Allow-Headers': '*',
        'Access-Control-Allow-Credentials': 'true',
        'Access-Control-Allow-Private-Network': 'true',
        'Timing-Allow-Origin': '*',
        'Cache-Control': 'public, max-age=31536000'
      });
      
      logger.info({
        url: validURL.href,
        finalContentType,
        bufferSize: buffer.length
      }, '✓ Asset sent with proper headers');
      
      res.send(buffer);

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to proxy asset';
      logger.error({ error: errorMessage }, 'Asset proxy error');

      res.status(500).json({
        success: false,
        error: errorMessage
      });
    }
  }
};
