/**
 * Artemis API Client
 * Frontend service for communicating with Artemis Backend
 */

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3100';

class ArtemisAPI {
  constructor(baseURL = API_BASE_URL) {
    this.baseURL = baseURL;
  }

  async request(endpoint, options = {}) {
    const url = `${this.baseURL}${endpoint}`;
    const config = {
      headers: {
        'Content-Type': 'application/json',
        ...options.headers
      },
      ...options
    };

    try {
      const response = await fetch(url, config);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || `HTTP ${response.status}`);
      }

      return data;
    } catch (error) {
      console.error('API Request Error:', error);
      throw error;
    }
  }

  // Canvas Methods
  async getCanvasState() {
    return this.request('/api/canvas/state');
  }

  async updateCanvasState(state) {
    return this.request('/api/canvas/state', {
      method: 'POST',
      body: JSON.stringify(state)
    });
  }

  async addElement(element) {
    return this.request('/api/canvas/elements', {
      method: 'POST',
      body: JSON.stringify(element)
    });
  }

  async updateElement(id, updates) {
    return this.request(`/api/canvas/elements/${id}`, {
      method: 'PUT',
      body: JSON.stringify(updates)
    });
  }

  async deleteElement(id) {
    return this.request(`/api/canvas/elements/${id}`, {
      method: 'DELETE'
    });
  }

  async undo() {
    return this.request('/api/canvas/undo', { method: 'POST' });
  }

  async clearCanvas() {
    return this.request('/api/canvas/clear', { method: 'POST' });
  }

  // Code Generation Methods
  async generateCode(elements, options = {}) {
    return this.request('/api/codegen/generate', {
      method: 'POST',
      body: JSON.stringify({ elements, options })
    });
  }

  async generateProject(elements, projectName, framework = 'react') {
    return this.request('/api/codegen/generate-project', {
      method: 'POST',
      body: JSON.stringify({ elements, projectName, framework })
    });
  }

  // Effects Methods
  async getEffectsList() {
    return this.request('/api/effects/list');
  }

  async getEffect(id) {
    return this.request(`/api/effects/${id}`);
  }

  async applyEffect(elementId, effectId, options = {}) {
    return this.request('/api/effects/apply', {
      method: 'POST',
      body: JSON.stringify({ elementId, effectId, options })
    });
  }

  async createCustomEffect(name, css, type = 'custom') {
    return this.request('/api/effects/custom', {
      method: 'POST',
      body: JSON.stringify({ name, css, type })
    });
  }

  // Project Methods
  async getProjects() {
    return this.request('/api/projects');
  }

  async getProject(id) {
    return this.request(`/api/projects/${id}`);
  }

  async createProject(name, description, canvas = {}) {
    return this.request('/api/projects', {
      method: 'POST',
      body: JSON.stringify({ name, description, canvas })
    });
  }

  async updateProject(id, updates) {
    return this.request(`/api/projects/${id}`, {
      method: 'PUT',
      body: JSON.stringify(updates)
    });
  }

  async deleteProject(id) {
    return this.request(`/api/projects/${id}`, {
      method: 'DELETE'
    });
  }

  async exportProject(id, format = 'json') {
    return this.request(`/api/projects/${id}/export?format=${format}`);
  }

  // Snapping & Guides
  async snapRealtime(elementId, position, elements, threshold = 8) {
    return this.request('/api/canvas/snap-realtime', {
      method: 'POST',
      body: JSON.stringify({ elementId, position, elements, threshold })
    });
  }

  async getGuides() {
    return this.request('/api/canvas/guides');
  }

  // Component Registry
  async getComponentProperties(componentType) {
    return this.request(`/api/components/registry/${componentType}`);
  }

  async getComponentStyles(componentType) {
    return this.request(`/api/components/styles/${componentType}`);
  }

  // Logic Plugins
  async getLogicPlugins() {
    return this.request('/api/plugins/logic');
  }

  async getLogicPlugin(pluginId) {
    return this.request(`/api/plugins/logic/${pluginId}`);
  }

  async bindLogicAction(elementId, eventType, pluginId, config) {
    return this.request('/api/plugins/bind', {
      method: 'POST',
      body: JSON.stringify({ elementId, eventType, pluginId, config })
    });
  }

  // Publishing
  async publish(elements, options = {}) {
    return this.request('/api/publish/publish', {
      method: 'POST',
      body: JSON.stringify({ elements, options })
    });
  }

  async preview(elements) {
    return this.request('/api/publish/preview', {
      method: 'POST',
      body: JSON.stringify({ elements })
    });
  }

  async getBuildStatus(buildId) {
    return this.request(`/api/publish/status/${buildId}`);
  }

  // Health Check
  async healthCheck() {
    return this.request('/health');
  }

  // ===== PHASE 26: Reverse-Plugin Engine & Hot-Sync =====

  /**
   * Get Live Plugin Registry
   * Fetches all plugins from hot-watcher cache
   * @returns {Promise<Array>} Array of plugin metadata with category, version, props, manifest
   */
  async getPluginRegistry() {
    return this.request('/api/plugins/live-registry');
  }

  /**
   * Upload React Component File
   * Parses component and generates Artemis plugin automatically
   * @param {File} file - React component file (.jsx or .tsx)
   * @returns {Promise<Object>} Parsed plugin metadata
   */
  async uploadComponent(file) {
    const formData = new FormData();
    formData.append('component', file);

    const url = `${this.baseURL}/api/plugins/upload`;
    const response = await fetch(url, {
      method: 'POST',
      body: formData
      // Don't set Content-Type - let browser set multipart/form-data boundary
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || `Upload failed: ${response.status}`);
    }

    return data;
  }

  /**
   * Parse Component from String
   * Analyzes React component source code and extracts metadata
   * @param {string} componentCode - React component source code
   * @returns {Promise<Object>} Parsed component metadata
   */
  async parseComponent(componentCode) {
    return this.request('/api/plugins/parse', {
      method: 'POST',
      body: JSON.stringify({ componentCode })
    });
  }

  /**
   * Refresh Plugin Registry
   * Forces hot-watcher to rescan /app/plugins directory
   * @returns {Promise<Object>} Refresh status
   */
  async refreshPluginRegistry() {
    return this.request('/api/plugins/refresh-registry', {
      method: 'POST'
    });
  }

  /**
   * Get Plugin Categories
   * Returns all unique plugin categories
   * @returns {Promise<Array>} Array of category strings
   */
  async getPluginCategories() {
    return this.request('/api/plugins/categories');
  }

  /**
   * Search Plugins
   * Search plugins by name, description, or tags
   * @param {string} query - Search query
   * @returns {Promise<Array>} Array of matching plugins
   */
  async searchPlugins(query) {
    return this.request(`/api/plugins/search-live?q=${encodeURIComponent(query)}`);
  }

  /**
   * Get Hot-Watcher Status
   * Returns watcher status and monitored directory info
   * @returns {Promise<Object>} Watcher status
   */
  async getWatcherStatus() {
    return this.request('/api/plugins/watcher/status');
  }

  /**
   * Get Single Plugin Details
   * Fetches full manifest for specific plugin
   * @param {string} pluginId - Plugin ID
   * @returns {Promise<Object>} Full plugin manifest
   */
  async getPlugin(pluginId) {
    return this.request(`/api/plugins/${pluginId}`);
  }

  /**
   * Delete Plugin
   * Removes plugin from registry and filesystem
   * @param {string} pluginId - Plugin ID to delete
   * @returns {Promise<Object>} Deletion status
   */
  async deletePlugin(pluginId) {
    return this.request(`/api/plugins/${pluginId}`, {
      method: 'DELETE'
    });
  }
}

// Export singleton instance
export const artemisAPI = new ArtemisAPI();
export default artemisAPI;
