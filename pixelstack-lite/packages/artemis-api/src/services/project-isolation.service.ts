/**
 * @file project-isolation.service.ts
 * @description Multi-Tenant Project Isolation Service
 * Manages multiple projects with separate canvasState, themes, and published directories
 * Part of Phase 24: Multi-Tenant Project Isolation
 */

import type { Pool } from 'pg';
import type Redis from 'ioredis';
import path from 'path';
import fs from 'fs/promises';

/**
 * Project Entity
 */
export interface Project {
  id: string;
  name: string;
  slug: string;
  ownerId: string;
  createdAt: Date;
  updatedAt: Date;
  settings: ProjectSettings;
  status: 'active' | 'archived' | 'suspended';
}

/**
 * Project Settings
 */
export interface ProjectSettings {
  domain?: string;
  customDomain?: string;
  publishDirectory: string;
  themeId?: string;
  features: {
    hotReload: boolean;
    collaboration: boolean;
    versionControl: boolean;
  };
  limits: {
    maxPages: number;
    maxAssets: number;
    maxCollaborators: number;
  };
}

/**
 * Default project settings
 */
const DEFAULT_SETTINGS: ProjectSettings = {
  publishDirectory: 'published',
  features: {
    hotReload: true,
    collaboration: false,
    versionControl: true,
  },
  limits: {
    maxPages: 50,
    maxAssets: 1000,
    maxCollaborators: 5,
  },
};

/**
 * Project Isolation Service
 */
export class ProjectIsolationService {
  private pool: Pool;
  private redis: Redis;
  private basePublishDir: string;

  constructor(
    pool: Pool,
    redis: Redis,
    basePublishDir: string = './published'
  ) {
    this.pool = pool;
    this.redis = redis;
    this.basePublishDir = basePublishDir;
  }

  /**
   * Initialize database tables
   */
  async initialize(): Promise<void> {
    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS projects (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        name TEXT NOT NULL,
        slug TEXT UNIQUE NOT NULL,
        owner_id TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW(),
        settings JSONB DEFAULT '{}'::jsonb,
        status TEXT DEFAULT 'active'
      );

      CREATE INDEX IF NOT EXISTS idx_projects_owner ON projects(owner_id);
      CREATE INDEX IF NOT EXISTS idx_projects_slug ON projects(slug);
      CREATE INDEX IF NOT EXISTS idx_projects_status ON projects(status);
    `);

    // Update existing tables to add projectId reference
    await this.pool.query(`
      -- Add projectId to canvas_states
      DO $$ 
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns 
          WHERE table_name = 'canvas_states' AND column_name = 'project_id'
        ) THEN
          ALTER TABLE canvas_states ADD COLUMN project_id UUID REFERENCES projects(id) ON DELETE CASCADE;
          CREATE INDEX idx_canvas_states_project ON canvas_states(project_id);
        END IF;
      END $$;

