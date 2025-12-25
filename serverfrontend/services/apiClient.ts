import * as mockApi from './mockApiService';
import * as httpApi from './httpApiService';

// Toggle between mocks and real HTTP backend using env var REACT_APP_USE_MOCKS (default: true)
const USE_MOCKS = process.env.REACT_APP_USE_MOCKS !== 'false';

export const fetchContainers = () => (USE_MOCKS ? mockApi.fetchContainers() : httpApi.fetchContainers());
export const fetchLogs = () => (USE_MOCKS ? mockApi.fetchLogs() : httpApi.fetchLogs());
export const fetchApiRequests = () => (USE_MOCKS ? mockApi.fetchApiRequests() : httpApi.fetchApiRequests());
export const fetchDatabaseStatus = () => (USE_MOCKS ? mockApi.fetchDatabaseStatus() : httpApi.fetchDatabaseStatus());
export const fetchSecurityEvents = () => (USE_MOCKS ? mockApi.fetchSecurityEvents() : httpApi.fetchSecurityEvents());

// Setup related
export const fetchEnvFile = () => (USE_MOCKS ? mockApi.fetchEnvFile() : httpApi.fetchEnvFile());
export const writeEnvFile = (content: string) => (USE_MOCKS ? mockApi.writeEnvFile(content) : httpApi.writeEnvFile(content));
export const restartSystem = (scope: string) => (USE_MOCKS ? mockApi.restartSystem(scope) : httpApi.restartSystem(scope));

// Certificates
export const fetchCertificates = () => (USE_MOCKS ? mockApi.fetchCertificates() : httpApi.fetchCertificates());
export const uploadCertificate = (name: string, content: string) => (USE_MOCKS ? mockApi.uploadCertificate(name, content) : httpApi.uploadCertificate(name, content));
export const validateCertificate = (id: string) => (USE_MOCKS ? mockApi.validateCertificate(id) : httpApi.validateCertificate(id));

// System/prereqs
export const fetchSystemPrereqs = () => (USE_MOCKS ? mockApi.fetchSystemPrereqs() : httpApi.fetchSystemPrereqs());
export const fetchSystemMetrics = () => (USE_MOCKS ? mockApi.fetchSystemMetrics() : httpApi.fetchSystemMetrics());

// Services
export const fetchServiceAccessPoints = () => (USE_MOCKS ? mockApi.fetchServiceAccessPoints() : httpApi.fetchServiceAccessPoints());

export default {
  fetchContainers,
  fetchLogs,
  fetchApiRequests,
  fetchDatabaseStatus,
  fetchSecurityEvents,
  fetchEnvFile,
  writeEnvFile,
  restartSystem,
  fetchCertificates,
  uploadCertificate,
  validateCertificate,
  fetchSystemPrereqs,
  fetchSystemMetrics,
  fetchServiceAccessPoints,
};
