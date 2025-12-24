import * as mockApi from './mockApiService';
import * as httpApi from './httpApiService';

// Toggle between mocks and real HTTP backend using env var REACT_APP_USE_MOCKS (default: true)
const USE_MOCKS = process.env.REACT_APP_USE_MOCKS !== 'false';

export const fetchContainers = () => (USE_MOCKS ? mockApi.fetchContainers() : httpApi.fetchContainers());
export const fetchLogs = () => (USE_MOCKS ? mockApi.fetchLogs() : httpApi.fetchLogs());
export const fetchApiRequests = () => (USE_MOCKS ? mockApi.fetchApiRequests() : httpApi.fetchApiRequests());
export const fetchDatabaseStatus = () => (USE_MOCKS ? mockApi.fetchDatabaseStatus() : httpApi.fetchDatabaseStatus());
export const fetchSecurityEvents = () => (USE_MOCKS ? mockApi.fetchSecurityEvents() : httpApi.fetchSecurityEvents());

export default {
  fetchContainers,
  fetchLogs,
  fetchApiRequests,
  fetchDatabaseStatus,
  fetchSecurityEvents,
};
