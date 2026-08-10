// src/middleware/request-context.middleware.ts
//
// Extracts x-pixelstack-channel and x-pixelstack-locale from incoming HTTP
// headers and injects a typed RequestContext into the async execution chain.
// Downstream services call RequestContextStore.get() to read the context
// without needing it passed as a function parameter.

import { Request, Response, NextFunction } from 'express';
import { RequestContextStore } from '../core/request-context.js';

const HEADER_CHANNEL = 'x-pixelstack-channel';
const HEADER_LOCALE  = 'x-pixelstack-locale';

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

  // Run the rest of the middleware chain inside the async context so all
  // downstream handlers (auth, route handlers, services) inherit it.
  RequestContextStore.run({ channelSlug, locale }, () => next());
}
