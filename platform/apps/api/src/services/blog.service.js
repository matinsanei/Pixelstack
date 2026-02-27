// src/api/services/blog.service.js

import { createClient } from 'redis';
import axios from 'axios';
import { logger } from '../utils/logger.js';
import { STRAPI_API_URL, STRAPI_API_TOKEN } from '../config/index.js';
import qs from 'qs';

// Initialize Redis and Strapi clients (similar to layout.service.js)
const redisClient = createClient({ url: process.env.REDIS_URL || 'redis://localhost:6379' });
redisClient.on('error', (err) => logger.error('Redis Client Error', err));
redisClient.connect().catch((err) => logger.error('Failed to connect to Redis', err));

const strapiClient = axios.create({
  baseURL: STRAPI_API_URL,
  headers: { 'Authorization': `Bearer ${STRAPI_API_TOKEN}` },
});

/**
 * Fetch list of all blog posts for the blog homepage
 */
export async function fetchBlogPosts() {
  const cacheKey = 'blog:all-posts';
  const cachedData = await redisClient.get(cacheKey);
  if (cachedData) {
    logger.info('[BLOG_SERVICE] Cache HIT for all posts.');
    return JSON.parse(cachedData);
  }

  const query = qs.stringify({
    populate: ['coverImage', 'author'], // include cover image and author
    sort: ['publishedDate:desc'], // sort by published date (desc)
  }, { encodeValuesOnly: true });

  const response = await strapiClient.get(`/api/posts?${query}`);
  const posts = response.data.data;

  await redisClient.setEx(cacheKey, 3600, JSON.stringify(posts)); // cache for 1 hour
  return posts;
}

/**
 * Fetch a single post by slug
 */
export async function fetchPostBySlug(slug) {
  const cacheKey = `blog:post:${slug}`;
  const cachedData = await redisClient.get(cacheKey);
  if (cachedData) {
    logger.info(`[BLOG_SERVICE] Cache HIT for post slug: ${slug}`);
    return JSON.parse(cachedData);
  }

  const query = qs.stringify({
    filters: { slug: { $eq: slug } },
    populate: ['coverImage', 'author'],
  }, { encodeValuesOnly: true });

  const response = await strapiClient.get(`/api/posts?${query}`);
  
  if (!response.data.data || response.data.data.length === 0) {
    logger.warn(`[BLOG_SERVICE] Post with slug "${slug}" not found.`);
    return null;
  }

  const post = response.data.data[0];
  await redisClient.setEx(cacheKey, 3600, JSON.stringify(post)); // cache for 1 hour
  return post;
}