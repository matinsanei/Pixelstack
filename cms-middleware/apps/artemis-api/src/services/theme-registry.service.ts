/**
 * @file theme-registry.service.ts
 * @description Global Design Token Registry Service
 * Manages design tokens (colors, radius, typography) with PostgreSQL persistence,
 * versioning, and Redis caching for high-velocity deployment
 * Part of Phase 24: Global Token System
 */

import type { Pool } from 'pg';
import type Redis from 'ioredis';

/**
 * Design Token Types
 */
export interface DesignTokens {
  colors: {
    primary: string;
    secondary: string;
    accent: string;
    surface: string;
    background: string;
    foreground: string;
    muted: string;
    border: string;
    error: string;
    success: string;
    warning: string;
    info: string;
  };
  radius: {
    none: string;
    sm: string;
    md: string;
    lg: string;
    xl: string;
    full: string;
  };
  typography: {
    fontFamily: {
      sans: string;
      serif: string;
      mono: string;
    };
    fontSize: {
      xs: string;
      sm: string;
      base: string;
      lg: string;
      xl: string;
      '2xl': string;
      '3xl': string;
      '4xl': string;
    };
    fontWeight: {
      light: number;
      normal: number;
      medium: number;
      semibold: number;
      bold: number;
    };
    lineHeight: {
      tight: string;
      normal: string;
      relaxed: string;
    };
  };
  spacing: {
    xs: string;
    sm: string;
    md: string;
    lg: string;
    xl: string;
    '2xl': string;
  };
  shadows: {
    none: string;
    sm: string;
    md: string;
    lg: string;
    xl: string;
    '2xl': string;
  };
}

/**
 * Theme Registry Entry
 */
export interface ThemeRegistry {
  id: string;
  projectId: string;
  name: string;
  version: string;
  tokens: DesignTokens;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  createdBy?: string;
}

/**
 * Default Design Tokens (Tailwind-inspired)
 */
const DEFAULT_TOKENS: DesignTokens = {
  colors: {
    primary: '#3b82f6',      // blue-500
    secondary: '#8b5cf6',    // violet-500
    accent: '#f59e0b',       // amber-500
    surface: '#ffffff',
    background: '#f9fafb',   // gray-50
    foreground: '#111827',   // gray-900
    muted: '#6b7280',        // gray-500
    border: '#e5e7eb',       // gray-200
    error: '#ef4444',        // red-500
    success: '#10b981',      // green-500
    warning: '#f59e0b',      // amber-500
    info: '#3b82f6',         // blue-500
  },
  radius: {
    none: '0',
    sm: '0.125rem',
    md: '0.375rem',
    lg: '0.5rem',
    xl: '0.75rem',
    full: '9999px',
  },
  typography: {
    fontFamily: {
      sans: 'ui-sans-serif, system-ui, sans-serif',
      serif: 'ui-serif, Georgia, serif',
      mono: 'ui-monospace, monospace',
    },
    fontSize: {
      xs: '0.75rem',
      sm: '0.875rem',
      base: '1rem',
      lg: '1.125rem',
      xl: '1.25rem',
      '2xl': '1.5rem',
      '3xl': '1.875rem',
      '4xl': '2.25rem',
    },
    fontWeight: {
      light: 300,
      normal: 400,
      medium: 500,
      semibold: 600,
      bold: 700,
    },
    lineHeight: {
      tight: '1.25',
      normal: '1.5',
      relaxed: '1.75',
    },
  },
  spacing: {
    xs: '0.25rem',
    sm: '0.5rem',
    md: '1rem',
    lg: '1.5rem',
    xl: '2rem',
    '2xl': '3rem',
  },
  shadows: {
    none: 'none',
    sm: '0 1px 2px 0 rgb(0 0 0 / 0.05)',
    md: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
    lg: '0 10px 15px -3px rgb(0 0 0 / 0.1)',
    xl: '0 20px 25px -5px rgb(0 0 0 / 0.1)',
    '2xl': '0 25px 50px -12px rgb(0 0 0 / 0.25)',
  },
};

/**
 * Theme Registry Service
 */
export class ThemeRegistryService {
  private redisClient: Redis | null = null;
  private pgPool: Pool;
  private readonly CACHE_TTL = 3600; // 1 hour
  private readonly CACHE_PREFIX = 'theme:';

  constructor(pgPool: Pool, redisClient?: Redis) {
    this.pgPool = pgPool;
    this.redisClient = redisClient || null;
  }

  /**
   * Initialize Redis connection
   */
  async initRedis(redisClient: Redis): Promise<void> {
    try {
      this.redisClient = redisClient;

      this.redisClient.on('error', (err: Error) => {
        console.error('Redis Client Error:', err);
      });

      console.log('✅ Redis connected for theme caching');
    } catch (error) {
      console.warn('⚠️  Redis unavailable, using PostgreSQL only:', error);
      this.redisClient = null;
    }
  }

