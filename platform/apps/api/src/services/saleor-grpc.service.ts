/**
 * Saleor-Rust gRPC Bridge Service
 *
 * Provides a high-performance, strongly-typed gRPC bridge between Node.js API
 * and the Rustify Saleor core (:50051). Replaces slow Python HTTP GraphQL mutations
 * with sub-millisecond gRPC streaming/RPC calls while enforcing Defense-in-Depth Layer 1:
 * - Strict whole-integer quantity checks (rejects 0.1 float / fractional quantity exploits)
 * - Safe numeric variant ID extraction (from GraphQL relay base64 or raw integer)
 * - Connection pooling and HTTP/2 channel multiplexing
 */

import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as grpc from '@grpc/grpc-js';
import * as protoLoader from '@grpc/proto-loader';
import { logger } from '../utils/logger.js';
import { BadRequestError, InternalServerError, NotFoundError } from '../utils/ApiError.js';
import { fromGlobalId } from '../utils/saleor-id.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Resolve proto directory with resilient fallbacks
function resolveProtoDir(): string {
  const candidates = [
    process.env.SALEOR_PROTO_DIR,
    path.resolve(__dirname, '../../proto/saleor'),
    path.resolve(__dirname, '../../../../../saleor-rust/crates/proto/proto'),
    path.resolve(process.cwd(), 'proto/saleor'),
    path.resolve(process.cwd(), '../../saleor-rust/crates/proto/proto'),
    '/home/matin/Desktop/dev/PixelStack-Enterprise/saleor-rust/crates/proto/proto',
  ].filter(Boolean) as string[];

  for (const dir of candidates) {
    if (fs.existsSync(path.join(dir, 'checkout.proto'))) {
      return dir;
    }
  }

  throw new Error(
    `[SaleorGrpc] Could not locate Saleor proto definitions in any candidate directory: ${candidates.join(', ')}`
  );
}

const PROTO_DIR = resolveProtoDir();

// Load protobuf packages
function loadProto(fileName: string): protoLoader.PackageDefinition {
  const filePath = path.join(PROTO_DIR, fileName);
  return protoLoader.loadSync(filePath, {
    keepCase: false,
    longs: String,
    enums: String,
    defaults: true,
    oneofs: true,
    includeDirs: [PROTO_DIR],
  });
}

const checkoutPackageDef = loadProto('checkout.proto');
const authPackageDef = loadProto('auth.proto');

const checkoutProto = (grpc.loadPackageDefinition(checkoutPackageDef) as any).rustygod.checkout;
const authProto = (grpc.loadPackageDefinition(authPackageDef) as any).rustygod.auth;

const GRPC_ADDR = process.env.SALEOR_GRPC_ADDR || process.env.RUSTIFY_ADDR || '127.0.0.1:50051';

// gRPC Channel credentials & options
const grpcCredentials = grpc.credentials.createInsecure();
const grpcOptions = {
  'grpc.keepalive_time_ms': 30000,
  'grpc.keepalive_timeout_ms': 10000,
  'grpc.keepalive_permit_without_calls': 1,
  'grpc.http2.min_time_between_pings_ms': 10000,
  'grpc.http2.max_pings_without_data': 0,
  'grpc.max_receive_message_length': 32 * 1024 * 1024,
  'grpc.max_send_message_length': 32 * 1024 * 1024,
};

const GRPC_INTERNAL_TOKEN = process.env.RUSTIFY_GRPC_TOKEN || '';

function buildGrpcMetadata(): grpc.Metadata {
  const md = new grpc.Metadata();
  if (GRPC_INTERNAL_TOKEN) {
    md.set('x-internal-token', GRPC_INTERNAL_TOKEN);
  }
  return md;
}

let checkoutClientInstance: any = null;
let authClientInstance: any = null;

