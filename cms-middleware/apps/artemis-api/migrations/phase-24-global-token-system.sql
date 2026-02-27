-- ============================================================
-- Phase 24: Global Token System & Multi-Tenant Isolation
-- Database Migration
-- ============================================================

-- Create UUID extension if not exists
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================
-- 1. Projects Table (Multi-Tenant Isolation)
-- ============================================================

CREATE TABLE IF NOT EXISTS projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  owner_id TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  settings JSONB DEFAULT '{}'::jsonb,
  status TEXT DEFAULT 'active' CHECK (status IN ('active', 'archived', 'suspended'))
);

-- Indexes for projects
CREATE INDEX IF NOT EXISTS idx_projects_owner ON projects(owner_id);
CREATE INDEX IF NOT EXISTS idx_projects_slug ON projects(slug);
CREATE INDEX IF NOT EXISTS idx_projects_status ON projects(status);
CREATE INDEX IF NOT EXISTS idx_projects_created ON projects(created_at DESC);

-- ============================================================
-- 2. Theme Vault Table (Global Design Tokens)
-- ============================================================

CREATE TABLE IF NOT EXISTS theme_vault (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  tokens JSONB NOT NULL,
  is_published BOOLEAN DEFAULT false,
  version INTEGER DEFAULT 1,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Indexes for theme_vault
CREATE INDEX IF NOT EXISTS idx_theme_vault_project ON theme_vault(project_id);
CREATE INDEX IF NOT EXISTS idx_theme_vault_published ON theme_vault(is_published);
CREATE INDEX IF NOT EXISTS idx_theme_vault_version ON theme_vault(project_id, version DESC);

-- ============================================================
-- 3. Theme Version History (Versioning)
-- ============================================================

CREATE TABLE IF NOT EXISTS theme_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  theme_id UUID REFERENCES theme_vault(id) ON DELETE CASCADE,
  version INTEGER NOT NULL,
  tokens JSONB NOT NULL,
  created_at TIMESTAMP DEFAULT NOW(),
  created_by TEXT
);

-- Indexes for theme_history
CREATE INDEX IF NOT EXISTS idx_theme_history_theme ON theme_history(theme_id);
CREATE INDEX IF NOT EXISTS idx_theme_history_version ON theme_history(theme_id, version DESC);

-- ============================================================
-- 4. Canvas States (Project-Scoped)
-- ============================================================

CREATE TABLE IF NOT EXISTS canvas_states (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
  state JSONB NOT NULL,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Indexes for canvas_states
CREATE INDEX IF NOT EXISTS idx_canvas_states_project ON canvas_states(project_id);
CREATE INDEX IF NOT EXISTS idx_canvas_states_updated ON canvas_states(updated_at DESC);

-- Unique constraint: one canvas state per project
CREATE UNIQUE INDEX IF NOT EXISTS idx_canvas_states_project_unique ON canvas_states(project_id);

-- ============================================================
-- 5. Component Registry (Auto-Discovery)
-- ============================================================

CREATE TABLE IF NOT EXISTS component_registry (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  file_path TEXT NOT NULL,
  relative_path TEXT NOT NULL,
  export_type TEXT CHECK (export_type IN ('default', 'named')),
  props JSONB DEFAULT '[]'::jsonb,
  has_children BOOLEAN DEFAULT false,
  artemis_config JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Indexes for component_registry
CREATE INDEX IF NOT EXISTS idx_component_registry_project ON component_registry(project_id);
CREATE INDEX IF NOT EXISTS idx_component_registry_name ON component_registry(name);

-- Unique constraint: one component per file per project
CREATE UNIQUE INDEX IF NOT EXISTS idx_component_registry_project_path ON component_registry(project_id, file_path);

-- ============================================================
-- 6. Published Builds (Deployment Tracking)
-- ============================================================

CREATE TABLE IF NOT EXISTS published_builds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
  theme_id UUID REFERENCES theme_vault(id) ON DELETE SET NULL,
  canvas_state JSONB NOT NULL,
  build_status TEXT DEFAULT 'pending' CHECK (build_status IN ('pending', 'building', 'success', 'failed')),
  build_output TEXT,
  publish_directory TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT NOW(),
  completed_at TIMESTAMP
);

-- Indexes for published_builds
CREATE INDEX IF NOT EXISTS idx_published_builds_project ON published_builds(project_id);
CREATE INDEX IF NOT EXISTS idx_published_builds_status ON published_builds(build_status);
CREATE INDEX IF NOT EXISTS idx_published_builds_created ON published_builds(created_at DESC);

-- ============================================================
-- 7. Triggers for Updated Timestamps
-- ============================================================

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply trigger to projects
DROP TRIGGER IF EXISTS update_projects_updated_at ON projects;
CREATE TRIGGER update_projects_updated_at
  BEFORE UPDATE ON projects
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- Apply trigger to theme_vault
DROP TRIGGER IF EXISTS update_theme_vault_updated_at ON theme_vault;
CREATE TRIGGER update_theme_vault_updated_at
  BEFORE UPDATE ON theme_vault
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- Apply trigger to canvas_states
DROP TRIGGER IF EXISTS update_canvas_states_updated_at ON canvas_states;
CREATE TRIGGER update_canvas_states_updated_at
  BEFORE UPDATE ON canvas_states
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- Apply trigger to component_registry
DROP TRIGGER IF EXISTS update_component_registry_updated_at ON component_registry;
CREATE TRIGGER update_component_registry_updated_at
  BEFORE UPDATE ON component_registry
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- ============================================================
-- 8. Trigger for Theme Versioning
-- ============================================================

-- Function to save theme history on update
CREATE OR REPLACE FUNCTION save_theme_history()
RETURNS TRIGGER AS $$
BEGIN
  -- Only save history if tokens changed
  IF OLD.tokens IS DISTINCT FROM NEW.tokens THEN
    -- Increment version
    NEW.version = OLD.version + 1;
    
    -- Save to history
    INSERT INTO theme_history (theme_id, version, tokens, created_at)
    VALUES (OLD.id, OLD.version, OLD.tokens, OLD.updated_at);
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply trigger to theme_vault
DROP TRIGGER IF EXISTS save_theme_history_on_update ON theme_vault;
CREATE TRIGGER save_theme_history_on_update
  BEFORE UPDATE ON theme_vault
  FOR EACH ROW
  EXECUTE FUNCTION save_theme_history();

-- ============================================================
-- 9. Seed Data (Example Projects & Themes)
-- ============================================================

-- Insert example project: Ghaem Plastic
INSERT INTO projects (id, name, slug, owner_id, settings)
VALUES (
  'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
  'Ghaem Plastic Demo',
  'ghaem-plastic-demo',
  'demo-user',
  '{"domain": "demo.ghaemplastic.com", "publishDirectory": "./published/ghaem-plastic-demo", "features": {"hotReload": true, "collaboration": false, "versionControl": true}, "limits": {"maxPages": 50, "maxAssets": 1000, "maxCollaborators": 5}}'::jsonb
) ON CONFLICT (id) DO NOTHING;

-- Insert example theme: Ghaem Brand
INSERT INTO theme_vault (id, project_id, name, tokens, is_published)
VALUES (
  'b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
  'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
  'Ghaem Industrial Brand',
  '{
    "colors": {
      "primary": "#1e40af",
      "secondary": "#10b981",
      "accent": "#f59e0b",
      "surface": "#ffffff",
      "text": "#1f2937",
      "background": "#f9fafb",
      "border": "#e5e7eb",
      "error": "#ef4444",
      "success": "#10b981",
      "warning": "#f59e0b"
    },
    "radius": 2,
    "typography": {
      "fontFamily": "Vazirmatn",
      "scale": 1.15,
      "headingWeight": 700,
      "bodyWeight": 400
    },
    "spacing": {
      "unit": 4,
      "scale": 1.5
    },
    "shadows": {
      "sm": "0 1px 2px rgba(0,0,0,0.05)",
      "md": "0 4px 6px rgba(0,0,0,0.1)",
      "lg": "0 10px 15px rgba(0,0,0,0.15)"
    }
  }'::jsonb,
  true
) ON CONFLICT (id) DO NOTHING;

