/**
 * Admin Panel API Service
 */

import { getAccessToken, removeAccessToken } from './authStore';

const API_BASE_URL = import.meta.env.VITE_ADMIN_API_URL || '';

console.log('🔧 Admin API Configuration:');
console.log('   API_BASE_URL:', API_BASE_URL);
console.log('   VITE_ADMIN_API_URL:', import.meta.env.VITE_ADMIN_API_URL);
console.log('   Full API path example:', `${API_BASE_URL}/api/admin/sales/dashboard`);

function buildUrl(endpoint) {
  const fullEndpoint = endpoint.startsWith('/api') ? endpoint : `/api${endpoint}`;
  return `${API_BASE_URL}${fullEndpoint}`;
}

async function apiCall(endpoint, options = {}) {
  try {
    const token = getAccessToken();
    const url = buildUrl(endpoint);
    const response = await fetch(url, {
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(token && { Authorization: `Bearer ${token}` }),
        ...options.headers,
      },
      ...options,
    });

    if (response.status === 401) {
      removeAccessToken();
      window.location.href = '/login';
      throw new Error('Session expired. Redirecting to login...');
    }

    const data = await response.json();

    if (response.status === 500 && data.message && /token has expired/i.test(data.message)) {
      removeAccessToken();
      window.location.href = '/login';
      throw new Error('Session expired. Redirecting to login...');
    }

    if (!response.ok) {
      throw new Error(data.message || data.error || `API Error: ${response.status}`);
    }

    if (!data.success) {
      throw new Error(data.message || data.error || 'API call failed');
    }
    return data.data;
  } catch (error) {
    console.error(`❌ API Call Failed [${endpoint}]:`, error);
    throw error;
  }
}

async function apiCallFull(endpoint, options = {}) {
  try {
    const token = getAccessToken();
    const url = buildUrl(endpoint);

    const response = await fetch(url, {
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(token && { 'Authorization': `Bearer ${token}` }),
        ...options.headers,
      },
      ...options,
    });

    if (response.status === 401) {
      removeAccessToken();
      window.location.href = '/login';
      throw new Error('Session expired. Redirecting to login...');
    }

    const data = await response.json();

    if (response.status === 500 && data.message && /token has expired/i.test(data.message)) {
      removeAccessToken();
      window.location.href = '/login';
      throw new Error('Session expired. Redirecting to login...');
    }

    if (!response.ok) {
      throw new Error(data.message || data.error || `API Error: ${response.status}`);
    }

    if (!data.success) {
      throw new Error(data.message || data.error || 'API call failed');
    }

    return data;
  } catch (error) {
    console.error(`❌ API Call Failed [${endpoint}]:`, error);
    throw error;
  }
}

// ============================================
// Sales Analytics APIs
// ============================================

export const salesApi = {
  /**
   */
  async getKPIs() {
    return apiCall('/admin/sales/kpis');
  },

  /**
   */
  async getRevenueData() {
    return apiCall('/admin/sales/revenue');
  },

  /**
   */
  async getSalesFunnel() {
    return apiCall('/admin/sales/funnel');
  },

  /**
   */
  async getTopProducts(limit = 5) {
    return apiCall(`/admin/sales/top-products?limit=${limit}`);
  },

  /**
   */
  async getRegionalPerformance() {
    return apiCall('/admin/sales/regional');
  },

  /**
   */
  async getDashboard() {
    return apiCall('/admin/sales/dashboard');
  },
};

// ============================================
// Executive Overview APIs
// ============================================

export const executiveApi = {
  /**
   */
  async getKPIs() {
    return apiCall('/admin/executive/kpis');
  },

  /**
   */
  async getComparativeMetrics() {
    return apiCall('/admin/executive/comparative');
  },

  /**
   */
  async getPerformanceAlerts(type = 'all') {
    const query = type !== 'all' ? `?type=${type}` : '';
    return apiCall(`/admin/executive/alerts${query}`);
  },

  /**
   */
  async getRevenueBreakdown() {
    return apiCall('/admin/executive/revenue-breakdown');
  },

  /**
   */
  async getTopPerformers() {
    return apiCall('/admin/executive/top-performers');
  },

  /**
   */
  async getDashboard() {
    return apiCall('/admin/executive/dashboard');
  },
};

// ============================================
// Operations Center APIs
// ============================================

export const operationsApi = {
  /**
   * Get operational KPIs
   */
  async getKPIs() {
    return apiCall('/admin/operations/kpis');
  },

  /**
   * Get realtime orders
   * @param {string} status - Status filter: 'all', 'pending', 'processing', 'completed'
   */
  async getRealtimeOrders(status = 'all') {
    const query = status !== 'all' ? `?status=${status}` : '';
    return apiCall(`/admin/operations/orders${query}`);
  },

  /**
   * Get inventory alerts
   */
  async getInventoryAlerts() {
    return apiCall('/admin/operations/inventory-alerts');
  },

  /**
   * Get system health status
   */
  async getSystemHealth() {
    return apiCall('/admin/operations/system-health');
  },

  /**
   * Get performance metrics
   */
  async getPerformanceMetrics() {
    return apiCall('/admin/operations/performance');
  },

  /**
   * Get team activity
   */
  async getTeamActivity() {
    return apiCall('/admin/operations/team-activity');
  },

  /**
   * Get full operations dashboard
   */
  async getDashboard() {
    return apiCall('/admin/operations/dashboard');
  },
};