function getCheckoutClient() {
  if (!checkoutClientInstance) {
    checkoutClientInstance = new checkoutProto.CheckoutService(GRPC_ADDR, grpcCredentials, grpcOptions);
    logger.info(`[SaleorGrpc] Initialized CheckoutService client to ${GRPC_ADDR}`);
  }
  return checkoutClientInstance;
}

function getAuthClient() {
  if (!authClientInstance) {
    authClientInstance = new authProto.AuthService(GRPC_ADDR, grpcCredentials, grpcOptions);
    logger.info(`[SaleorGrpc] Initialized AuthService client to ${GRPC_ADDR}`);
  }
  return authClientInstance;
}

// =========================================================================
//  Defense-in-Depth Layer 1 Sanitizers & Validators
// =========================================================================

/**
 * Defense-in-Depth Layer 1: Strictly reject fractional, negative, zero or non-numeric quantities.
 * Prevents 0.1 float buying attacks or inventory corruption before hitting network/gRPC.
 */
export function validatePositiveIntegerQuantity(qty: unknown, fieldName: string = 'quantity'): number {
  const num = Number(qty);
  if (!Number.isFinite(num) || !Number.isInteger(num) || num < 1) {
    throw new BadRequestError(
      `Invalid ${fieldName}: must be a positive whole integer (received: ${qty}). Fractional quantities are strictly prohibited.`
    );
  }
  return num;
}

/**
 * Normalizes any variant identifier (e.g. GraphQL relay base64 "UHJvZHVjdFZhcmlhbnQ6Mzk5",
 * numeric string "399", or number 399) into the canonical string integer required by saleor-rust.
 */
export function normalizeVariantId(variantId: string | number): string {
  if (!variantId) {
    throw new BadRequestError('Variant ID is required');
  }

  if (typeof variantId === 'number') {
    if (!Number.isInteger(variantId) || variantId <= 0) {
      throw new BadRequestError(`Invalid numeric variant ID: ${variantId}`);
    }
    return String(variantId);
  }

  const trimmed = String(variantId).trim();
  if (/^\d+$/.test(trimmed)) {
    return trimmed;
  }

  const parsed = fromGlobalId(trimmed);
  if (parsed && Number.isInteger(parsed) && parsed > 0) {
    return String(parsed);
  }

  throw new BadRequestError(`Invalid variant ID format: ${variantId}`);
}

// =========================================================================
//  Typed Response Interfaces
// =========================================================================

export interface GrpcMoney {
  currency: string;
  amount: string;
}

export interface GrpcCheckoutLine {
  id?: string;
  variantId: string;
  quantity: number;
  unitPrice?: GrpcMoney;
  totalPrice?: GrpcMoney;
  isGift: boolean;
}

export interface GrpcCheckout {
  id: string;
  channel: string;
  email: string;
  currency: string;
  total?: GrpcMoney;
  subtotal?: GrpcMoney;
  discount?: GrpcMoney;
  voucherCode?: string;
  lines: GrpcCheckoutLine[];
}

export interface GrpcError {
  code: string;
  message: string;
  field: string;
}

export interface GrpcAuthTokens {
  accessToken: string;
  refreshToken: string;
  userId: string;
  isStaff: boolean;
}

// =========================================================================
//  Saleor gRPC Client API
// =========================================================================

