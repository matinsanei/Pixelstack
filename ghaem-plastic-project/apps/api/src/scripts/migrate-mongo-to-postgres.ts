#!/usr/bin/env tsx

/**
 * MongoDB to PostgreSQL Migration Script
 * 
 * این اسکریپت داده‌های MongoDB را به PostgreSQL منتقل می‌کند:
 * - ProductMetadata
 * - Events
 * - ClickEvents
 * 
 * Usage: npm run migrate:mongo-to-postgres
 */

import mongoose from 'mongoose';
import { MONGO_URI } from '../config/index.js';
import { productMetadataRepository } from '../repositories/productMetadata.repository.js';
import { eventsRepository } from '../repositories/events.repository.js';
import { logger } from '../utils/logger.js';
import chalk from 'chalk';

// MongoDB Models (temporary for migration)
const ProductMetadataSchema = new mongoose.Schema({
  saleorId: String,
  attributes: mongoose.Schema.Types.Mixed,
  createdAt: Date,
  updatedAt: Date,
});

const EventSchema = new mongoose.Schema({
  sessionId: String,
  userId: mongoose.Schema.Types.ObjectId,
  eventType: String,
  pageUrl: String,
  payload: mongoose.Schema.Types.Mixed,
  timestamp: Date,
  createdAt: Date,
});

const ClickEventSchema = new mongoose.Schema({
  elementId: String,
  pageUrl: String,
  eventType: String,
  userId: mongoose.Schema.Types.ObjectId,
  sessionId: String,
  relativeX: Number,
  relativeY: Number,
  createdAt: Date,
});

const ProductMetadata = mongoose.model('ProductMetadata', ProductMetadataSchema);
const Event = mongoose.model('Event', EventSchema);
const ClickEvent = mongoose.model('ClickEvent', ClickEventSchema);

// Migration Stats
interface MigrationStats {
  productMetadata: { total: number; migrated: number; failed: number };
  events: { total: number; migrated: number; failed: number };
  clickEvents: { total: number; migrated: number; failed: number };
}

const stats: MigrationStats = {
  productMetadata: { total: 0, migrated: 0, failed: 0 },
  events: { total: 0, migrated: 0, failed: 0 },
  clickEvents: { total: 0, migrated: 0, failed: 0 },
};

/**
 * Migrate Product Metadata
 */
async function migrateProductMetadata() {
  logger.info(chalk.blue('📦 Starting ProductMetadata migration...'));

  try {
    const docs = await ProductMetadata.find({}).lean();
    stats.productMetadata.total = docs.length;

    logger.info(`Found ${docs.length} ProductMetadata documents`);

    // Batch size for bulk operations
    const BATCH_SIZE = 100;
    
    for (let i = 0; i < docs.length; i += BATCH_SIZE) {
      const batch = docs.slice(i, i + BATCH_SIZE);
      
      for (const doc of batch) {
        try {
          await productMetadataRepository.upsert(doc.saleorId, doc.attributes || {});
          stats.productMetadata.migrated++;
        } catch (error) {
          logger.error(`Failed to migrate ProductMetadata ${doc.saleorId}:`, error);
          stats.productMetadata.failed++;
        }
      }

      logger.info(`Progress: ${Math.min(i + BATCH_SIZE, docs.length)}/${docs.length}`);
    }

    logger.info(chalk.green(`✅ ProductMetadata migration completed: ${stats.productMetadata.migrated}/${stats.productMetadata.total}`));
  } catch (error) {
    logger.error(chalk.red('❌ ProductMetadata migration failed:'), error);
    throw error;
  }
}

/**
 * Migrate Events
 */
async function migrateEvents() {
  logger.info(chalk.blue('📊 Starting Events migration...'));

  try {
    const docs = await Event.find({}).lean();
    stats.events.total = docs.length;

    logger.info(`Found ${docs.length} Event documents`);

    // Batch processing
    const BATCH_SIZE = 500;
    
    for (let i = 0; i < docs.length; i += BATCH_SIZE) {
      const batch = docs.slice(i, i + BATCH_SIZE);
      
      const eventData = batch.map(doc => ({
        sessionId: doc.sessionId,
        userId: doc.userId?.toString() || null,
        eventType: doc.eventType,
        pageUrl: doc.pageUrl,
        payload: doc.payload || {},
        timestamp: doc.timestamp || doc.createdAt || new Date(),
      }));

      try {
        await eventsRepository.bulkInsertEvents(eventData);
        stats.events.migrated += batch.length;
      } catch (error) {
        logger.error(`Failed to migrate Events batch ${i}-${i + batch.length}:`, error);
        stats.events.failed += batch.length;
      }

      logger.info(`Progress: ${Math.min(i + BATCH_SIZE, docs.length)}/${docs.length}`);
    }

    logger.info(chalk.green(`✅ Events migration completed: ${stats.events.migrated}/${stats.events.total}`));
  } catch (error) {
    logger.error(chalk.red('❌ Events migration failed:'), error);
    throw error;
  }
}

