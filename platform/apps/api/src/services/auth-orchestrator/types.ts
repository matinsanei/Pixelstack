// apps/api/src/services/auth-orchestrator/types.ts

export interface User {
  id: string;
  email?: string | null;
  phone?: string | null;
  passwordHash?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  profileImage?: string | null;
  avatarUrl?: string | null;
  isActive: boolean;
  isVerified: boolean;
  role: string;
  metadata: any;
  saleorId?: string | null;
  strapiId?: string | null;
  createdAt: Date;
  updatedAt: Date;
  lastLogin?: Date | null;
  // Legacy compatibility
  _id?: string;
  status?: string;
  roles?: string[];
  authMethods?: any;
  external?: any;
}

export interface Session {
  id: string;
  userId: string;
  token: string;
  refreshToken?: string | null;
  deviceInfo: any;
  ipAddress?: string | null;
  userAgent?: string | null;
  expiresAt: Date;
  createdAt: Date;
  lastActivity: Date;
  // Legacy compatibility
  _id?: string;
}

export interface SessionInfo {
  ipAddress?: string;
  userAgent?: string;
}

export interface InjectedServices {
  config: any;
  saleor: any;
  email: any;
  sms: any;
  codes: any;
}