export class SaleorGrpcService {
  /**
   * Create a new checkout directly in PostgreSQL via saleor-rust.
   */
  public static async createCheckout(
    channel: string,
    email: string = '',
    lines: Array<{ variantId: string | number; quantity: number }> = []
  ): Promise<GrpcCheckout> {
    const client = getCheckoutClient();

    const sanitizedLines = lines.map((l) => ({
      variantId: normalizeVariantId(l.variantId),
      quantity: validatePositiveIntegerQuantity(l.quantity),
      isGift: false,
    }));

    const created: GrpcCheckout = await new Promise((resolve, reject) => {
      client.CreateCheckout(
        { channel, email },
        buildGrpcMetadata(),
        (err: grpc.ServiceError | null, response: any) => {
          if (err) {
            logger.error(`[SaleorGrpc] CreateCheckout RPC failed: ${err.message}`);
            return reject(new InternalServerError(`gRPC CreateCheckout failed: ${err.message}`));
          }
          if (response.errors && response.errors.length > 0) {
            const first = response.errors[0];
            return reject(new BadRequestError(`Saleor error [${first.code}]: ${first.message}`));
          }
          if (!response.checkout) {
            return reject(new InternalServerError('Saleor returned empty checkout response'));
          }
          resolve(response.checkout);
        }
      );
    });

    // CreateCheckoutRequest proto only carries { channel, email }; persist lines via AddLines
    // so callers (e.g. createSaleorCheckout, applyVoucher) never end up with an empty checkout.
    if (sanitizedLines.length > 0) {
      return await this.addLines(created.id, lines);
    }
    return created;
  }

  /**
   * Load an existing checkout with dynamically recalculated promotions and totals.
   */
  public static async getCheckout(checkoutId: string): Promise<GrpcCheckout | null> {
    if (!checkoutId) throw new BadRequestError('checkoutId is required');
    const client = getCheckoutClient();

    return new Promise((resolve, reject) => {
      client.GetCheckout({ id: checkoutId }, buildGrpcMetadata(), (err: grpc.ServiceError | null, response: any) => {
        if (err) {
          logger.error(`[SaleorGrpc] GetCheckout RPC failed: ${err.message}`);
          return reject(new InternalServerError(`gRPC GetCheckout failed: ${err.message}`));
        }
        if (response.errors && response.errors.length > 0) {
          const first = response.errors[0];
          if (first.code === 'NOT_FOUND') return resolve(null);
          return reject(new BadRequestError(`Saleor error [${first.code}]: ${first.message}`));
        }
        resolve(response.checkout || null);
      });
    });
  }

  /**
   * Atomically add lines to checkout with stock validation & promotion refresh.
   */
  public static async addLines(
    checkoutId: string,
    lines: Array<{ variantId: string | number; quantity: number }>
  ): Promise<GrpcCheckout> {
    if (!checkoutId) throw new BadRequestError('checkoutId is required');
    if (!Array.isArray(lines) || lines.length === 0) {
      throw new BadRequestError('At least one line is required');
    }

    const client = getCheckoutClient();
    const sanitizedLines = lines.map((l) => ({
      variantId: normalizeVariantId(l.variantId),
      quantity: validatePositiveIntegerQuantity(l.quantity),
      isGift: false,
    }));

    return new Promise((resolve, reject) => {
      client.AddLines(
        { checkoutId, lines: sanitizedLines },
        buildGrpcMetadata(),
        (err: grpc.ServiceError | null, response: any) => {
          if (err) {
            logger.error(`[SaleorGrpc] AddLines RPC failed: ${err.message}`);
            return reject(new InternalServerError(`gRPC AddLines failed: ${err.message}`));
          }
          if (response.errors && response.errors.length > 0) {
            const first = response.errors[0];
            if (first.code === 'NOT_FOUND') {
              return reject(new NotFoundError(first.message));
            }
            return reject(new BadRequestError(`Saleor error [${first.code}]: ${first.message}`));
          }
          if (!response.checkout) {
            return reject(new InternalServerError('Saleor returned empty checkout response'));
          }
          resolve(response.checkout);
        }
      );
    });
  }

