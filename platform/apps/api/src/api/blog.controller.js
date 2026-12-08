// src/api/controllers/blog.controller.js

import * as blogService from '../services/blog.service.js';
import { logger } from '../utils/logger.js';

export async function getPosts(req, res) {
  try {
    const posts = await blogService.fetchBlogPosts();
    res.status(200).json(posts);
  } catch (error) {
    logger.error('Error in getPosts controller:', error);
    res.status(500).json({ message: 'Failed to fetch blog posts.' });
  }
}

export async function getPostBySlug(req, res) {
  try {
    const { slug } = req.params;
    const post = await blogService.fetchPostBySlug(slug);
    if (!post) {
      return res.status(404).json({ message: 'Post not found.' });
    }
    res.status(200).json(post);
  } catch (error) {
    logger.error('Error in getPostBySlug controller:', error);
    res.status(500).json({ message: 'Failed to fetch the post.' });
  }
}

export async function getDraftPostBySlug(req, res) {
  try {
    // Tenant ONLY from the verified preview signature (middleware).
    const tenantId = req.preview?.tenantId;
    if (!tenantId) {
      return res.status(401).json({ message: 'Unauthorized preview request.' });
    }
    const { slug } = req.params;
    // The signature binds collection+slug — 'posts' must match.
    if (req.preview?.collection && req.preview.collection !== 'posts') {
      return res.status(401).json({ message: 'Unauthorized preview request.' });
    }
    const post = await blogService.fetchDraftPostBySlug(slug, tenantId);
    if (!post) {
      return res.status(404).json({ message: 'Post not found.' });
    }
    res.status(200).json(post);
  } catch (error) {
    logger.error('Error in getDraftPostBySlug controller:', error);
    res.status(500).json({ message: 'Failed to fetch draft post.' });
  }
}