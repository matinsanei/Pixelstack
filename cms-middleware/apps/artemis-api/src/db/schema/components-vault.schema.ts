/**
 * @fileoverview Component Vault Table Schema
 * @module db/schema/components-vault
 * 
 * PostgreSQL persistence for UI components
 * Enables disaster recovery and version history
 */

import { z } from 'zod';

export const ComponentVaultSchema = z.object({
  id: z.string().uuid(),
  component_name: z.string().min(1).max(64),
  raw_json: z.string(), // Stringified CanvasState
  tsx_code: z.string(),
  version_hash: z.string().length(64), // SHA-256
  metadata: z.object({
    author: z.string().optional(),
    version: z.string().optional(),
    timestamp: z.string().datetime(),
    fileSize: z.number().int().positive()
  }).optional(),
  created_at: z.date(),
  updated_at: z.date()
});

export type ComponentVault = z.infer<typeof ComponentVaultSchema>;

/**
 * SQL Migration for components_vault table
 */
export const COMPONENTS_VAULT_MIGRATION = `
CREATE TABLE IF NOT EXISTS components_vault (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  component_name VARCHAR(64) NOT NULL UNIQUE,
  raw_json TEXT NOT NULL,
  tsx_code TEXT NOT NULL,
  version_hash CHAR(64) NOT NULL,
  metadata JSONB,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Index for fast lookups by component name
CREATE INDEX IF NOT EXISTS idx_components_vault_name ON components_vault(component_name);

-- Index for version tracking
CREATE INDEX IF NOT EXISTS idx_components_vault_hash ON components_vault(version_hash);

-- Index for temporal queries
CREATE INDEX IF NOT EXISTS idx_components_vault_updated ON components_vault(updated_at DESC);

-- Trigger to auto-update updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_components_vault_updated_at ON components_vault;
CREATE TRIGGER update_components_vault_updated_at
  BEFORE UPDATE ON components_vault
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();
`;

/**
 * Component vault version history table
 */
export const COMPONENTS_VAULT_HISTORY_MIGRATION = `
CREATE TABLE IF NOT EXISTS components_vault_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  component_name VARCHAR(64) NOT NULL,
  raw_json TEXT NOT NULL,
  tsx_code TEXT NOT NULL,
  version_hash CHAR(64) NOT NULL,
  metadata JSONB,
  created_at TIMESTAMP DEFAULT NOW()
);

-- Index for component history lookups
CREATE INDEX IF NOT EXISTS idx_components_vault_history_name ON components_vault_history(component_name);
CREATE INDEX IF NOT EXISTS idx_components_vault_history_created ON components_vault_history(created_at DESC);
`;