  /**
   * Atomically update a line's quantity in checkout.
   */
  public static async updateLine(
    checkoutId: string,
    variantId: string | number,
    quantity: number
  ): Promise<GrpcCheckout> {
    if (!checkoutId) throw new BadRequestError('checkoutId is required');
    const normalizedVariant = normalizeVariantId(variantId);
    const validQty = validatePositiveIntegerQuantity(quantity);

    const client = getCheckoutClient();

    return new Promise((resolve, reject) => {
      client.UpdateLine(
        { checkoutId, variantId: normalizedVariant, quantity: validQty },
        buildGrpcMetadata(),
        (err: grpc.ServiceError | null, response: any) => {
          if (err) {
            logger.error(`[SaleorGrpc] UpdateLine RPC failed: ${err.message}`);
            return reject(new InternalServerError(`gRPC UpdateLine failed: ${err.message}`));
          }
          if (response.errors && response.errors.length > 0) {
            const first = response.errors[0];
            if (first.code === 'NOT_FOUND') return reject(new NotFoundError(first.message));
            return reject(new BadRequestError(`Saleor error [${first.code}]: ${first.message}`));
          }
          if (!response.checkout) {
            return reject(new InternalServerError('Saleor returned empty checkout response'));
          }
          resolve(response.checkout);
        }
      );
    });
  }

  /**
   * Atomically remove a line from checkout.
   */
  public static async deleteLine(
    checkoutId: string,
    variantId: string | number
  ): Promise<GrpcCheckout> {
    if (!checkoutId) throw new BadRequestError('checkoutId is required');
    const normalizedVariant = normalizeVariantId(variantId);

    const client = getCheckoutClient();

    return new Promise((resolve, reject) => {
      client.DeleteLine(
        { checkoutId, variantId: normalizedVariant },
        buildGrpcMetadata(),
        (err: grpc.ServiceError | null, response: any) => {
          if (err) {
            logger.error(`[SaleorGrpc] DeleteLine RPC failed: ${err.message}`);
            return reject(new InternalServerError(`gRPC DeleteLine failed: ${err.message}`));
          }
          if (response.errors && response.errors.length > 0) {
            const first = response.errors[0];
            if (first.code === 'NOT_FOUND') return reject(new NotFoundError(first.message));
            return reject(new BadRequestError(`Saleor error [${first.code}]: ${first.message}`));
          }
          if (!response.checkout) {
            return reject(new InternalServerError('Saleor returned empty checkout response'));
          }
          resolve(response.checkout);
        }
      );
    });
  }

  /**
   * Apply a voucher code to checkout.
   */
  public static async applyVoucher(
    checkoutId: string,
    code: string
  ): Promise<{ checkout: GrpcCheckout; amount: string; voucherType: string }> {
    if (!checkoutId) throw new BadRequestError('checkoutId is required');
    if (!code || !code.trim()) throw new BadRequestError('Voucher code is required');

    const client = getCheckoutClient();

    return new Promise((resolve, reject) => {
      client.ApplyVoucher(
        { checkoutId, code: code.trim().toUpperCase() },
        buildGrpcMetadata(),
        (err: grpc.ServiceError | null, response: any) => {
          if (err) {
            logger.error(`[SaleorGrpc] ApplyVoucher RPC failed: ${err.message}`);
            return reject(new InternalServerError(`gRPC ApplyVoucher failed: ${err.message}`));
          }
          if (response.errors && response.errors.length > 0) {
            const first = response.errors[0];
            return reject(new BadRequestError(`Voucher error [${first.code}]: ${first.message}`));
          }
          if (!response.checkout) {
            return reject(new InternalServerError('Saleor returned empty checkout response'));
          }
          resolve({
            checkout: response.checkout,
            amount: response.amount,
            voucherType: response.voucherType,
          });
        }
      );
    });
  }

  /**
   * Trigger real-time order promotion re-evaluation.
   */
  public static async refreshOrderPromotion(
    checkoutId: string
  ): Promise<{ applied: string; ruleId: string; amount: string }> {
    if (!checkoutId) throw new BadRequestError('checkoutId is required');
    const client = getCheckoutClient();

    return new Promise((resolve, reject) => {
      client.RefreshOrderPromotion(
        { checkoutId },
        buildGrpcMetadata(),
        (err: grpc.ServiceError | null, response: any) => {
          if (err) {
            logger.error(`[SaleorGrpc] RefreshOrderPromotion RPC failed: ${err.message}`);
            return reject(new InternalServerError(`gRPC RefreshOrderPromotion failed: ${err.message}`));
          }
          resolve({
            applied: response.applied || 'none',
            ruleId: response.ruleId || '',
            amount: response.amount || '0',
          });
        }
      );
    });
  }

