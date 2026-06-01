// apps/api/src/api/auth-controller/handlers/auth-init.handlers.js
import * as userService from "../../../services/auth-orchestrator.service.js";
import { injectedServices } from "../config.js";

export const handleAuthenticationInitiation = async (req, res, next) => {
  try {
    const { identifier } = req.body;
    if (!identifier) {
      const error = new Error("Email or phone number is required.");
      error.statusCode = 400;
      throw error;
    }

    await userService.initiateAuthProcess(identifier, injectedServices);

    res.status(200).json({
      success: true,
      message: "Authentication process initiated. Please check your email or SMS.",
    });
  } catch (error) {
    next(error);
  }
};