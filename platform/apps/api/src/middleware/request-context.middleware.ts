// src/middleware/request-context.middleware.ts
//
// Extracts x-pixelstack-channel and x-pixelstack-locale from incoming HTTP
// headers and injects a typed RequestContext into the async execution chain.
// Downstream services call RequestContextStore.get() to read the context
// without needing it passed as a function parameter.

import { Request, Response, NextFunction } from 'express';
import { RequestContextStore } from '../core/request-context.js';
import { resolveShop } from '../config/shops.js';

const HEADER_CHANNEL = 'x-pixelstack-channel';
const HEADER_LOCALE  = 'x-pixelstack-locale';
const HEADER_SHOP    = 'x-pixelstack-shop';

const DEFAULT_CHANNEL = process.env.CHANNEL || 'default-channel';
const DEFAULT_LOCALE  = process.env.LOCALE  || 'en';

export function requestContextMiddleware(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  const channelSlug =
    ((req.headers[HEADER_CHANNEL] as string | undefined) || DEFAULT_CHANNEL).trim();
  const locale =
    ((req.headers[HEADER_LOCALE] as string | undefined) || DEFAULT_LOCALE).trim();
  // Fleet: explicit shop header wins, then ?shop= query (server-rendered
  // pages and browser fetches that cannot set headers), else
  // channel/domain mapping, else the default shop (== pre-fleet behavior
  // when SHOPS_JSON is unset). Selecting a tenant is safe: authorization
  // (JWT shop claim, RLS) is enforced independently downstream.
  const queryShop =
    typeof req.query?.shop === "string" && req.query.shop.trim()
      ? req.query.shop
      : undefined;
  const shop = resolveShop({
    shopId:
      (req.headers[HEADER_SHOP] as string | undefined) || queryShop,
    channelSlug,
    host: req.headers.host as string | undefined,
  });

  // Run the rest of the middleware chain inside the async context so all
  // downstream handlers (auth, route handlers, services) inherit it.
  RequestContextStore.run({ channelSlug, locale, shopId: shop.id }, () => next());
}
