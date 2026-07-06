/**
 * @fileoverview JSend Response Utilities
 * @module utils/response
 * 
 * Implements JSend specification for consistent API responses.
 * Reference: https://github.com/omniti-labs/jsend
 */

import type { Response } from 'express';

export interface JSendSuccessResponse<T = unknown> {
  status: 'success';
  data: T;
  meta?: {
    timestamp: string;
    requestId?: string;
    duration?: number;
  };
}

export interface JSendFailResponse {
  status: 'fail';
  data: Record<string, unknown>;
  message?: string;
  code?: string;
}

export interface JSendErrorResponse {
  status: 'error';
  message: string;
  code?: string;
  data?: Record<string, unknown>;
  stack?: string;
}

export type JSendResponse = JSendSuccessResponse | JSendFailResponse | JSendErrorResponse;

/**
 * Send success response (2xx)
 */
export function sendSuccess<T>(
  res: Response,
  data: T,
  statusCode: number = 200,
  meta?: Record<string, unknown>
): void {
  const response: JSendSuccessResponse<T> = {
    status: 'success',
    data,
    meta: {
      timestamp: new Date().toISOString(),
      ...meta,
    },
  };

  res.status(statusCode).json(response);
}

/**
 * Send fail response (4xx - client errors)
 */
export function sendFail(
  res: Response,
  data: Record<string, unknown>,
  message?: string,
  statusCode: number = 400,
  code?: string
): void {
  const response: JSendFailResponse = {
    status: 'fail',
    data,
    ...(message && { message }),
    ...(code && { code }),
  };

  res.status(statusCode).json(response);
}

/**
 * Send error response (5xx - server errors)
 */
export function sendError(
  res: Response,
  message: string,
  statusCode: number = 500,
  code?: string,
  data?: Record<string, unknown>,
  stack?: string
): void {
  const response: JSendErrorResponse = {
    status: 'error',
    message,
    ...(code && { code }),
    ...(data && { data }),
    ...(process.env.NODE_ENV === 'development' && stack && { stack }),
  };

  res.status(statusCode).json(response);
}

/**
 * Response wrapper for paginated data
 */
export function sendPaginated<T>(
  res: Response,
  items: T[],
  page: number,
  limit: number,
  total: number
): void {
  const totalPages = Math.ceil(total / limit);
  
  sendSuccess(res, items, 200, {
    pagination: {
      page,
      limit,
      total,
      totalPages,
      hasNext: page < totalPages,
      hasPrev: page > 1,
    },
  });
}
