/**
 * Response DTOs
 * Standard response formats
 */

export class SuccessResponse {
  constructor(data, message = 'Success') {
    this.success = true;
    this.message = message;
    this.data = data;
  }
}

export class PaginatedResponse extends SuccessResponse {
  constructor(data, pagination, message = 'Success') {
    super(data, message);
    this.pagination = pagination;
  }
}

export class ErrorResponse {
  constructor(message, statusCode = 500, details = null) {
    this.success = false;
    this.message = message;
    this.statusCode = statusCode;
    if (details) {
      this.details = details;
    }
  }
}

export default {
  SuccessResponse,
  PaginatedResponse,
  ErrorResponse
};
