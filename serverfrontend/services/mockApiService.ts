import { DockerContainer, LogEntry, ApiRequest, DatabaseStatus, SecurityEvent } from '../types';
import { generateMockContainers, generateMockLogs, generateMockRequests, generateMockDbStatus, generateMockSecurityEvents, simulateNetworkDelay } from './mockData';

// Lightweight shim around centralized mock data (keeps previous API surface)
export const fetchContainers = (): Promise<DockerContainer[]> => simulateNetworkDelay(generateMockContainers());
export const fetchLogs = (): Promise<LogEntry[]> => simulateNetworkDelay(generateMockLogs(250));
export const fetchApiRequests = (): Promise<ApiRequest[]> => simulateNetworkDelay(generateMockRequests(150));
export const fetchDatabaseStatus = (): Promise<DatabaseStatus> => simulateNetworkDelay(generateMockDbStatus());
export const fetchSecurityEvents = (): Promise<SecurityEvent[]> => simulateNetworkDelay(generateMockSecurityEvents(50));