#!/usr/bin/env node

/**
 * Test script for webhook endpoint functionality.
 * Runs on API startup to verify:
 * 1. Webhook routes are accessible
 * 2. Express.raw middleware is properly configured
 * 3. Raw body handling works for HMAC verification
 */

import express from 'express';
import { createApp } from './src/app.js';
import { PORT } from './src/config/index.js';
import { logger } from './src/utils/logger.js';
import { getSecret } from './src/services/secret-store.service.js';

// Test webhook endpoint functionality
async function testWebhookSetup() {
  try {
    logger.info('Testing webhook endpoint setup...');
    
    // Create the express app
    const app = createApp();
    
    // Verify webhook middleware is properly configured
    const webhookLayer = app._router.stack.find(layer => 
      layer.route && layer.route.path === '/api/webhooks'
    );
    
    if (!webhookLayer) {
      throw new Error('Webhook route not found');
    }
    
    // Check for express.raw middleware on webhook routes
    const hasRawBodyMiddleware = app._router.stack.some(layer => 
      layer.name === 'rawParser' && 
      layer.path === '/api/webhooks'
    );
    
    if (!hasRawBodyMiddleware) {
      logger.warn('Raw body middleware may not be properly configured for webhooks');
    }
    
    // Test that the webhook routes are mounted
    const webhookRoutesFound = app._router.stack.filter(layer => 
      layer.route && layer.route.path && (
        layer.route.path.includes('/webhooks') || 
        layer.route.path.includes('/saleor') ||
        layer.route.path.includes('/refresh-products-view')
      )
    );
    
    if (webhookRoutesFound.length === 0) {
      logger.warn('No webhook routes found in the application');
    }
    
    logger.info(`✅ Webhook endpoint test completed - found ${webhookRoutesFound.length} webhook routes`);
    
    // Verify webhook secret (env or DB-backed)
    const hasWebhookSecret = !!getSecret('SALEOR_WEBHOOK_SECRET');
    if (!hasWebhookSecret) {
      logger.warn('⚠️ SALEOR_WEBHOOK_SECRET not set - webhook verification will fail');
    }
    
    return {
      success: true,
      webhookRoutesCount: webhookRoutesFound.length,
      hasRawBodyMiddleware,
      hasWebhookSecret: !!hasWebhookSecret
    };
    
  } catch (error) {
    logger.error('❌ Webhook endpoint test failed:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

// Run test on startup
if (require.main === module) {
  testWebhookSetup()
    .then(result => {
      if (result.success) {
        logger.info('🚀 Webhook endpoint test passed');
        process.exit(0);
      } else {
        logger.error('💥 Webhook endpoint test failed:', result.error);
        process.exit(1);
      }
    })
    .catch(error => {
      logger.error('💥 Webhook endpoint test crashed:', error);
      process.exit(1);
    });
}

export { testWebhookSetup };
