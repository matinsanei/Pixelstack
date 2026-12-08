/**
 * @fileoverview Seed the feed CMS with the 3 killer plugins + 2 templates.
 * @module scripts/seed-feed-cms
 *
 * Run:  tsx src/scripts/seed-feed-cms.ts
 * Requires DATABASE_URL (prod: postgres-primary pixelstack_db).
 * Idempotent: upserts by slug, never touches versions/drafts.
 */

import { testConnection } from '../db/connection.js';
import { initializeDatabase } from './init-db.js';
import { upsertPlugin, upsertTemplate } from '../services/feed-cms.service.js';
import { logger } from '../config/logger.js';

async function main(): Promise<void> {
  const connected = await testConnection();
  if (!connected) throw new Error('DATABASE_URL unreachable — aborting seed');
  await initializeDatabase();

  await upsertPlugin(
    {
      slug: 'poll',
      name: 'Poll',
      description: 'Single-question vote card with live results',
      status: 'published',
      position: 1024,
      component_id: 'feed-poll',
      schema: {
        properties: {
          question: { type: 'text', label: 'Question', required: true, maxLength: 140 },
          options: { type: 'text', label: 'Options (comma separated)', maxLength: 200 },
          multi: { type: 'boolean', label: 'Allow multiple votes', default: false },
          days: { type: 'number', label: 'Open for (days)', min: 1, max: 30, default: 7 },
          cover: { type: 'image', label: 'Cover image' },
        },
        required: ['question'],
      },
      peek: { fields: ['question'], collapsed_px: 380, expanded_cap_px: 560 },
    },
    'admin',
  );

  await upsertPlugin(
    {
      slug: 'quiz',
      name: 'Quiz',
      description: 'Gamified multi-question quiz with reward hook',
      status: 'published',
      position: 2048,
      component_id: 'feed-quiz',
      schema: {
        properties: {
          title: { type: 'text', label: 'Title', required: true, maxLength: 80 },
          intro: { type: 'longtext', label: 'Intro', maxLength: 500 },
          pass_score: { type: 'number', label: 'Pass score (%)', min: 1, max: 100, default: 60 },
          reward: { type: 'text', label: 'Reward label', maxLength: 60 },
          theme: { type: 'enum', label: 'Theme', options: ['dark', 'brand'], default: 'dark' },
          cover: { type: 'image', label: 'Cover image' },
        },
        required: ['title'],
      },
      peek: { fields: ['title', 'reward'], collapsed_px: 400, expanded_cap_px: 640 },
    },
    'admin',
  );

  await upsertPlugin(
    {
      slug: 'mini-shop',
      name: 'Mini shop',
      description: 'Tap-to-buy product card, no feed exit',
      status: 'published',
      position: 3072,
      component_id: 'feed-mini-shop',
      schema: {
        properties: {
          product: { type: 'product', label: 'Product', required: true },
          headline: { type: 'text', label: 'Headline', maxLength: 80 },
          cta: { type: 'text', label: 'Button label', maxLength: 24, default: 'Add to cart' },
        },
        required: ['product'],
      },
      peek: { fields: ['headline', 'product'], collapsed_px: 420, expanded_cap_px: 600 },
    },
    'admin',
  );

  await upsertTemplate('product-launch', 'Product launch', [
    { plugin_slug: 'mini-shop', version: 0, props: { cta: 'Add to cart' }, hero: true },
    { plugin_slug: 'poll', version: 0, props: {} },
  ]);

  await upsertTemplate('discount-quiz', 'Discount quiz', [
    { plugin_slug: 'quiz', version: 0, props: {}, hero: true },
    { plugin_slug: 'mini-shop', version: 0, props: {} },
  ]);

  logger.info('✅ feed CMS seeded (poll, quiz, mini-shop + 2 templates)');
}

main().catch((error) => {
  logger.error({ error }, 'Feed CMS seed failed');
  process.exit(1);
});
