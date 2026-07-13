// Auth controller (file: apps/api/src/api/auth.controller.js)

// تمام handlerها از ماژول auth-controller صادر می‌شوند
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
  handleLogout,
  handleGetUserProfile,
  handleAuthenticationInitiation,
  handleCreateFirstAdmin,
} from "./auth-controller/index.js";