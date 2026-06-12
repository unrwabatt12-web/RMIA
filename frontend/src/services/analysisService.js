import { apiService } from './apiService';

export const analysisService = {
  /**
   * Analyze uploaded medical image
   * @param {FormData} formData - Contains image and patient info
   * @param {Function} onProgress - Progress callback
   * @returns {Promise<{success: boolean, analysis: Object}>}
   */
  analyzeImage: async (formData, onProgress) => {
    try {
      const response = await apiService.upload('/analysis/analyze', formData, onProgress);
      return response;
    } catch (error) {
      throw error;
    }
  },

  /**
   * Get analysis by ID
   * @param {string} analysisId
   * @returns {Promise<{success: boolean, analysis: Object}>}
   */
  getAnalysis: async (analysisId) => {
    try {
      const response = await apiService.get(`/analysis/${analysisId}`);
      return response;
    } catch (error) {
      throw error;
    }
  },

  /**
   * Get analysis history with pagination
   * @param {number} limit
   * @param {number} offset
   * @returns {Promise<{success: boolean, analyses: Array, total: number}>}
   */
  getAnalyses: async (limit = 50, offset = 0) => {
    try {
      // Use params object - apiService.get will build query string properly
      const response = await apiService.get('/analysis/history', { limit, offset });
      return response;
    } catch (error) {
      throw error;
    }
  },

  /**
   * Delete an analysis
   * @param {string} analysisId
   * @returns {Promise<{success: boolean, message: string}>}
   */
  deleteAnalysis: async (analysisId) => {
    try {
      const response = await apiService.delete(`/analysis/${analysisId}`);
      return response;
    } catch (error) {
      throw error;
    }
  },

  /**
   * Download analysis report
   * @param {string} analysisId
   * @returns {Promise<Blob>}
   */
  downloadReport: async (analysisId) => {
    try {
      const response = await apiService.get(`/analysis/${analysisId}/report`, {
        responseType: 'blob',
      });
      return response;
    } catch (error) {
      throw error;
    }
  },

  /**
   * Get analysis statistics
   * @param {string} period - 'day', 'week', 'month', 'year'
   * @returns {Promise<{success: boolean, statistics: Object}>}
   */
  getStatistics: async (period = 'month') => {
    try {
      const response = await apiService.get('/analysis/statistics', { period });
      return response;
    } catch (error) {
      throw error;
    }
  },
};