// ============================================
// Customer Intelligence APIs
// ============================================

export const customerApi = {
  /**
   */
  async getSegments() {
    return apiCall('/admin/customers/segments');
  },

  /**
   */
  async getCohortAnalysis() {
    return apiCall('/admin/customers/cohort');
  },

  /**
   */
  async getBehaviorPatterns() {
    return apiCall('/admin/customers/behavior');
  },

  /**
   */
  async getLifetimeValue() {
    return apiCall('/admin/customers/lifetime-value');
  },

  /**
   */
  async getChurnData() {
    return apiCall('/admin/customers/churn');
  },

  /**
   */
  async getEngagementMetrics() {
    return apiCall('/admin/customers/engagement');
  },

  /**
   */
  async getDashboard() {
    return apiCall('/admin/customers/dashboard');
  },
};

// ============================================
// Financial Performance APIs
// ============================================

export const financialApi = {
  /**
   */
  async getKPIs() {
    return apiCall('/admin/financial/kpis');
  },

  /**
   */
  async getProfitMargin() {
    return apiCall('/admin/financial/profit-margin');
  },

  /**
   */
  async getCashFlow() {
    return apiCall('/admin/financial/cash-flow');
  },

  /**
   */
  async getExpenseBreakdown() {
    return apiCall('/admin/financial/expenses');
  },

  /**
   */
  async getRevenueStreams() {
    return apiCall('/admin/financial/revenue-streams');
  },

  /**
   */
  async getFinancialRatios() {
    return apiCall('/admin/financial/ratios');
  },

  /**
   */
  async getDashboard() {
    return apiCall('/admin/financial/dashboard');
  },
};

// ============================================
// Product Management APIs
// ============================================

export const productApi = {
  /**
   */
  async getProducts(params = {}) {
    const queryString = new URLSearchParams(params).toString();
    return apiCall(`/admin/products?${queryString}`);
  },

  /**
   */
  async getProduct(id) {
    return apiCall(`/admin/products/${id}`);
  },

  /**
   */
  async createProduct(productData) {
    return apiCall('/admin/products', {
      method: 'POST',
      body: JSON.stringify(productData),
    });
  },

  /**
   */
  async updateProduct(id, productData) {
    return apiCall(`/admin/products/${id}`, {
      method: 'PUT',
      body: JSON.stringify(productData),
    });
  },

  /**
   */
  async deleteProduct(id) {
    return apiCall(`/admin/products/${id}`, {
      method: 'DELETE',
    });
  },

  /**
   */
  async getCategories() {
    return apiCall('/admin/products/categories');
  },

  /**
   */
  async getCollections() {
    return apiCall('/admin/products/collections');
  },
};

// ============================================
// Utility Functions
// ============================================

/**
 */
export async function getAllDashboards() {
  try {
    const [sales, executive, operations, customer, financial] = await Promise.all([
      salesApi.getDashboard(),
      executiveApi.getDashboard(),
      operationsApi.getDashboard(),
      customerApi.getDashboard(),
      financialApi.getDashboard(),
    ]);

    return {
      sales,
      executive,
      operations,
      customer,
      financial,
    };
  } catch (error) {
    console.error('Failed to fetch all dashboards:', error);
    throw error;
  }
}

/**
 */
export async function checkApiHealth() {
  try {
    const response = await fetch(`${API_BASE_URL.replace('/api', '')}/health`);
    return response.ok;
  } catch (error) {
    console.error('API health check failed:', error);
    return false;
  }
}
// ===========================
// Review/Comment Management APIs (final – simple & unified)
// ===========================

export async function getPendingReviews() {
  return getAllReviews('pending');
}

export async function getAllReviews(status = 'all') {
  const query = status !== 'all' ? `?status=${status}` : '';
  return apiCall(`/reviews/admin${query}`, { method: 'GET' });
}