  /**
   * Complete checkout and convert to order atomically.
   */
  public static async completeCheckout(checkoutId: string): Promise<{ orderId: string }> {
    if (!checkoutId) throw new BadRequestError('checkoutId is required');
    const client = getCheckoutClient();

    return new Promise((resolve, reject) => {
      client.CompleteCheckout(
        { checkoutId },
        buildGrpcMetadata(),
        (err: grpc.ServiceError | null, response: any) => {
          if (err) {
            logger.error(`[SaleorGrpc] CompleteCheckout RPC failed: ${err.message}`);
            return reject(new InternalServerError(`gRPC CompleteCheckout failed: ${err.message}`));
          }
          if (response.errors && response.errors.length > 0) {
            const first = response.errors[0];
            return reject(new BadRequestError(`Checkout complete error [${first.code}]: ${first.message}`));
          }
          if (!response.orderId) {
            return reject(new InternalServerError('Saleor did not return an orderId upon completion'));
          }
          resolve({ orderId: response.orderId });
        }
      );
    });
  }

  /**
   * Authenticate against Saleor users directly with PBKDF2/bcrypt and RS256 token minting.
   */
  public static async login(email: string, password: string): Promise<GrpcAuthTokens> {
    if (!email || !password) throw new BadRequestError('Email and password are required');
    const client = getAuthClient();

    return new Promise((resolve, reject) => {
      client.Login({ email, password }, (err: grpc.ServiceError | null, response: any) => {
        if (err) {
          logger.error(`[SaleorGrpc] Login RPC failed: ${err.message}`);
          return reject(new InternalServerError(`gRPC Login failed: ${err.message}`));
        }
        if (response.errors && response.errors.length > 0) {
          const first = response.errors[0];
          return reject(new BadRequestError(`Auth error [${first.code}]: ${first.message}`));
        }
        resolve({
          accessToken: response.accessToken,
          refreshToken: response.refreshToken,
          userId: response.userId,
          isStaff: response.isStaff,
        });
      });
    });
  }

  /**
   * Verify an RS256 token against Saleor Rust core.
   */
  public static async verifyToken(
    token: string
  ): Promise<{ valid: boolean; userId: string; email: string; isStaff: boolean }> {
    if (!token) throw new BadRequestError('Token is required');
    const client = getAuthClient();

    return new Promise((resolve, reject) => {
      client.VerifyToken({ token }, (err: grpc.ServiceError | null, response: any) => {
        if (err) {
          logger.error(`[SaleorGrpc] VerifyToken RPC failed: ${err.message}`);
          return reject(new InternalServerError(`gRPC VerifyToken failed: ${err.message}`));
        }
        resolve({
          valid: Boolean(response.valid),
          userId: response.userId || '',
          email: response.email || '',
          isStaff: Boolean(response.isStaff),
        });
      });
    });
  }

  /**
   * Refresh an RS256 token pair.
   */
  public static async refreshToken(refreshToken: string): Promise<string> {
    if (!refreshToken) throw new BadRequestError('refreshToken is required');
    const client = getAuthClient();

    return new Promise((resolve, reject) => {
      client.RefreshToken({ refreshToken }, (err: grpc.ServiceError | null, response: any) => {
        if (err) {
          logger.error(`[SaleorGrpc] RefreshToken RPC failed: ${err.message}`);
          return reject(new InternalServerError(`gRPC RefreshToken failed: ${err.message}`));
        }
        if (response.errors && response.errors.length > 0) {
          const first = response.errors[0];
          return reject(new BadRequestError(`Refresh error [${first.code}]: ${first.message}`));
        }
        resolve(response.accessToken);
      });
    });
  }
}
