import { Request, Response, NextFunction } from "express";

/**
 * Higher-order function to wrap async express route handlers
 * to automatically catch errors and pass them to the error-handling middleware.
 */
const asyncHandler = (requestHandler: (req: Request, res: Response, next: NextFunction) => Promise<any>) => {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(requestHandler(req, res, next)).catch((err) => next(err));
  };
};

export { asyncHandler };
