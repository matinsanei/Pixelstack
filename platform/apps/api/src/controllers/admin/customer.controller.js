import * as customerData from '../../data/admin/customer.data.js';
import { logger } from '../../utils/logger.js';

/**
 * Get customer segments data
 */
export const getCustomerSegments = async (req, res, next) => {
  try {
    logger.info('[Admin] Customer segments data requested');
    
    res.status(200).json({
      success: true,
      data: customerData.customerSegmentsData,
      meta: {
        total: customerData.customerSegmentsData.length,
        totalCustomers: customerData.customerSegmentsData.reduce((sum, seg) => sum + seg.count, 0)
      }
    });
  } catch (error) {
    logger.error('[Admin] Error fetching customer segments:', error);
    next(error);
  }
};

/**
 * Get cohort analysis data
 */
export const getCohortAnalysis = async (req, res, next) => {
  try {
    logger.info('[Admin] Cohort analysis data requested');
    
    res.status(200).json({
      success: true,
      data: customerData.cohortAnalysisData,
      meta: {
        cohorts: customerData.cohortAnalysisData.length,
        totalNewCustomers: customerData.cohortAnalysisData.reduce((sum, cohort) => sum + cohort.newCustomers, 0)
      }
    });
  } catch (error) {
    logger.error('[Admin] Error fetching cohort analysis:', error);
    next(error);
  }
};

/**
 * Get behavior patterns data
 */
export const getBehaviorPatterns = async (req, res, next) => {
  try {
    logger.info('[Admin] Behavior patterns data requested');
    
    res.status(200).json({
      success: true,
      data: customerData.behaviorPatternsData,
      meta: {
        patterns: customerData.behaviorPatternsData.length,
        totalCustomers: customerData.behaviorPatternsData.reduce((sum, pattern) => sum + pattern.customerCount, 0)
      }
    });
  } catch (error) {
    logger.error('[Admin] Error fetching behavior patterns:', error);
    next(error);
  }
};

/**
 * Get customer lifetime value data
 */
export const getLifetimeValue = async (req, res, next) => {
  try {
    logger.info('[Admin] Customer lifetime value data requested');
    
    res.status(200).json({
      success: true,
      data: customerData.lifetimeValueData,
      meta: {
        avgLTV: customerData.lifetimeValueData.overall.avgLTV,
        totalValue: customerData.lifetimeValueData.bySegment.reduce((sum, seg) => sum + seg.contribution, 0)
      }
    });
  } catch (error) {
    logger.error('[Admin] Error fetching lifetime value:', error);
    next(error);
  }
};

/**
 * Get customer churn data
 */
export const getChurnData = async (req, res, next) => {
  try {
    logger.info('[Admin] Customer churn data requested');
    
    res.status(200).json({
      success: true,
      data: customerData.customerChurnData,
      meta: {
        periods: customerData.customerChurnData.length
      }
    });
  } catch (error) {
    logger.error('[Admin] Error fetching churn data:', error);
    next(error);
  }
};

/**
 * Get customer engagement metrics
 */
export const getEngagementMetrics = async (req, res, next) => {
  try {
    logger.info('[Admin] Customer engagement metrics requested');
    
    res.status(200).json({
      success: true,
      data: customerData.customerEngagementData,
      meta: {
        metrics: customerData.customerEngagementData.length
      }
    });
  } catch (error) {
    logger.error('[Admin] Error fetching engagement metrics:', error);
    next(error);
  }
};

/**
 * Get complete customer intelligence dashboard
 */
export const getCustomerDashboard = async (req, res, next) => {
  try {
    logger.info('[Admin] Complete customer intelligence dashboard requested');
    
    res.status(200).json({
      success: true,
      data: {
        segments: customerData.customerSegmentsData,
        cohortAnalysis: customerData.cohortAnalysisData,
        behaviorPatterns: customerData.behaviorPatternsData,
        lifetimeValue: customerData.lifetimeValueData,
        churn: customerData.customerChurnData,
        engagement: customerData.customerEngagementData,
        heatmapData: customerData.heatmapData,
        predictiveData: customerData.predictiveData,
        kpis: customerData.customerKPIs
      },
      meta: {
        timestamp: new Date().toISOString(),
        dataPoints: 9
      }
    });
  } catch (error) {
    logger.error('[Admin] Error fetching customer dashboard:', error);
    next(error);
  }
};
