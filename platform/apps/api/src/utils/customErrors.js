// Base class for all predictable application errors
class AppError extends Error {
    constructor(message, statusCode) {
      super(message);
      this.statusCode = statusCode;
      // This field separates operational errors (e.g. bad user input)
      // from real, unexpected bugs in the code
      this.isOperational = true;

      Error.captureStackTrace(this, this.constructor);
    }
  }

  // Specific error for invalid requests (Validation Errors)
  export class BadRequestError extends AppError {
    constructor(message = 'Bad Request', errors) {
      super(message, 400);
      this.errors = errors; // array of validation errors
    }
  }

  // ✅ FIX: Add and export NotFoundError class
  // This error is used when a resource (e.g., a product) cannot be found
  export class NotFoundError extends AppError {
      constructor(message = 'Resource not found') {
          super(message, 404);
      }
  }

  // You can add additional custom errors here
  export class UnauthorizedError extends AppError {
      constructor(message = 'Authentication failed') {
          super(message, 401);
      }
  }