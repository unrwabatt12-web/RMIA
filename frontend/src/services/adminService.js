import { apiService } from './apiService';

export const adminService = {
  /**
   * Create a new user (Admin only).
   * Unlike public registration, the user is immediately active — no approval needed.
   * @param {Object} userData - {name, email, password, role, department, phone}
   * @returns {Promise<{success: boolean, message: string, user_id: number}>}
   */
  createUser: async (userData) => {
    try {
      const response = await apiService.post('/admin/users', userData);
      return response;
    } catch (error) {
      console.error('Create user error:', error);
      throw error;
    }
  },

  /**
   * Get all users (Admin only)
   * @returns {Promise<{success: boolean, users: Array, total: number}>}
   */
  getUsers: async () => {
    try {
      const response = await apiService.get('/admin/users');
      return response;
    } catch (error) {
      console.error('Get users error:', error);
      throw error;
    }
  },

  /**
   * Update user (Admin only)
   * @param {number} userId
   * @param {Object} userData - {name, email, role, department, status}
   * @returns {Promise<{success: boolean, message: string}>}
   */
  updateUser: async (userId, userData) => {
    try {
      const response = await apiService.put(`/admin/users/${userId}`, userData);
      return response;
    } catch (error) {
      console.error('Update user error:', error);
      throw error;
    }
  },

  /**
   * Delete user (Admin only)
   * @param {number} userId
   * @returns {Promise<{success: boolean, message: string}>}
   */
  deleteUser: async (userId) => {
    try {
      const response = await apiService.delete(`/admin/users/${userId}`);
      return response;
    } catch (error) {
      console.error('Delete user error:', error);
      throw error;
    }
  },

  /**
   * Toggle user active/inactive status (Admin only)
   * @param {number} userId
   * @returns {Promise<{success: boolean, message: string}>}
   */
  toggleUserStatus: async (userId) => {
    try {
      const response = await apiService.post(`/admin/users/${userId}/toggle-status`, {});
      return response;
    } catch (error) {
      console.error('Toggle user status error:', error);
      throw error;
    }
  },

  /**
   * Get all analyses (Admin only)
   * @param {number} limit
   * @returns {Promise<{success: boolean, analyses: Array, total: number}>}
   */
  getAllAnalyses: async (limit = 100) => {
    try {
      const response = await apiService.get('/admin/analyses', { limit });
      return response;
    } catch (error) {
      console.error('Get all analyses error:', error);
      throw error;
    }
  },

  /**
   * Get system statistics (Admin only)
   * @returns {Promise<{success: boolean, statistics: Object}>}
   */
  getSystemStats: async () => {
    try {
      const response = await apiService.get('/admin/system-stats');
      return response;
    } catch (error) {
      console.error('Get system stats error:', error);
      throw error;
    }
  },

  /**
   * Get live device performance metrics from the server (Admin only)
   * Returns real CPU %, memory %, disk %, network Mbps measured by psutil
   * @returns {Promise<{success: boolean, metrics: Object}>}
   */
  getPerformanceMetrics: async () => {
    try {
      const response = await apiService.get('/admin/performance');
      return response;
    } catch (error) {
      console.error('Get performance metrics error:', error);
      throw error;
    }
  },
};