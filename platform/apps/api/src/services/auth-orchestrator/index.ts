// apps/api/src/services/auth-orchestrator/index.ts
export { registerWithEmailPassword, registerWithPhone, findOrCreateInactiveUserByPhone, createUserByPhoneAndComplete, createUserByEmailAndComplete } from './user-registration.service.js';
export {
  loginWithEmailPassword,
  loginWithPhonePassword,
  loginWithUsernamePassword,
  loginWithPassword,
  classifyPasswordIdentifier,
  normalizeLoginUsername,
} from './user-login.service.js';
export { findOrCreateUserByGoogle } from './google-oauth.service.js';
export { createSession, findUserByValidSession } from './session-management.service.js';
export { findUserById, findUserByEmailOrPhone } from './user-query.service.js';
export { activateUserAccount } from './user-activation.service.js';
export { isTrustedDevice } from './device-trust.service.js';
export { completeUserProfile } from './profile-management.service.js';
export { initiateAuthProcess } from './auth-initiation.service.js';