-- ============================================================
-- 10. Useful Views
-- ============================================================

-- View: Active projects with their active themes
CREATE OR REPLACE VIEW active_projects_with_themes AS
SELECT 
  p.id AS project_id,
  p.name AS project_name,
  p.slug,
  p.owner_id,
  p.settings->>'domain' AS domain,
  t.id AS theme_id,
  t.name AS theme_name,
  t.tokens,
  t.version AS theme_version,
  p.created_at
FROM projects p
LEFT JOIN theme_vault t ON t.id = (p.settings->>'themeId')::uuid
WHERE p.status = 'active';

-- View: Project component counts
CREATE OR REPLACE VIEW project_component_counts AS
SELECT 
  p.id AS project_id,
  p.name AS project_name,
  COUNT(c.id) AS component_count
FROM projects p
LEFT JOIN component_registry c ON c.project_id = p.id
GROUP BY p.id, p.name;

-- View: Project build history
CREATE OR REPLACE VIEW project_build_history AS
SELECT 
  p.id AS project_id,
  p.name AS project_name,
  pb.id AS build_id,
  pb.build_status,
  pb.created_at,
  pb.completed_at,
  EXTRACT(EPOCH FROM (pb.completed_at - pb.created_at)) AS build_duration_seconds
FROM projects p
LEFT JOIN published_builds pb ON pb.project_id = p.id
ORDER BY pb.created_at DESC;

-- ============================================================
-- 11. Cleanup Functions
-- ============================================================

-- Function to clean up old theme history (keep last 10 versions)
CREATE OR REPLACE FUNCTION cleanup_old_theme_history()
RETURNS void AS $$
BEGIN
  DELETE FROM theme_history
  WHERE id IN (
    SELECT id FROM (
      SELECT id, ROW_NUMBER() OVER (PARTITION BY theme_id ORDER BY version DESC) AS rn
      FROM theme_history
    ) t WHERE t.rn > 10
  );
END;
$$ LANGUAGE plpgsql;

-- ============================================================
-- 12. Permissions (Optional - adjust as needed)
-- ============================================================

-- Grant permissions to artemis_api user
-- GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO artemis_api;
-- GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO artemis_api;

-- ============================================================
-- Migration Complete
-- ============================================================

-- Verify tables
DO $$
DECLARE
  table_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO table_count
  FROM information_schema.tables
  WHERE table_schema = 'public'
  AND table_name IN (
    'projects',
    'theme_vault',
    'theme_history',
    'canvas_states',
    'component_registry',
    'published_builds'
  );
  
  IF table_count = 6 THEN
    RAISE NOTICE '✅ Phase 24 migration complete - all 6 tables created';
  ELSE
    RAISE EXCEPTION '❌ Migration incomplete - expected 6 tables, found %', table_count;
  END IF;
END $$;
