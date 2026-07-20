/**
 * Customer Analytics Service — Lite version (mock data)
 */
import { logger } from '../../utils/logger.js';

export const getCustomerKPIs = async () => {
  logger.info('[Customer] getCustomerKPIs called (mock)');
  return { total: 0, active: 0, new: 0, churned: 0 };
};

export const getCustomerSegments = async () => [];
export const getSegmentData = async () => [];
export const getJourneyData = async () => [];
export const getRecentActivities = async () => [];
export const getHeatmapData = async () => [];
export const getCohortAnalysis = async () => [];
export const getPredictiveData = async () => [];

export default { getCustomerKPIs, getCustomerSegments, getSegmentData, getJourneyData, getRecentActivities, getHeatmapData, getCohortAnalysis, getPredictiveData };
