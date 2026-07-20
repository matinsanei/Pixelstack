/**
 * Operations Analytics Service — Lite version (mock data)
 */
import { logger } from '../../utils/logger.js';

export const getOperationsKPIs = async () => {
  logger.info('[Operations] getOperationsKPIs called (mock)');
  return { orders: 0, shipments: 0, returns: 0, satisfaction: 0 };
};

export const getPipelineData = async () => [];
export const getTeamActivity = async () => [];
export const getInventoryAlerts = async () => [];
export const getSystemHealth = async () => ({ status: 'healthy', uptime: 0 });

export default { getOperationsKPIs, getPipelineData, getTeamActivity, getInventoryAlerts, getSystemHealth };
