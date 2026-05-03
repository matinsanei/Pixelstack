import fs from 'fs/promises';
import path from 'path';
import { randomUUID } from 'crypto';
import { logger } from '../config/logger.js';
import type { ABTest, ABTestStats, ABTestVariant } from '../types/ab-testing.types.js';

class ABTestingService {
  private testsFilePath: string;
  private testsCache: ABTest[] = []; // cache در حافظه برای دسترسی sync
  private stats: Map<string, ABTestStats> = new Map();

  constructor() {
    this.testsFilePath = path.join(process.cwd(), '.artemis', 'ab-tests.json');
    this.init();
  }

  private async init() {
    await fs.mkdir(path.dirname(this.testsFilePath), { recursive: true });
    await this.loadTests();
  }

  private async loadTests() {
    try {
      const data = await fs.readFile(this.testsFilePath, 'utf-8');
      this.testsCache = JSON.parse(data) as ABTest[];
      logger.info({ count: this.testsCache.length }, 'AB tests loaded');
    } catch (err: any) {
      if (err.code !== 'ENOENT') {
        logger.error({ err }, 'Failed to load AB tests');
      }
    }
  }

  private async persistTests() {
    await fs.writeFile(this.testsFilePath, JSON.stringify(this.testsCache, null, 2));
  }

  private refreshCache(tests: ABTest[]) {
    this.testsCache = tests;
  }

  async createTest(data: Omit<ABTest, 'id' | 'createdAt' | 'updatedAt'>): Promise<ABTest> {
    const now = new Date().toISOString();
    const newTest: ABTest = {
      ...data,
      id: randomUUID(),
      createdAt: now,
      updatedAt: now,
    };
    this.testsCache.push(newTest);
    await this.persistTests();
    // initialize stats
    this.stats.set(newTest.id, {
      testId: newTest.id,
      totalImpressions: 0,
      totalConversions: 0,
      variantStats: Object.fromEntries(
        newTest.variants.map(v => [v.id, { impressions: 0, conversions: 0, rate: 0 }])
      ),
      lastUpdated: now,
    });
    return newTest;
  }

  async getTest(id: string): Promise<ABTest | null> {
    return this.testsCache.find(t => t.id === id) || null;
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
    this.stats.delete(id);
    return true;
  }

  async listTests(projectId?: string, pluginId?: string, status?: string): Promise<ABTest[]> {
    let tests = [...this.testsCache];
    if (projectId) tests = tests.filter(t => t.projectId === projectId);
    if (pluginId) tests = tests.filter(t => t.pluginId === pluginId);
    if (status) tests = tests.filter(t => t.status === status);
    return tests.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  /**
   * Resolve variant for a user in a specific test (sync - uses cache)
   */
  resolveVariant(testId: string, userId: string): string | null {
    const test = this.testsCache.find(t => t.id === testId);
    if (!test || test.status !== 'running') return null;
    if (test.variants.length === 1) return test.variants[0].id;

    // FNV-1a hash
    const hash = this.fnv1a(`${testId}:${userId}`);
    // آیا کاربر در ترافیک آزمایش قرار می‌گیرد؟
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

  /**
   * Async version (just calls sync)
   */
  async resolveVariantAsync(testId: string, userId: string): Promise<string | null> {
    return this.resolveVariant(testId, userId);
  }

  /**
   * Track impression or conversion
   */
  async track(testId: string, variantId: string, conversion: boolean = false): Promise<void> {
    let stats = this.stats.get(testId);
    if (!stats) {
      const test = await this.getTest(testId);
      if (!test) return;
      stats = {
        testId,
        totalImpressions: 0,
        totalConversions: 0,
        variantStats: Object.fromEntries(test.variants.map(v => [v.id, { impressions: 0, conversions: 0, rate: 0 }])),
        lastUpdated: new Date().toISOString(),
      };
      this.stats.set(testId, stats);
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
    this.stats.set(testId, stats);
  }

  async getStats(testId: string): Promise<ABTestStats | null> {
    return this.stats.get(testId) || null;
  }

  async getAllStats(): Promise<ABTestStats[]> {
    return Array.from(this.stats.values());
  }
}

export const abTestingService = new ABTestingService();