/**
 * Migrate Click Events
 */
async function migrateClickEvents() {
  logger.info(chalk.blue('🖱️  Starting ClickEvents migration...'));

  try {
    const docs = await ClickEvent.find({}).lean();
    stats.clickEvents.total = docs.length;

    logger.info(`Found ${docs.length} ClickEvent documents`);

    // Batch processing
    const BATCH_SIZE = 500;
    
    for (let i = 0; i < docs.length; i += BATCH_SIZE) {
      const batch = docs.slice(i, i + BATCH_SIZE);
      
      const clickData = batch.map(doc => ({
        elementId: doc.elementId,
        pageUrl: doc.pageUrl,
        eventType: doc.eventType || 'click',
        userId: doc.userId?.toString() || null,
        sessionId: doc.sessionId,
        relativeX: doc.relativeX,
        relativeY: doc.relativeY,
      }));

      try {
        await eventsRepository.bulkInsertClickEvents(clickData);
        stats.clickEvents.migrated += batch.length;
      } catch (error) {
        logger.error(`Failed to migrate ClickEvents batch ${i}-${i + batch.length}:`, error);
        stats.clickEvents.failed += batch.length;
      }

      logger.info(`Progress: ${Math.min(i + BATCH_SIZE, docs.length)}/${docs.length}`);
    }

    logger.info(chalk.green(`✅ ClickEvents migration completed: ${stats.clickEvents.migrated}/${stats.clickEvents.total}`));
  } catch (error) {
    logger.error(chalk.red('❌ ClickEvents migration failed:'), error);
    throw error;
  }
}

/**
 * Print Migration Summary
 */
function printSummary() {
  console.log('\n' + chalk.bold.cyan('📊 Migration Summary'));
  console.log(chalk.cyan('='.repeat(50)));
  
  console.log(chalk.bold('\n📦 ProductMetadata:'));
  console.log(`  Total: ${stats.productMetadata.total}`);
  console.log(`  ✅ Migrated: ${chalk.green(stats.productMetadata.migrated)}`);
  console.log(`  ❌ Failed: ${chalk.red(stats.productMetadata.failed)}`);
  
  console.log(chalk.bold('\n📊 Events:'));
  console.log(`  Total: ${stats.events.total}`);
  console.log(`  ✅ Migrated: ${chalk.green(stats.events.migrated)}`);
  console.log(`  ❌ Failed: ${chalk.red(stats.events.failed)}`);
  
  console.log(chalk.bold('\n🖱️  ClickEvents:'));
  console.log(`  Total: ${stats.clickEvents.total}`);
  console.log(`  ✅ Migrated: ${chalk.green(stats.clickEvents.migrated)}`);
  console.log(`  ❌ Failed: ${chalk.red(stats.clickEvents.failed)}`);
  
  const totalMigrated = stats.productMetadata.migrated + stats.events.migrated + stats.clickEvents.migrated;
  const totalFailed = stats.productMetadata.failed + stats.events.failed + stats.clickEvents.failed;
  const totalDocs = stats.productMetadata.total + stats.events.total + stats.clickEvents.total;
  
  console.log(chalk.bold('\n🎯 Overall:'));
  console.log(`  Total Documents: ${totalDocs}`);
  console.log(`  ✅ Successfully Migrated: ${chalk.green(totalMigrated)}`);
  console.log(`  ❌ Failed: ${chalk.red(totalFailed)}`);
  console.log(`  Success Rate: ${((totalMigrated / totalDocs) * 100).toFixed(2)}%`);
  
  console.log(chalk.cyan('='.repeat(50)) + '\n');
}

/**
 * Main Migration Function
 */
async function main() {
  try {
    logger.info(chalk.bold.cyan('🚀 Starting MongoDB to PostgreSQL Migration'));
    logger.info(chalk.cyan('='.repeat(50)));

    // Connect to MongoDB
    logger.info('Connecting to MongoDB...');
    await mongoose.connect(MONGO_URI);
    logger.info(chalk.green('✅ Connected to MongoDB'));

    // Run migrations
    await migrateProductMetadata();
    await migrateEvents();
    await migrateClickEvents();

    // Print summary
    printSummary();

    // Disconnect
    await mongoose.disconnect();
    logger.info(chalk.green('✅ Disconnected from MongoDB'));

    logger.info(chalk.bold.green('\n🎉 Migration completed successfully!'));
    
    process.exit(0);
  } catch (error) {
    logger.error(chalk.red('\n💥 Migration failed:'), error);
    
    // Print partial summary
    printSummary();
    
    process.exit(1);
  }
}

// Run migration
main();