      -- Add projectId to theme_vault
      DO $$ 
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns 
          WHERE table_name = 'theme_vault' AND column_name = 'project_id'
        ) THEN
          ALTER TABLE theme_vault ADD COLUMN project_id UUID REFERENCES projects(id) ON DELETE CASCADE;
          CREATE INDEX idx_theme_vault_project ON theme_vault(project_id);
        END IF;
      END $$;
    `);

    console.log('✅ Project isolation tables initialized');
  }

  /**
   * Create new project
   */
  async createProject(
    name: string,
    ownerId: string,
    settings: Partial<ProjectSettings> = {}
  ): Promise<Project> {
    const slug = this.generateSlug(name);
    const projectSettings = { ...DEFAULT_SETTINGS, ...settings };

    // Create project directory structure
    const publishDir = path.join(this.basePublishDir, slug);
    await this.createProjectDirectories(publishDir);

    projectSettings.publishDirectory = publishDir;

    const result = await this.pool.query(
      `
      INSERT INTO projects (name, slug, owner_id, settings, status)
      VALUES ($1, $2, $3, $4, 'active')
      RETURNING *
      `,
      [name, slug, ownerId, JSON.stringify(projectSettings)]
    );

    const project = this.mapRowToProject(result.rows[0]);

    // Cache in Redis
    await this.cacheProject(project);

    console.log(`✅ Created project: ${project.name} (${project.id})`);

    return project;
  }

  /**
   * Get project by ID
   */
  async getProject(projectId: string): Promise<Project | null> {
    // Check Redis cache first
    const cached = await this.redis.get(`project:${projectId}`);
    if (cached) {
      return JSON.parse(cached);
    }

    const result = await this.pool.query(
      'SELECT * FROM projects WHERE id = $1',
      [projectId]
    );

    if (result.rows.length === 0) {
      return null;
    }

    const project = this.mapRowToProject(result.rows[0]);
    await this.cacheProject(project);

    return project;
  }

  /**
   * Get project by slug
   */
  async getProjectBySlug(slug: string): Promise<Project | null> {
    const result = await this.pool.query(
      'SELECT * FROM projects WHERE slug = $1',
      [slug]
    );

    if (result.rows.length === 0) {
      return null;
    }

    return this.mapRowToProject(result.rows[0]);
  }

  /**
   * List projects for owner
   */
  async listProjects(
    ownerId: string,
    status: 'active' | 'archived' | 'all' = 'active'
  ): Promise<Project[]> {
    let query = 'SELECT * FROM projects WHERE owner_id = $1';
    const params: any[] = [ownerId];

    if (status !== 'all') {
      query += ' AND status = $2';
      params.push(status);
    }

    query += ' ORDER BY created_at DESC';

    const result = await this.pool.query(query, params);

    return result.rows.map(this.mapRowToProject);
  }

  /**
   * Update project
   */
  async updateProject(
    projectId: string,
    updates: Partial<Project>
  ): Promise<Project> {
    const existing = await this.getProject(projectId);
    if (!existing) {
      throw new Error(`Project ${projectId} not found`);
    }

    const result = await this.pool.query(
      `
      UPDATE projects 
      SET 
        name = COALESCE($1, name),
        settings = COALESCE($2, settings),
        status = COALESCE($3, status),
        updated_at = NOW()
      WHERE id = $4
      RETURNING *
      `,
      [
        updates.name,
        updates.settings ? JSON.stringify(updates.settings) : null,
        updates.status,
        projectId,
      ]
    );

    const project = this.mapRowToProject(result.rows[0]);

    // Invalidate cache
    await this.redis.del(`project:${projectId}`);
    await this.cacheProject(project);

    console.log(`✅ Updated project: ${project.name}`);

    return project;
  }

  /**
   * Delete project (soft delete - archive)
   */
  async deleteProject(projectId: string): Promise<void> {
    await this.pool.query(
      `UPDATE projects SET status = 'archived', updated_at = NOW() WHERE id = $1`,
      [projectId]
    );

    await this.redis.del(`project:${projectId}`);

    console.log(`✅ Archived project: ${projectId}`);
  }

  /**
   * Hard delete project (removes all data)
   */
  async hardDeleteProject(projectId: string): Promise<void> {
    const project = await this.getProject(projectId);
    if (!project) {
      throw new Error(`Project ${projectId} not found`);
    }

    // Delete project directory
    try {
      await fs.rm(project.settings.publishDirectory, { recursive: true, force: true });
    } catch (error) {
      console.error('Failed to delete project directory:', error);
    }

    // Delete from database (cascades to canvas_states and theme_vault)
    await this.pool.query('DELETE FROM projects WHERE id = $1', [projectId]);

    // Clear cache
    await this.redis.del(`project:${projectId}`);

    console.log(`✅ Hard deleted project: ${projectId}`);
  }

  /**
   * Get project canvas state
   */
  async getProjectCanvasState(projectId: string): Promise<any | null> {
    const result = await this.pool.query(
      'SELECT state FROM canvas_states WHERE project_id = $1 ORDER BY updated_at DESC LIMIT 1',
      [projectId]
    );

    if (result.rows.length === 0) {
      return null;
    }

    return result.rows[0].state;
  }

  /**
   * Save project canvas state
   */
  async saveProjectCanvasState(projectId: string, state: any): Promise<void> {
    await this.pool.query(
      `
      INSERT INTO canvas_states (project_id, state)
      VALUES ($1, $2)
      ON CONFLICT (project_id) 
      DO UPDATE SET state = $2, updated_at = NOW()
      `,
      [projectId, JSON.stringify(state)]
    );

    console.log(`✅ Saved canvas state for project: ${projectId}`);
  }

  /**
   * Get project active theme
   */
  async getProjectTheme(projectId: string): Promise<any | null> {
    const project = await this.getProject(projectId);
    if (!project?.settings.themeId) {
      return null;
    }

    const result = await this.pool.query(
      'SELECT * FROM theme_vault WHERE id = $1 AND project_id = $2',
      [project.settings.themeId, projectId]
    );

    if (result.rows.length === 0) {
      return null;
    }

    return result.rows[0];
  }

  /**
   * Set project active theme
   */
  async setProjectTheme(projectId: string, themeId: string): Promise<void> {
    const project = await this.getProject(projectId);
    if (!project) {
      throw new Error(`Project ${projectId} not found`);
    }

    project.settings.themeId = themeId;

    await this.updateProject(projectId, { settings: project.settings });

    console.log(`✅ Set theme ${themeId} for project ${projectId}`);
  }

  /**
   * Generate unique slug from name
   */
  private generateSlug(name: string): string {
    const base = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');

    const random = Math.random().toString(36).substring(2, 6);

    return `${base}-${random}`;
  }

  /**
   * Create project directory structure
   */
  private async createProjectDirectories(publishDir: string): Promise<void> {
    await fs.mkdir(publishDir, { recursive: true });
    await fs.mkdir(path.join(publishDir, 'assets'), { recursive: true });
    await fs.mkdir(path.join(publishDir, 'pages'), { recursive: true });
    await fs.mkdir(path.join(publishDir, 'components'), { recursive: true });

    console.log(`✅ Created project directories: ${publishDir}`);
  }

  /**
   * Map database row to Project
   */
  private mapRowToProject(row: any): Project {
    return {
      id: row.id,
      name: row.name,
      slug: row.slug,
      ownerId: row.owner_id,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      settings: typeof row.settings === 'string' ? JSON.parse(row.settings) : row.settings,
      status: row.status,
    };
  }

  /**
   * Cache project in Redis
   */
  private async cacheProject(project: Project): Promise<void> {
    await this.redis.set(
      `project:${project.id}`,
      JSON.stringify(project),
      'EX',
      300 // 5 minutes
    );
  }
}

/**
 * Example usage:
 * 
 * const projectService = new ProjectIsolationService(pool, redis);
 * await projectService.initialize();
 * 
 * const project = await projectService.createProject(
 *   'Ghaem Plastic',
 *   'user-123',
 *   { domain: 'ghaem-plastic.com' }
 * );
 * 
 * const canvasState = await projectService.getProjectCanvasState(project.id);
 */

export default ProjectIsolationService;