  /**
   * Create theme_vault table if not exists
   */
  async initDatabase(): Promise<void> {
    const query = `
      CREATE TABLE IF NOT EXISTS theme_vault (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        project_id VARCHAR(255) NOT NULL,
        name VARCHAR(255) NOT NULL,
        version VARCHAR(50) NOT NULL,
        tokens JSONB NOT NULL,
        is_active BOOLEAN DEFAULT false,
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW(),
        created_by VARCHAR(255),
        UNIQUE(project_id, version)
      );

      CREATE INDEX IF NOT EXISTS idx_theme_vault_project_id ON theme_vault(project_id);
      CREATE INDEX IF NOT EXISTS idx_theme_vault_active ON theme_vault(project_id, is_active);
    `;

    await this.pgPool.query(query);
    console.log('✅ theme_vault table initialized');
  }

  /**
   * Get active theme for a project
   */
  async getActiveTheme(projectId: string): Promise<ThemeRegistry | null> {
    const cacheKey = `${this.CACHE_PREFIX}${projectId}:active`;

    // Try Redis cache first
    if (this.redisClient) {
      try {
        const cached = await this.redisClient.get(cacheKey);
        if (cached) {
          return JSON.parse(cached);
        }
      } catch (error) {
        console.error('Redis get error:', error);
      }
    }

    // Fallback to PostgreSQL
    const result = await this.pgPool.query(
      `SELECT * FROM theme_vault 
       WHERE project_id = $1 AND is_active = true 
       ORDER BY updated_at DESC 
       LIMIT 1`,
      [projectId]
    );

    if (result.rows.length === 0) {
      return null;
    }

    const theme = this.mapRowToTheme(result.rows[0]);

    // Cache in Redis
    if (this.redisClient) {
      try {
        await this.redisClient.setex(
          cacheKey,
          this.CACHE_TTL,
          JSON.stringify(theme)
        );
      } catch (error) {
        console.error('Redis set error:', error);
      }
    }

    return theme;
  }

  /**
   * Get theme by ID
   */
  async getThemeById(themeId: string): Promise<ThemeRegistry | null> {
    const cacheKey = `${this.CACHE_PREFIX}id:${themeId}`;

    // Try Redis cache
    if (this.redisClient) {
      try {
        const cached = await this.redisClient.get(cacheKey);
        if (cached) {
          return JSON.parse(cached);
        }
      } catch (error) {
        console.error('Redis get error:', error);
      }
    }

    // PostgreSQL query
    const result = await this.pgPool.query(
      'SELECT * FROM theme_vault WHERE id = $1',
      [themeId]
    );

    if (result.rows.length === 0) {
      return null;
    }

    const theme = this.mapRowToTheme(result.rows[0]);

    // Cache
    if (this.redisClient) {
      try {
        await this.redisClient.setex(
          cacheKey,
          this.CACHE_TTL,
          JSON.stringify(theme)
        );
      } catch (error) {
        console.error('Redis set error:', error);
      }
    }

    return theme;
  }

  /**
   * Get all themes for a project
   */
  async getProjectThemes(projectId: string): Promise<ThemeRegistry[]> {
    const result = await this.pgPool.query(
      `SELECT * FROM theme_vault 
       WHERE project_id = $1 
       ORDER BY created_at DESC`,
      [projectId]
    );

    return result.rows.map(this.mapRowToTheme);
  }

