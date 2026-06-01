// apps/api/src/services/auth-orchestrator.service.ts
// Complete Auth Service - Migrated from MongoDB/Mongoose to PostgreSQL/Drizzle
// This file is now an orchestrator that re-exports all functions from the auth-orchestrator directory

import {
  registerWithEmailPassword,
  registerWithPhone,
  loginWithEmailPassword,
  loginWithPhonePassword,
  findOrCreateUserByGoogle,
  createSession,
  findUserByValidSession,
  findUserById,
  findUserByEmailOrPhone,
  activateUserAccount,
  isTrustedDevice,
  completeUserProfile,
  initiateAuthProcess,
} from './auth-orchestrator/index.js';

export {
  registerWithEmailPassword,
  registerWithPhone,
  loginWithEmailPassword,
  loginWithPhonePassword,
  findOrCreateUserByGoogle,
  createSession,
  findUserByValidSession,
  findUserById,
  findUserByEmailOrPhone,
  activateUserAccount,
  isTrustedDevice,
  completeUserProfile,
  initiateAuthProcess,
};

export default {
  registerWithEmailPassword,
  registerWithPhone,
  loginWithEmailPassword,
  loginWithPhonePassword,
  findOrCreateUserByGoogle,
  createSession,
  findUserByValidSession,
  findUserById,
  findUserByEmailOrPhone,
  activateUserAccount,
  isTrustedDevice,
  completeUserProfile,
  initiateAuthProcess,
};