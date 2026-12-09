import fetch from 'node-fetch';
import { logger } from '../utils/logger.js';

interface TokenState {
  accessToken: string;
  refreshToken: string;
  expiresAt: number; // unix timestamp in ms
}

const TOKEN_REFRESH_MUTATION = `
  mutation TokenRefresh($refreshToken: String!) {
    tokenRefresh(refreshToken: $refreshToken) {
      token
      refreshToken
      errors {
        field
        message
        code
      }
    }
  }
`;

/**
 * SaleorTokenRotationService
 *
 * Ephemeral zero-config, zero-env, zero-database token rotation & handshake service.
 * - Discovers Saleor engine dynamically (http://saleor-api:8000, 127.0.0.1:8000, etc.)
 * - Performs initial internal handshake via /internal/token
 * - Manages memory-only token cache (no DB tables required)
 * - Automatically rotates tokens using standard Saleor refreshToken before expiry
 * - Auto-renegotiates if Saleor restarts and generates new ephemeral keys
 */
export class SaleorTokenRotationService {
  private static instance: SaleorTokenRotationService;
  private state: TokenState = {
    accessToken: '',
    refreshToken: '',
    expiresAt: 0,
  };
  private rotationPromise: Promise<string> | null = null;

  public static getInstance(): SaleorTokenRotationService {
    if (!SaleorTokenRotationService.instance) {
      SaleorTokenRotationService.instance = new SaleorTokenRotationService();
    }
    return SaleorTokenRotationService.instance;
  }

  /**
   * Normalizes engine base URL (e.g. "http://saleor-api:8000/graphql/" -> "http://saleor-api:8000")
   */
  public getEngineBaseUrl(engineUrl?: string): string {
    const raw = engineUrl || process.env.SALEOR_API_URL || 'http://saleor-api:8000';
    try {
      const u = new URL(raw);
      return `${u.protocol}//${u.host}`;
    } catch {
      return raw.replace(/\/graphql\/?$/, '').replace(/\/+$/, '');
    }
  }

  /**
   * Retrieves the current active access token. Automatically rotates or handshakes if needed.
   */
  public async getValidAccessToken(engineUrl?: string): Promise<string> {
    const now = Date.now();
    // If token exists and has more than 30s remaining, return it immediately
    if (this.state.accessToken && this.state.expiresAt - now > 30_000) {
      return this.state.accessToken;
    }

    // Coalesce concurrent rotation requests into a single in-flight promise
    if (!this.rotationPromise) {
      this.rotationPromise = this.rotate(engineUrl).finally(() => {
        this.rotationPromise = null;
      });
    }
    return this.rotationPromise;
  }

  /**
   * Forces token rotation (e.g., when a request returns 401 unauthenticated).
   */
  public async forceRotate(engineUrl?: string): Promise<string> {
    this.state.expiresAt = 0;
    if (!this.rotationPromise) {
      this.rotationPromise = this.rotate(engineUrl).finally(() => {
        this.rotationPromise = null;
      });
    }
    return this.rotationPromise;
  }

  /**
   * Rotates token using refreshToken first; falls back to internal handshake if needed.
   */
  private async rotate(engineUrl?: string): Promise<string> {
    const base = this.getEngineBaseUrl(engineUrl);

    // 1. Try tokenRefresh mutation with existing refreshToken
    if (this.state.refreshToken) {
      try {
        const refreshResp = await this.executeRefreshMutation(base, this.state.refreshToken);
        if (refreshResp?.token) {
          this.state.accessToken = refreshResp.token;
          if (refreshResp.refreshToken) {
            this.state.refreshToken = refreshResp.refreshToken;
          }
          this.state.expiresAt = Date.now() + 240_000; // 4 minutes
          logger.info('[SaleorTokenRotation] Successfully refreshed access token via refreshToken.');
          return this.state.accessToken;
        }
      } catch (err: any) {
        logger.debug(`[SaleorTokenRotation] Refresh mutation attempt failed (${err.message}), falling back to internal handshake.`);
      }
    }

    // 2. Perform internal handshake via /internal/token
    const candidates = [
      `${base}/internal/token`,
      'http://saleor-api:8000/internal/token',
      'http://127.0.0.1:8000/internal/token',
      'http://localhost:8000/internal/token',
    ].filter((v, i, a) => a.indexOf(v) === i);

    for (const endpoint of candidates) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 5000);
        try {
          const resp = await fetch(endpoint, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...(process.env.INTERNAL_TOKEN_SECRET
                ? { 'X-Internal-Token-Secret': process.env.INTERNAL_TOKEN_SECRET }
                : {}),
            },
            signal: controller.signal,
          });
          if (resp.ok) {
            const body: any = await resp.json();
            if (body?.token) {
              this.state.accessToken = body.token;
              this.state.refreshToken = body.refreshToken || '';
              const ttlMs = (body.expires_in || 300) * 1000;
              this.state.expiresAt = Date.now() + Math.max(ttlMs - 60_000, 60_000);
              logger.info(`[SaleorTokenRotation] Handshake successful with ${endpoint}. Active token acquired.`);
              return this.state.accessToken;
            }
          }
        } finally {
          clearTimeout(timeoutId);
        }
      } catch (e: any) {
        logger.debug(`[SaleorTokenRotation] Handshake attempt on ${endpoint} error: ${e.message}`);
      }
    }

    // 3. Fallback: Check if environment or secret has token
    if (process.env.SALEOR_ADMIN_AUTH_TOKEN) {
      this.state.accessToken = process.env.SALEOR_ADMIN_AUTH_TOKEN;
      this.state.expiresAt = Date.now() + 300_000;
      return this.state.accessToken;
    }

    throw new Error('[SaleorTokenRotation] Unable to rotate or acquire Saleor token from engine.');
  }

  private async executeRefreshMutation(base: string, refreshToken: string): Promise<any> {
    const url = `${base}/graphql`;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);
    try {
      const resp = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: TOKEN_REFRESH_MUTATION,
          variables: { refreshToken },
        }),
        signal: controller.signal,
      });
      const text = await resp.text();
      const data = JSON.parse(text);
      return data?.data?.tokenRefresh;
    } finally {
      clearTimeout(timeoutId);
    }
  }
}

export const saleorTokenRotation = SaleorTokenRotationService.getInstance();