  /**
   * Create new theme
   */
  async createTheme(
    projectId: string,
    name: string,
    tokens: Partial<DesignTokens> = {},
    createdBy?: string
  ): Promise<ThemeRegistry> {
    const version = this.generateVersion();
    const mergedTokens = this.mergeTokens(DEFAULT_TOKENS, tokens);

    const result = await this.pgPool.query(
      `INSERT INTO theme_vault (project_id, name, version, tokens, created_by)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [projectId, name, version, JSON.stringify(mergedTokens), createdBy]
    );

    const theme = this.mapRowToTheme(result.rows[0]);

    // Invalidate cache
    await this.invalidateCache(projectId);

    return theme;
  }

  /**
   * Update theme
   */
  async updateTheme(
    themeId: string,
    updates: {
      name?: string;
      tokens?: Partial<DesignTokens>;
      isActive?: boolean;
    }
  ): Promise<ThemeRegistry> {
    // Get existing theme
    const existing = await this.getThemeById(themeId);
    if (!existing) {
      throw new Error(`Theme ${themeId} not found`);
    }

    // Merge tokens if provided
    const newTokens = updates.tokens
      ? this.mergeTokens(existing.tokens, updates.tokens)
      : existing.tokens;

    // Build update query
    const fields: string[] = ['updated_at = NOW()'];
    const values: any[] = [];
    let paramCount = 1;

    if (updates.name) {
      fields.push(`name = $${paramCount++}`);
      values.push(updates.name);
    }

    if (updates.tokens) {
      fields.push(`tokens = $${paramCount++}`);
      values.push(JSON.stringify(newTokens));
    }

    if (updates.isActive !== undefined) {
      // If setting to active, deactivate other themes
      if (updates.isActive) {
        await this.pgPool.query(
          'UPDATE theme_vault SET is_active = false WHERE project_id = $1',
          [existing.projectId]
        );
      }
      fields.push(`is_active = $${paramCount++}`);
      values.push(updates.isActive);
    }

    values.push(themeId);

    const result = await this.pgPool.query(
      `UPDATE theme_vault 
       SET ${fields.join(', ')} 
       WHERE id = $${paramCount}
       RETURNING *`,
      values
    );

    const theme = this.mapRowToTheme(result.rows[0]);

    // Invalidate cache
    await this.invalidateCache(existing.projectId);

    return theme;
  }

  /**
   * Delete theme
   */
  async deleteTheme(themeId: string): Promise<void> {
    const theme = await this.getThemeById(themeId);
    if (!theme) {
      throw new Error(`Theme ${themeId} not found`);
    }

    await this.pgPool.query('DELETE FROM theme_vault WHERE id = $1', [themeId]);

    // Invalidate cache
    await this.invalidateCache(theme.projectId);
  }

  /**
   * Convert tokens to CSS variables
   */
  tokensToCSS(tokens: DesignTokens): string {
    const lines: string[] = [':root {'];

    // Colors
    Object.entries(tokens.colors).forEach(([key, value]) => {
      lines.push(`  --color-${key}: ${value};`);
    });

    // Radius
    Object.entries(tokens.radius).forEach(([key, value]) => {
      lines.push(`  --radius-${key}: ${value};`);
    });

    // Typography
    Object.entries(tokens.typography.fontFamily).forEach(([key, value]) => {
      lines.push(`  --font-${key}: ${value};`);
    });

    Object.entries(tokens.typography.fontSize).forEach(([key, value]) => {
      lines.push(`  --text-${key}: ${value};`);
    });

    Object.entries(tokens.typography.fontWeight).forEach(([key, value]) => {
      lines.push(`  --font-weight-${key}: ${value};`);
    });

    // Spacing
    Object.entries(tokens.spacing).forEach(([key, value]) => {
      lines.push(`  --spacing-${key}: ${value};`);
    });

    // Shadows
    Object.entries(tokens.shadows).forEach(([key, value]) => {
      lines.push(`  --shadow-${key}: ${value};`);
    });

    lines.push('}');

    return lines.join('\n');
  }

  /**
   * Generate theme provider component
   */
  generateThemeProvider(projectId: string, tokens: DesignTokens): string {
    const cssVars = this.tokensToCSS(tokens);

    return `/**
 * Theme Provider Component
 * Auto-generated by Artemis Theme Registry
 * Project: ${projectId}
 */

'use client';

import React from 'react';

const themeStyles = \`
${cssVars}
\`;

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  React.useEffect(() => {
    const style = document.createElement('style');
    style.textContent = themeStyles;
    document.head.appendChild(style);

    return () => {
      document.head.removeChild(style);
    };
  }, []);

  return <>{children}</>;
}

export default ThemeProvider;
`;
  }

  /**
   * Helper: Map database row to ThemeRegistry
   */
  private mapRowToTheme(row: any): ThemeRegistry {
    return {
      id: row.id,
      projectId: row.project_id,
      name: row.name,
      version: row.version,
      tokens: row.tokens,
      isActive: row.is_active,
      createdAt: new Date(row.created_at),
      updatedAt: new Date(row.updated_at),
      createdBy: row.created_by,
    };
  }

  /**
   * Helper: Generate semantic version
   */
  private generateVersion(): string {
    const now = new Date();
    return `v${now.getFullYear()}.${now.getMonth() + 1}.${now.getDate()}-${now.getHours()}${now.getMinutes()}`;
  }

  /**
   * Helper: Deep merge tokens
   */
  private mergeTokens(
    base: DesignTokens,
    overrides: Partial<DesignTokens>
  ): DesignTokens {
    return {
      colors: { ...base.colors, ...overrides.colors },
      radius: { ...base.radius, ...overrides.radius },
      typography: {
        fontFamily: {
          ...base.typography.fontFamily,
          ...overrides.typography?.fontFamily,
        },
        fontSize: {
          ...base.typography.fontSize,
          ...overrides.typography?.fontSize,
        },
        fontWeight: {
          ...base.typography.fontWeight,
          ...overrides.typography?.fontWeight,
        },
        lineHeight: {
          ...base.typography.lineHeight,
          ...overrides.typography?.lineHeight,
        },
      },
      spacing: { ...base.spacing, ...overrides.spacing },
      shadows: { ...base.shadows, ...overrides.shadows },
    };
  }

  /**
   * Helper: Invalidate cache for project
   */
  private async invalidateCache(projectId: string): Promise<void> {
    if (!this.redisClient) return;

    try {
      const activeKey = `${this.CACHE_PREFIX}${projectId}:active`;
      await this.redisClient.del(activeKey);
    } catch (error) {
      console.error('Redis invalidate error:', error);
    }
  }

  /**
   * Cleanup
   */
  async close(): Promise<void> {
    if (this.redisClient) {
      await this.redisClient.quit();
    }
  }
}

/**
 * Singleton instance
 */
let themeRegistryInstance: ThemeRegistryService | null = null;

export function getThemeRegistry(pgPool: Pool): ThemeRegistryService {
  if (!themeRegistryInstance) {
    themeRegistryInstance = new ThemeRegistryService(pgPool);
  }
  return themeRegistryInstance;
}
