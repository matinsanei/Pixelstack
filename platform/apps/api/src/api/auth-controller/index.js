// apps/api/src/api/auth-controller/index.js
export { handleRegister, handleLogin } from "./handlers/email-password.handlers.js";
export { handleGoogleAuthRedirect, handleGoogleCallback } from "./handlers/google-oauth.handlers.js";
export { handleSendPhoneCode, handleRegisterWithPhone, handleLoginWithPhone } from "./handlers/phone.handlers.js";
export { handleVerifyEmail } from "./handlers/email-verification.handlers.js";
export { handleMagicLinkRequest, handleMagicLinkVerify } from "./handlers/magic-link.handlers.js";
export { handleRequestPhoneOtp, handleVerifyPhoneOtpAndLogin } from "./handlers/passwordless-phone.handlers.js";
export { handleCompleteProfile, handleGetUserProfile, handleClaimUsername, handleChangeUsername, handleUsernameAvailable, classifyUsernameProbe, sendClaimError } from "./handlers/profile.handlers.js";
export { handleRefreshToken, handleLogout } from "./handlers/session.handlers.js";
export { handleAuthenticationInitiation } from "./handlers/auth-init.handlers.js";
export { handleCreateFirstAdmin } from "./handlers/first-admin.handlers.js";
export { handleMobileAuthExchange } from "./handlers/mobile-auth.handlers.js";