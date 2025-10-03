import { LogLevel, SecurityRiskLevel, DockerContainer, LogEntry, ApiRequest, DatabaseStatus, SecurityEvent } from '../types';

// --- Mock Data Generators ---

const SERVICES = [
    'strapi-backend', 'user-frontend', 'admin-frontend', 'database-proxy', 'nginx',
    'postgres-db', 'redis-cache', 'prometheus', 'grafana', 'portainer',
    'worker-1', 'worker-2', 'scheduler-service'
];
const LOG_MESSAGES = {
  info: ['User logged in successfully', 'Request processed in 25ms', 'Database connection established', 'Cache cleared', 'New user registered'],
  warn: ['High memory usage detected', 'API response time exceeded 500ms', 'Disk space is nearing capacity (85%)', 'Redis connection timeout'],
  error: ['Failed to connect to database', 'User authentication failed: Invalid token', 'Critical error in payment processing', 'Container crashed: OOMKilled', 'Failed to write to disk']
};
const IP_ADDRESSES = ['192.168.1.101', '203.0.113.45', '172.16.0.5', '10.0.0.1', '8.8.8.8', '1.1.1.1'];
const ENDPOINTS = ['/api/users', '/api/posts', '/auth/local', '/api/orders', '/uploads', '/api/products', '/api/health'];
const SECURITY_EVENTS = {
  low: [{ type: 'Failed Login Attempt', details: 'Invalid password for user: admin' }],
  medium: [{ type: 'Port Scan Detected', details: 'Nmap scan from suspicious IP' }],
  high: [{ type: 'SQL Injection Attempt', details: "Attempted query: ' OR 1=1; --" }],
  critical: [{ type: 'Root Access Attempt', details: 'SSH brute-force attack detected' }]
};

const getRandom = <T,>(arr: readonly T[]): T => arr[Math.floor(Math.random() * arr.length)];
const getRandomInt = (min: number, max: number): number => Math.floor(Math.random() * (max - min + 1)) + min;

const generateId = (): string => Math.random().toString(36).substring(2, 10);

const generateMockContainers = (): DockerContainer[] => [
  { id: generateId(), name: 'strapi-backend', status: 'running', image: 'strapi/strapi:latest', cpuUsage: getRandomInt(10, 50), memUsage: getRandomInt(256, 1024), memLimit: 2048 },
  { id: generateId(), name: 'user-frontend', status: 'running', image: 'node:18-alpine', cpuUsage: getRandomInt(5, 20), memUsage: getRandomInt(128, 512), memLimit: 1024 },
  { id: generateId(), name: 'admin-frontend', status: 'running', image: 'node:18-alpine', cpuUsage: getRandomInt(5, 15), memUsage: getRandomInt(128, 256), memLimit: 1024 },
  { id: generateId(), name: 'postgres-db', status: 'running', image: 'postgres:15', cpuUsage: getRandomInt(20, 70), memUsage: getRandomInt(1024, 4096), memLimit: 8192 },
  { id: generateId(), name: 'redis-cache', status: 'running', image: 'redis:latest', cpuUsage: getRandomInt(2, 10), memUsage: getRandomInt(64, 256), memLimit: 512 },
  { id: generateId(), name: 'nginx', status: 'running', image: 'nginx:latest', cpuUsage: getRandomInt(1, 5), memUsage: getRandomInt(32, 128), memLimit: 256 },
  { id: generateId(), name: 'prometheus', status: 'running', image: 'prom/prometheus:latest', cpuUsage: getRandomInt(15, 40), memUsage: getRandomInt(512, 1536), memLimit: 2048 },
  { id: generateId(), name: 'grafana', status: 'running', image: 'grafana/grafana:latest', cpuUsage: getRandomInt(10, 30), memUsage: getRandomInt(256, 768), memLimit: 1024 },
  { id: generateId(), name: 'portainer', status: 'running', image: 'portainer/portainer-ce:latest', cpuUsage: getRandomInt(2, 8), memUsage: getRandomInt(64, 128), memLimit: 512 },
  { id: generateId(), name: 'worker-1', status: 'running', image: 'node:18-alpine', cpuUsage: getRandomInt(30, 80), memUsage: getRandomInt(512, 1024), memLimit: 2048 },
  { id: generateId(), name: 'worker-2', status: 'restarting', image: 'node:18-alpine', cpuUsage: getRandomInt(50, 90), memUsage: getRandomInt(800, 1500), memLimit: 2048 },
  { id: generateId(), name: 'scheduler-service', status: 'running', image: 'node:18-alpine', cpuUsage: getRandomInt(5, 15), memUsage: getRandomInt(128, 256), memLimit: 1024 },
  { id: generateId(), name: 'database-proxy', status: 'stopped', image: 'haproxy:latest', cpuUsage: 0, memUsage: 0, memLimit: 256 },
];

