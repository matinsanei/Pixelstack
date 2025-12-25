import { DockerContainer, LogEntry, ApiRequest, DatabaseStatus, SecurityEvent } from '../types';
import { generateMockContainers, generateMockLogs, generateMockRequests, generateMockDbStatus, generateMockSecurityEvents, simulateNetworkDelay } from './mockData';

// Lightweight shim around centralized mock data (keeps previous API surface)
export const fetchContainers = (): Promise<DockerContainer[]> => simulateNetworkDelay(generateMockContainers());
export const fetchLogs = (): Promise<LogEntry[]> => simulateNetworkDelay(generateMockLogs(250));
export const fetchApiRequests = (): Promise<ApiRequest[]> => simulateNetworkDelay(generateMockRequests(150));
export const fetchDatabaseStatus = (): Promise<DatabaseStatus> => simulateNetworkDelay(generateMockDbStatus());
export const fetchSecurityEvents = (): Promise<SecurityEvent[]> => simulateNetworkDelay(generateMockSecurityEvents(50));

// --- Setup mocks ---
export const fetchEnvFile = () => simulateNetworkDelay({ filename: '.env.local', content: 'REACT_APP_API_URL=/api\nREACT_APP_USE_MOCKS=true\n' });
export const writeEnvFile = (content: string) => simulateNetworkDelay({ ok: true, message: 'Environment saved (mock).' });
export const restartSystem = (scope: string) => simulateNetworkDelay({ ok: true, message: `Mock: Restart triggered for ${scope}` });

// --- Certificate mocks ---
let mockCertStore: Array<{ id: string; name: string; issuedTo: string; expiresAt: string; valid: boolean; content: string }> = [
  { id: 'cert-1', name: 'example.com', issuedTo: 'Example, Inc', expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24 * 365).toISOString(), valid: true, content: '---BEGIN CERT---\nmock-cert-data\n---END CERT---' },
  { id: 'cert-2', name: 'api.example.com', issuedTo: 'Example API', expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24 * 30).toISOString(), valid: true, content: '---BEGIN CERT---\nmock-api-cert\n---END CERT---' },
];

export const fetchCertificates = () => simulateNetworkDelay(mockCertStore.slice());
export const uploadCertificate = (name: string, content: string) => simulateNetworkDelay(() => {
  const newCert = { id: `cert-${Date.now()}`, name, issuedTo: 'Uploaded', expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24 * 365).toISOString(), valid: true, content };
  mockCertStore = [newCert, ...mockCertStore];
  return { ok: true, message: 'Certificate uploaded (mock).', cert: newCert };
});

export const validateCertificate = (id: string) => simulateNetworkDelay(() => {
  const cert = mockCertStore.find(c => c.id === id);
  if (!cert) return { ok: false, message: 'Certificate not found.' };
  // Mock validation: check presence of BEGIN/END
  const isValid = /BEGIN CERT/.test(cert.content) && /END CERT/.test(cert.content);
  cert.valid = isValid;
  return { ok: true, message: isValid ? 'Certificate looks valid (mock).' : 'Certificate validation failed (mock).', valid: isValid };
});

// --- System / prerequisites mocks ---
export const fetchSystemPrereqs = () => simulateNetworkDelay(() => ({
  os: 'Linux (Ubuntu 22.04)',
  cpuCores: 4,
  ramGB: 8,
  storageGB: 120,
  dockerVersion: '24.0.1',
}));

export const fetchSystemMetrics = () => simulateNetworkDelay(() => {
  // Simulate a little variability over time
  const cpu = Math.round(10 + Math.random() * 80); // 10 - 90
  const ram = Math.round(20 + Math.random() * 75); // 20 - 95
  const disk = Math.round(5 + Math.random() * 80); // 5 - 85
  const loadAvg = (Math.random() * 3).toFixed(2);
  return { cpuUsagePercent: cpu, ramUsagePercent: ram, diskUsagePercent: disk, loadAvg };
});

// --- Service Access Points (mock) ---
const mockServiceAccessPoints: Array<{ id: string; category: string; name: string; url: string; description: string }> = [
  { id: 'storefront', category: 'Application Layer', name: 'Storefront', url: 'http://ignitestack.cloud', description: 'Public-facing Next.js e-commerce frontend.' },
  { id: 'admin', category: 'Application Layer', name: 'Admin Panel', url: 'http://admin.ignitestack.cloud', description: 'Custom-built operational dashboard (React/Vite).' },
  { id: 'control', category: 'Application Layer', name: 'Control Center', url: 'http://control.ignitestack.cloud', description: 'Server management interface.' },

  { id: 'orchestrator', category: 'Backend & API', name: 'Orchestrator API', url: 'http://api.ignitestack.cloud', description: 'Main REST/GraphQL gateway.' },
  { id: 'strapi', category: 'Backend & API', name: 'Strapi CMS', url: 'http://cms.ignitestack.cloud/admin', description: 'Content Management System login.' },
  { id: 'saleor-dashboard', category: 'Backend & API', name: 'Saleor Dashboard', url: 'http://dashboard.ignitestack.cloud', description: 'Commerce management (Products/Orders).' },
  { id: 'saleor-graphql', category: 'Backend & API', name: 'Saleor GraphQL', url: 'http://api-saleor.ignitestack.cloud/graphql/', description: 'GraphQL Playground.' },

  { id: 'grafana', category: 'DevOps & Observability', name: 'Grafana', url: 'http://monitor.ignitestack.cloud', description: 'Infrastructure & DB Metrics (User: admin).' },
  { id: 'traefik', category: 'DevOps & Observability', name: 'Traefik Dashboard', url: 'http://traefik.ignitestack.cloud', description: 'Routing health & load balancing status.' },
  { id: 'pgadmin', category: 'DevOps & Observability', name: 'PgAdmin 4', url: 'http://db.ignitestack.cloud', description: 'GUI for PostgreSQL Cluster management.' },
  { id: 'redis-commander', category: 'DevOps & Observability', name: 'Redis Commander', url: 'http://localhost:8081', description: 'Visual Redis cache management & monitoring.' },
  { id: 'jaeger', category: 'DevOps & Observability', name: 'Jaeger UI', url: 'http://tracing.ignitestack.cloud', description: 'Distributed tracing waterfall views.' },
  { id: 'mailpit', category: 'DevOps & Observability', name: 'Mailpit', url: 'http://mail.ignitestack.cloud', description: 'Local email testing tool.' },
];

export const fetchServiceAccessPoints = () => simulateNetworkDelay(mockServiceAccessPoints.slice());