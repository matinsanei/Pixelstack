import fs from 'fs/promises';
import path from 'path';
import { randomUUID } from 'crypto';
import { logger } from '../config/logger.js';
import type { ABTest, ABTestStats } from '../types/ab-testing.types.js';

class ABTestingService {
  private testsFilePath: string;
  private statsFilePath: string;
  private testsCache: ABTest[] = [];
  private statsMap: Map<string, ABTestStats> = new Map();

  constructor() {
    this.testsFilePath = path.join(process.cwd(), '.artemis', 'ab-tests.json');
    this.statsFilePath = path.join(process.cwd(), '.artemis', 'ab-test-stats.json');
    this.init();
    logger.info(`ABTestingService instance created with file path: ${this.testsFilePath}`);
  }

  private async init() {
    await fs.mkdir(path.dirname(this.testsFilePath), { recursive: true });
    await this.loadTests();
    await this.loadStats();
    logger.info('ABTestingService initialized');
  }

  private async loadTests() {
    try {
      const data = await fs.readFile(this.testsFilePath, 'utf-8');
      this.testsCache = JSON.parse(data) as ABTest[];
      logger.info({ count: this.testsCache.length, ids: this.testsCache.map(t => t.id) }, 'AB tests loaded from file');
      // بازسازی stats Map از روی تست‌های موجود
      for (const test of this.testsCache) {
        if (!this.statsMap.has(test.id)) {
          this.statsMap.set(test.id, {
            testId: test.id,
            totalImpressions: 0,
            totalConversions: 0,
            variantStats: Object.fromEntries(
              test.variants.map(v => [v.id, { impressions: 0, conversions: 0, rate: 0 }])
            ),
            lastUpdated: test.updatedAt,
          });
          logger.debug({ testId: test.id }, 'Stats initialized for test');
        }
      }
    } catch (err: any) {
      if (err.code !== 'ENOENT') {
        logger.error({ err }, 'Failed to load AB tests');
      } else {
        logger.info('No AB tests file found, starting fresh');
      }
    }
  }

  private async loadStats() {
    try {
      const data = await fs.readFile(this.statsFilePath, 'utf-8');
      const parsed: ABTestStats[] = JSON.parse(data);
      for (const stat of parsed) {
        this.statsMap.set(stat.testId, stat);
      }
      logger.info({ count: parsed.length }, 'AB test stats loaded from file');
    } catch (err: any) {
      if (err.code !== 'ENOENT') {
        logger.error({ err }, 'Failed to load AB test stats');
      } else {
        logger.info('No AB test stats file found, starting fresh');
      }
    }
  }

  private async persistStats() {
    try {
      const allStats = Array.from(this.statsMap.values());
      await fs.writeFile(this.statsFilePath, JSON.stringify(allStats, null, 2));
    } catch (err) {
      logger.error({ err }, 'Failed to persist AB test stats');
    }
  }

  private async persistTests() {
    await fs.writeFile(this.testsFilePath, JSON.stringify(this.testsCache, null, 2));
    logger.debug({ count: this.testsCache.length }, 'Tests persisted to file');
  }

  async createTest(data: Omit<ABTest, 'id' | 'createdAt' | 'updatedAt'>): Promise<ABTest> {
    const now = new Date().toISOString();
    const newTest: ABTest = {
      ...data,
      id: randomUUID(),
      createdAt: now,
      updatedAt: now,
    };
    logger.info({ newTestId: newTest.id, name: newTest.name }, 'Creating new AB test');
    this.testsCache.push(newTest);
    await this.persistTests();
    // Force reload cache to ensure consistency
    await this.loadTests();
    // Initialize stats for this test
    this.statsMap.set(newTest.id, {
      testId: newTest.id,
      totalImpressions: 0,
      totalConversions: 0,
      variantStats: Object.fromEntries(
        newTest.variants.map(v => [v.id, { impressions: 0, conversions: 0, rate: 0 }])
      ),
      lastUpdated: now,
    });
    logger.info({ testId: newTest.id, cacheSize: this.testsCache.length }, 'Test created and cache reloaded');
    return newTest;
  }