const generateMockLogs = (count: number): LogEntry[] => {
  return Array.from({ length: count }, () => {
    const level = getRandom([LogLevel.INFO, LogLevel.INFO, LogLevel.INFO, LogLevel.WARN, LogLevel.ERROR, LogLevel.DEBUG]);
    return {
      id: generateId(),
      timestamp: new Date(Date.now() - getRandomInt(0, 86400000)).toISOString(),
      level,
      service: getRandom(SERVICES),
      message: level === LogLevel.DEBUG ? 'Debug trace information' : getRandom(LOG_MESSAGES[level] || LOG_MESSAGES.info)
    };
  }).sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
};


const generateMockRequests = (count: number): ApiRequest[] => {
    return Array.from({ length: count }, () => ({
        id: generateId(),
        timestamp: new Date(Date.now() - getRandomInt(0, 3600000)).toISOString(),
        method: getRandom(['GET', 'POST', 'PUT', 'DELETE', 'PATCH'] as const),
        endpoint: getRandom(ENDPOINTS),
        statusCode: getRandom([200, 201, 204, 400, 401, 404, 500]),
        ipAddress: getRandom(IP_ADDRESSES),
        responseTime: getRandomInt(10, 800)
    })).sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
};

const generateMockDbStatus = (): DatabaseStatus => ({
  name: "PostgreSQL",
  version: "15.3",
  status: 'online',
  connections: getRandomInt(20, 80),
  maxConnections: 100,
  uptime: `${getRandomInt(1, 30)}d ${getRandomInt(0, 23)}h ${getRandomInt(0, 59)}m`
});

const generateMockSecurityEvents = (count: number): SecurityEvent[] => {
  return Array.from({ length: count }, () => {
    const riskLevel = getRandom([SecurityRiskLevel.LOW, SecurityRiskLevel.MEDIUM, SecurityRiskLevel.HIGH, SecurityRiskLevel.CRITICAL]);
    const eventTemplate = getRandom(SECURITY_EVENTS[riskLevel]);
    return {
        id: generateId(),
        timestamp: new Date(Date.now() - getRandomInt(0, 86400000)).toISOString(),
        riskLevel,
        type: eventTemplate.type,
        details: eventTemplate.details,
        ipAddress: getRandom(IP_ADDRESSES)
    }
  }).sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
};


// --- Mock API Functions ---

const simulateNetworkDelay = <T,>(data: T): Promise<T> => {
    return new Promise(resolve => setTimeout(() => resolve(data), getRandomInt(300, 800)));
};

export const fetchContainers = (): Promise<DockerContainer[]> => simulateNetworkDelay(generateMockContainers());
export const fetchLogs = (): Promise<LogEntry[]> => simulateNetworkDelay(generateMockLogs(250)); // Increased log count
export const fetchApiRequests = (): Promise<ApiRequest[]> => simulateNetworkDelay(generateMockRequests(150));
export const fetchDatabaseStatus = (): Promise<DatabaseStatus> => simulateNetworkDelay(generateMockDbStatus());
export const fetchSecurityEvents = (): Promise<SecurityEvent[]> => simulateNetworkDelay(generateMockSecurityEvents(50));