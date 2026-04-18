/**
 * @fileoverview PluginLoaderService Unit Tests
 * @module test/services/plugin-loader
 *
 * Tests:
 * - loadFromNPM() happy path and failure path
 * - loadFromGitHub() happy path and failure path
 * - loadFromLocal() happy path and failure path
 * - Singleton behaviour
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { PluginLoaderService } from '../../src/services/plugin-loader.service.js';
import { PluginType, PluginContext } from '../../src/types/plugin.types.js';

// ─── Mocks ────────────────────────────────────────────────────────────────────

// Mock child_process.exec — default: call cb with success
vi.mock('child_process', () => ({
  exec: vi.fn((_cmd: string, cb: any) => cb(null, '', '')),
}));

// fs/promises must expose both named AND default exports since the service uses
// `import fs from 'fs/promises'` (default import).
vi.mock('fs/promises', () => {
  const readFile = vi.fn();
  const mkdir = vi.fn().mockResolvedValue(undefined);
  const writeFile = vi.fn().mockResolvedValue(undefined);
  const access = vi.fn().mockResolvedValue(undefined);
  const fsMock = { readFile, mkdir, writeFile, access };
  return {
    default: fsMock,
    ...fsMock,
  };
});

vi.mock('../../src/services/cache.service.js', () => ({
  getCacheService: vi.fn().mockResolvedValue({
    get: vi.fn().mockResolvedValue(null),
    set: vi.fn().mockResolvedValue('OK'),
    invalidate: vi.fn().mockResolvedValue(undefined),
    healthCheck: vi.fn().mockReturnValue(true),
  }),
}));

vi.mock('../../src/services/plugin-registry.service.js', () => ({
  pluginRegistry: {
    registerPlugin: vi.fn().mockResolvedValue({ id: 'mock-plugin' }),
    getPlugin: vi.fn().mockResolvedValue(null),
  },
  selectVariant: vi.fn().mockReturnValue('A'),
}));

// ─── Fixtures ─────────────────────────────────────────────────────────────────

const mockManifest = {
  id: 'mock-plugin',
  name: 'mock-plugin',
  displayName: 'Mock Plugin',
  description: 'A mock plugin for testing',
  version: '1.0.0',
  author: 'Test',
  type: PluginType.CUSTOM,
  context: PluginContext.CLIENT,
  artemisVersion: '>=0.7.0',
  tags: [],
  dependencies: [],
  configSchema: [],
  envVariables: [],
  license: 'MIT',
  hookExport: 'useMockPlugin',
  actions: [],
  stateHooks: [],
  events: [],
};

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('PluginLoaderService — singleton', () => {
  it('getInstance() called twice returns the same instance', () => {
    const a = PluginLoaderService.getInstance();
    const b = PluginLoaderService.getInstance();
    expect(a).toBe(b);
  });
});

describe('PluginLoaderService — loadFromNPM()', () => {
  beforeEach(async () => {
    const { exec } = await import('child_process');
    const fs = await import('fs/promises');
    vi.mocked(exec).mockReset().mockImplementation((_cmd: string, cb: any) => cb(null, '', ''));
    vi.mocked(fs.readFile).mockReset();
    vi.mocked(fs.mkdir).mockResolvedValue(undefined as any);
  });

  it('returns a PluginManifest when the package is valid', async () => {
    const fs = await import('fs/promises');
    vi.mocked(fs.readFile).mockResolvedValueOnce(JSON.stringify(mockManifest) as any);

    const loader = PluginLoaderService.getInstance();
    const manifest = await loader.loadFromNPM('@mock/plugin');

    expect(manifest.id).toBe('mock-plugin');
    expect(manifest.version).toBe('1.0.0');
  });

  it('throws an Error when the package install fails', async () => {
    const { exec } = await import('child_process');
    vi.mocked(exec).mockImplementation((_cmd: string, cb: any) =>
      cb(new Error('npm install failed'), '', '')
    );

    const loader = PluginLoaderService.getInstance();
    await expect(loader.loadFromNPM('@bad/package')).rejects.toThrow(
      'Failed to load plugin from NPM'
    );
  });
});

describe('PluginLoaderService — loadFromGitHub()', () => {
  beforeEach(async () => {
    const { exec } = await import('child_process');
    const fs = await import('fs/promises');
    vi.mocked(exec).mockReset().mockImplementation((_cmd: string, cb: any) => cb(null, '', ''));
    vi.mocked(fs.readFile).mockReset();
    vi.mocked(fs.access).mockResolvedValue(undefined as any); // repo already exists
    vi.mocked(fs.mkdir).mockResolvedValue(undefined as any);
  });

  it('returns a PluginManifest when the GitHub repo is valid', async () => {
    const fs = await import('fs/promises');
    vi.mocked(fs.readFile).mockResolvedValueOnce(JSON.stringify(mockManifest) as any);
    vi.mocked(fs.access).mockResolvedValue(undefined as any); // repo already cloned

    const loader = PluginLoaderService.getInstance();
    const manifest = await loader.loadFromGitHub('org/mock-plugin-repo');

    expect(manifest.id).toBe('mock-plugin');
  });

  it('throws an Error when the GitHub clone fails', async () => {
    const fs = await import('fs/promises');
    const { exec } = await import('child_process');

    vi.mocked(fs.access).mockRejectedValue(new Error('ENOENT')); // repo not cloned
    vi.mocked(exec).mockImplementation((_cmd: string, cb: any) =>
      cb(new Error('git clone failed'), '', '')
    );

    const loader = PluginLoaderService.getInstance();
    await expect(loader.loadFromGitHub('org/bad-repo')).rejects.toThrow(
      'Failed to load plugin from GitHub'
    );
  });
});

describe('PluginLoaderService — loadFromLocal()', () => {
  beforeEach(async () => {
    const { exec } = await import('child_process');
    const fs = await import('fs/promises');
    vi.mocked(exec).mockReset().mockImplementation((_cmd: string, cb: any) => cb(null, '', ''));
    vi.mocked(fs.readFile).mockReset();
    vi.mocked(fs.mkdir).mockResolvedValue(undefined as any);
  });

  it('parses a local manifest file and returns PluginManifest', async () => {
    const fs = await import('fs/promises');
    vi.mocked(fs.readFile).mockResolvedValueOnce(JSON.stringify(mockManifest) as any);

    const loader = PluginLoaderService.getInstance();
    const manifest = await loader.loadFromLocal('/fake/path/artemis-plugin.json');

    expect(manifest.id).toBe('mock-plugin');
    expect(manifest.version).toBe('1.0.0');
  });

  it('throws an Error when manifest file is missing', async () => {
    const fs = await import('fs/promises');
    vi.mocked(fs.readFile).mockRejectedValueOnce(new Error('ENOENT: file not found') as any);

    const loader = PluginLoaderService.getInstance();
    await expect(loader.loadFromLocal('/nonexistent/path')).rejects.toThrow(
      'Failed to load plugin from local filesystem'
    );
  });
});

