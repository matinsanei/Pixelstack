import jwt from "jsonwebtoken";
import NodeCache from "node-cache";
import * as tokenService from "./token.service.js";

const verifiedTokenCache = new NodeCache({
  stdTTL: 300,
  checkperiod: 60,
  useClones: false,
  maxKeys: 5000,
});

function getCacheKey(token: string, isRefreshToken: boolean): string {
  return `${isRefreshToken ? "refresh" : "access"}:${token}`;
}

function getTokenTtlSeconds(token: string): number {
  const decoded = jwt.decode(token) as { exp?: number } | null;
  if (!decoded?.exp) {
    return 300;
  }

  return Math.max(1, decoded.exp - Math.floor(Date.now() / 1000));
}

export function verifyTokenWithCache(
  token: string,
  isRefreshToken: boolean,
  secrets: tokenService.JWTSecrets,
): tokenService.TokenPayload {
  const cacheKey = getCacheKey(token, isRefreshToken);
  const cachedPayload =
    verifiedTokenCache.get<tokenService.TokenPayload>(cacheKey);

  if (cachedPayload) {
    return cachedPayload;
  }

  const payload = tokenService.verifyToken(token, isRefreshToken, secrets);
  verifiedTokenCache.set(cacheKey, payload, getTokenTtlSeconds(token));
  return payload;
}
