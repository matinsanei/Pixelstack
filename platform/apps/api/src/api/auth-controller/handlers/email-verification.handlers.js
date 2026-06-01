// apps/api/src/api/auth-controller/handlers/email-verification.handlers.js
import jwt from "jsonwebtoken";
import * as userService from "../../../services/auth-orchestrator.service.js";
import { JWT_EMAIL_VERIFICATION_SECRET } from "../config.js";
import { logger } from "../../../utils/logger.js";

export const handleVerifyEmail = async (req, res, next) => {
  logger.info("--- Verification process started ---");
  try {
    const { token } = req.query;
    if (!token) {
      logger.error("Verification failed: Token is missing from query.");
      const err = new Error("Verification token is missing.");
      err.statusCode = 400;
      return next(err);
    }

    const decoded = jwt.verify(token, JWT_EMAIL_VERIFICATION_SECRET);
    await userService.activateUserAccount(decoded.userId);

    const successPageHtml = `
      <!DOCTYPE html>
      <html lang="en" dir="ltr">
        <head>
          <meta charset="UTF-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>Your email has been successfully verified</title>
          <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;700&display=swap" rel="stylesheet">
          <style>
            body { display: flex; justify-content: center; align-items: center; min-height: 100vh; margin: 0; background-color: #E3F2FD; font-family: 'Inter', system-ui, sans-serif; }
            .card { background-color: #FFFFFF; padding: 2.5rem; border-radius: 1rem; box-shadow: 0 8px 30px rgba(0,0,0,0.12); text-align: center; max-width: 400px; width: 90%; animation: fadeIn 0.5s ease-out; }
            @keyframes fadeIn { from { opacity: 0; transform: translateY(20px); } to { opacity: 1; transform: translateY(0); } }
            .icon { color: #28a745; font-size: 5rem; line-height: 1; }
            h1 { font-size: 1.75rem; color: #155724; margin-bottom: 1rem; margin-top: 1rem; }
            p { font-size: 1rem; color: #546E7A; line-height: 1.6; margin-bottom: 2rem; }
            .button { display: inline-block; background-color: #007bff; color: #FFFFFF; padding: 0.8rem 2rem; border-radius: 0.5rem; text-decoration: none; font-weight: 700; transition: background-color 0.3s, transform 0.2s; }
            .button:hover { background-color: #0056b3; transform: translateY(-2px); }
          </style>
        </head>
        <body>
          <div class="card">
            <div class="icon">✓</div>
            <h1>Verified!</h1>
            <p>Your account has been successfully activated. You can now sign in.</p>
            <a class="button" href="http://localhost:3001/login">Sign in to your account</a>
          </div>
        </body>
      </html>
    `;

    return res.status(200).send(successPageHtml);
  } catch (error) {
    logger.error("--- ERROR caught during verification process ---", error);
    const err = new Error("Invalid or expired verification link.");
    err.statusCode = 400;
    return next(err);
  }
};