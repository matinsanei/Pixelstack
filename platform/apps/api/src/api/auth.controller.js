// Auth controller (file: apps/api/src/api/auth.controller.js)

// All handlers are re-exported from the auth-controller module
export {
  handleRegister,
  handleLogin,
  handleGoogleAuthRedirect,
  handleGoogleCallback,
  handleRefreshToken,
  handleSendPhoneCode,
  handleRegisterWithPhone,
  handleLoginWithPhone,
  handleVerifyEmail,
  handleMagicLinkRequest,
  handleMagicLinkVerify,
  handleRequestPhoneOtp,
  handleVerifyPhoneOtpAndLogin,
  handleCompleteProfile,
  handleClaimUsername,
  handleChangeUsername,
  handleUsernameAvailable,
  classifyUsernameProbe,
  sendClaimError,
  handleLogout,
  handleGetUserProfile,
  handleAuthenticationInitiation,
  handleCreateFirstAdmin,
  handleMobileAuthExchange,
} from "./auth-controller/index.js";
