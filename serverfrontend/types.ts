
export enum LogLevel {
  INFO = 'info',
  WARN = 'warn',
  ERROR = 'error',
  DEBUG = 'debug'
}

export interface LogEntry {
  id: string;
  timestamp: string;
  level: LogLevel;
  service: string;
  message: string;
}

export interface DockerContainer {
  id: string;
  name: string;
  status: 'running' | 'stopped' | 'restarting';
  image: string;
  cpuUsage: number;
  memUsage: number;
  memLimit: number;
}

export interface ApiRequest {
  id: string;
  timestamp: string;
  method: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';
  endpoint: string;
  statusCode: number;
  ipAddress: string;
  responseTime: number; // in ms
}

export interface DatabaseStatus {
  name: string;
  version: string;
  status: 'online' | 'offline' | 'connecting';
  connections: number;
  maxConnections: number;
  uptime: string;
}

export enum SecurityRiskLevel {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
  CRITICAL = 'critical'
}

export interface SecurityEvent {
  id: string;
  timestamp: string;
  type: string;
  riskLevel: SecurityRiskLevel;
  details: string;
  ipAddress: string;
}