  async getTest(id: string): Promise<ABTest | null> {
    logger.debug({ testId: id, cacheSize: this.testsCache.length, cacheIds: this.testsCache.map(t => t.id) }, 'getTest called');
    let test = this.testsCache.find(t => t.id === id);
    if (test) return test;
    logger.warn({ testId: id }, 'Test not in cache, reloading from file');
    await this.loadTests();
    test = this.testsCache.find(t => t.id === id);
    if (test) {
      logger.info({ testId: id }, 'Test found after reload');
      return test;
    }
    logger.error({ testId: id }, 'Test not found even after reload');
    return null;
  }

  async updateTest(id: string, updates: Partial<ABTest>): Promise<ABTest | null> {
    const index = this.testsCache.findIndex(t => t.id === id);
    if (index === -1) return null;
    const updated = { ...this.testsCache[index], ...updates, updatedAt: new Date().toISOString() };
    this.testsCache[index] = updated;
    await this.persistTests();
    return updated;
  }

  async deleteTest(id: string): Promise<boolean> {
    const index = this.testsCache.findIndex(t => t.id === id);
    if (index === -1) return false;
    this.testsCache.splice(index, 1);
    await this.persistTests();
    this.statsMap.delete(id);
    return true;
  }

  async listTests(projectId?: string, pluginId?: string, status?: string): Promise<ABTest[]> {
    let tests = [...this.testsCache];
    if (projectId) tests = tests.filter(t => t.projectId === projectId);
    if (pluginId) tests = tests.filter(t => t.pluginId === pluginId);
    if (status) tests = tests.filter(t => t.status === status);
    return tests.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  async resolveVariant(testId: string, userId: string): Promise<string | null> {
    logger.info({ testId, userId, cacheSize: this.testsCache.length }, 'resolveVariant called');
    let test = this.testsCache.find(t => t.id === testId);
    if (!test) {
      logger.warn({ testId, userId }, 'Test not in cache, forcing reload');
      await this.loadTests();
      test = this.testsCache.find(t => t.id === testId);
      if (test) {
        logger.info({ testId, userId }, 'Test found after reload, proceeding');
      } else {
        logger.error({ testId, userId }, 'Test still not found after reload');
        return null;
      }
    }
    if (test.status !== 'running') {
      logger.warn({ testId, status: test.status }, 'Test not running');
      return null;
    }
    if (test.variants.length === 1) return test.variants[0].id;

    const hash = this.fnv1a(`${testId}:${userId}`);
    const inTraffic = (hash % 100) < test.trafficAllocation;
    if (!inTraffic) return null;

    const variantHash = hash % 100;
    let cumulative = 0;
    for (const v of test.variants) {
      cumulative += v.percentage;
      if (variantHash < cumulative) return v.id;
    }
    return test.variants[0].id;
  }

  private fnv1a(str: string): number {
    let hash = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
      hash ^= str.charCodeAt(i);
      hash = Math.imul(hash, 0x01000193) >>> 0;
    }
    return hash;
  }

  async track(testId: string, variantId: string, conversion: boolean = false): Promise<void> {
    let stats = this.statsMap.get(testId);
    if (!stats) {
      const test = await this.getTest(testId);
      if (!test) {
        logger.warn({ testId }, 'track: Test not found');
        return;
      }
      stats = {
        testId,
        totalImpressions: 0,
        totalConversions: 0,
        variantStats: Object.fromEntries(test.variants.map(v => [v.id, { impressions: 0, conversions: 0, rate: 0 }])),
        lastUpdated: new Date().toISOString(),
      };
      this.statsMap.set(testId, stats);
    }
    const variantStat = stats.variantStats[variantId];
    if (!variantStat) return;
    variantStat.impressions += 1;
    stats.totalImpressions += 1;
    if (conversion) {
      variantStat.conversions += 1;
      stats.totalConversions += 1;
    }
    variantStat.rate = variantStat.impressions > 0 ? (variantStat.conversions / variantStat.impressions) * 100 : 0;
    stats.lastUpdated = new Date().toISOString();
    this.statsMap.set(testId, stats);
    await this.persistStats();
    logger.debug({ testId, variantId, conversion, impressions: variantStat.impressions }, 'Tracked');
  }

  async getStats(testId: string): Promise<ABTestStats | null> {
    return this.statsMap.get(testId) || null;
  }

  async getAllStats(): Promise<ABTestStats[]> {
    return Array.from(this.statsMap.values());
  }
}

export const abTestingService = new ABTestingService();