export async function updateReviewStatus(reviewId, status) {
  return apiCall(`/reviews/admin/${reviewId}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

export async function deleteReview(reviewId) {
  return apiCall(`/reviews/admin/${reviewId}`, { method: 'DELETE' });
}
// ===========================
// Members (Users) APIs (Admin)
// ===========================

export const membersApi = {
  /**
   * List platform users
   * @param {object} params - { search, role, limit, offset }
   */
  async getMembers(params = {}) {
    const queryString = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
    ).toString();
    return apiCallFull(`/admin/members?${queryString}`);
  },
};

// ===========================
// Roles & Permissions APIs (Admin RBAC)
// ===========================

export const rolesApi = {
  /**
   * List all roles (with member counts)
   * @param {object} params - { search, is_active, sort }
   */
  async getRoles(params = {}) {
    const queryString = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
    ).toString();
    return apiCallFull(`/admin/roles?${queryString}`);
  },

  /**
   * Get a single role with its member list
   * @param {string} id
   */
  async getRole(id) {
    return apiCall(`/admin/roles/${id}`);
  },

  /**
   * Create a new role
   * @param {object} data - { name, slug?, description?, color?, icon?, permissions[], priority?, isDefault? }
   */
  async createRole(data) {
    return apiCall('/admin/roles', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  /**
   * Update a role
   * @param {string} id
   * @param {object} data
   */
  async updateRole(id, data) {
    return apiCall(`/admin/roles/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  /**
   * Delete a role (non-system only)
   * @param {string} id
   */
  async deleteRole(id) {
    return apiCall(`/admin/roles/${id}`, { method: 'DELETE' });
  },

  /**
   * Assign a role to a user
   * @param {string} roleId
   * @param {string} userId
   */
  async assignMember(roleId, userId) {
    return apiCall(`/admin/roles/${roleId}/members`, {
      method: 'POST',
      body: JSON.stringify({ userId }),
    });
  },

  /**
   * Remove a role from a user
   * @param {string} roleId
   * @param {string} userId
   */
  async removeMember(roleId, userId) {
    return apiCall(`/admin/roles/${roleId}/members/${userId}`, {
      method: 'DELETE',
    });
  },
};

// ===========================
// Local Print Agent APIs (Admin)
// ===========================

export const printApi = {
  /**
   * List printer agents with health status
   */
  async getAgents() {
    return apiCall('/admin/print/agents');
  },

  /**
   * Get print queue stats (pending count, printed last 24h)
   */
  async getStats() {
    return apiCall('/admin/print/stats');
  },

  /**
   * Create a printer agent — returns its one-time token
   * @param {string} name
   */
  async createAgent(name) {
    return apiCall('/admin/print/agents', {
      method: 'POST',
      body: JSON.stringify({ name }),
    });
  },

  /**
   * Rotate an agent token (old one stops working)
   * @param {string} id
   */
  async regenerateToken(id) {
    return apiCall(`/admin/print/agents/${id}/regenerate`, { method: 'POST' });
  },

  /**
   * Ask an online agent to print a test page.
   * @param {string} id
   */
  async requestTest(id) {
    return apiCall(`/admin/print/agents/${id}/test`, { method: 'POST' });
  },

  /**
   * Revoke an agent — token stops working immediately, record is kept.
   * @param {string} id
   */
  async revokeAgent(id) {
    return apiCall(`/admin/print/agents/${id}/revoke`, { method: 'POST' });
  },

  /**
   * Permanently delete an agent record.
   * @param {string} id
   */
  async deleteAgent(id) {
    return apiCall(`/admin/print/agents/${id}`, { method: 'DELETE' });
  },
};

// ===========================
// LLDAP / Authelia Panel Access APIs (Admin)
// ===========================

export const lldapApi = {
  /**
   * LLDAP reachability + user/group status
   */
  async getStatus() {
    return apiCall(`/admin/lldap/status`);
  },

  /**
   * Provision (create/update) an LLDAP user for a platform user + set password.
   * @param {object} data - { userId, password? }
   */
  async provision(data) {
    return apiCall('/admin/lldap/provision', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  /**
   * Delete an LLDAP user
   * @param {string} id - LLDAP user id (email)
   */
  async deleteUser(id) {
    return apiCall(`/admin/lldap/users/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },

  /**
   * Re-sync all panel-role members into LLDAP (update + group membership)
   */
  async syncRoles() {
    return apiCall('/admin/lldap/sync-roles', { method: 'POST' });
  },
};

// ===========================
// Ticket Management APIs (Admin)
// ===========================

export const ticketApi = {
  /**
   * Get all tickets (admin view) — returns { data, total, limit, offset }
   */
  async getTickets(params = {}) {
    const queryString = new URLSearchParams(params).toString();
    return apiCallFull(`/admin/tickets?${queryString}`);
  },

  /**
   * Get a single ticket by ID
   */
  async getTicket(id) {
    return apiCall(`/admin/tickets/${id}`);
  },

  /**
   * Update ticket (status, assignedTo, etc.)
   */
  async updateTicket(id, data) {
    return apiCall(`/admin/tickets/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  /**
   * Add a comment to a ticket
   */
  async addComment(id, content, isInternal = true) {
    return apiCall(`/admin/tickets/${id}/comments`, {
      method: 'POST',
      body: JSON.stringify({ content, isInternal }),
    });
  },

  /**
   * Get comments for a ticket
   */
  async getComments(id) {
    return apiCall(`/admin/tickets/${id}/comments`);
  },
};

const AdminApi = {
  salesApi,
  executiveApi,
  operationsApi,
  customerApi,
  financialApi,
  productApi,
  membersApi,
  rolesApi,
  printApi,
  lldapApi,
  ticketApi,
  get: (endpoint) => apiCallFull(endpoint, { method: 'GET' }),
  post: (endpoint, body) => apiCallFull(endpoint, { method: 'POST', body: JSON.stringify(body) }),
};

export default AdminApi;