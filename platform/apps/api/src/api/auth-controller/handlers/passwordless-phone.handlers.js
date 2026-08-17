// apps/api/src/api/auth-controller/handlers/passwordless-phone.handlers.js
import jwt from "jsonwebtoken";
import * as userService from "../../../services/auth-orchestrator.service.js";
import { injectedServices, JWT_EMAIL_VERIFICATION_SECRET } from "../config.js";
import { createSessionAndSetCookie, getSessionInfo } from "../helpers.js";
import { logger } from "../../../utils/logger.js";

export const handleRequestPhoneOtp = async (req, res, next) => {
  try {
    const { phone } = req.body;
    if (!phone) {
      throw new Error("Phone number is required.");
    }

    await userService.findUserByEmailOrPhone({ phone });
    const code = await injectedServices.codes.storeCode(phone); // 👈 await اضافه شد
    await injectedServices.sms.sendVerificationCode(phone, code);

    res.status(200).json({ success: true, message: "Login code sent to your phone." });
  } catch (error) {
    next(error);
  }
};

export const handleVerifyPhoneOtpAndLogin = async (req, res, next) => {
  try {
    const { phone, email, code, deviceId } = req.body;
    const identifier = email || phone;
    if (!identifier || !code || !deviceId) {
      const error = new Error("Phone/email, code, and deviceId are required.");
      error.statusCode = 400;
      throw error;
    }

    const isValid = await injectedServices.codes.verifyCode(identifier, code); // 👈 await اضافه شد
    if (!isValid) {
      const error = new Error("Invalid or expired login code.");
      error.statusCode = 400;
      throw error;
    }

    // The code is now proven correct. Only at this point may a phone that is
    // not registered yet get an (inactive) account — never on code request.
    let user;
    try {
      user = await userService.findUserByEmailOrPhone(
        email ? { email } : { phone }
      );
    } catch (error) {
      if (email) throw error; // emails must pre-exist (initiate rejects them)
      user = await userService.findOrCreateInactiveUserByPhone(phone);
    }

    if (user.status === "inactive") {
      await userService.activateUserAccount(user.id);

      const completeProfileToken = jwt.sign(
        { userId: user.id, action: "complete-profile" },
        JWT_EMAIL_VERIFICATION_SECRET,
        { expiresIn: "1h" }
      );

      return res.status(200).json({
        success: true,
        message: "Phone number verified. Please complete your profile.",
        nextStep: "complete-profile",
        token: completeProfileToken,
      });
    } else {
      const sessionInfo = getSessionInfo(req);
      const { accessToken } = await createSessionAndSetCookie(res, user, sessionInfo, deviceId, "otp");

      return res.status(200).json({
        success: true,
        message: "Successfully logged in.",
        nextStep: "dashboard",
        accessToken,
      });
    }
  } catch (error) {
    next(error);
  }
};