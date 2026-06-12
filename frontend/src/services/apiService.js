import axios from 'axios';

// ─────────────────────────────────────────────────────────────────────────────
// API Base URL

const API_BASE_URL = '/api';

// Create axios instance with default config
const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 30000, // 30 seconds
});

// Request interceptor to add auth token
// FIX: check both 'authToken' and 'token' key names for compatibility
apiClient.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('authToken') || localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor to handle errors globally
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response) {
      switch (error.response.status) {
        case 401:
          // Skip the redirect for the login endpoint itself —
          // a 401 there just means wrong credentials, which the
          // caller (LoginModal) handles with its own error UI.
          // Only redirect for authenticated endpoints where a 401
          // means the session has expired.
          if (!error.config?.url?.includes('/auth/login')) {
            localStorage.removeItem('authToken');
            localStorage.removeItem('token');
            localStorage.removeItem('userData');
            window.location.href = '/?openLogin=true';
          }
          break;
        case 403:
          console.warn('Access forbidden:', error.config?.url);
          break;
        case 404:
          console.warn('Resource not found:', error.config?.url);
          break;
        case 500:
          console.error('Server error:', error.config?.url, error.response?.data);
          break;
        default:
          console.error('API error', error.response.status, error.config?.url, error.response?.data);
      }
    } else if (error.request) {
      // Network error — Flask server not reachable or CORS blocked
      // Only log once per URL to avoid console spam
      const url = error.config?.url || 'unknown';
      if (!apiClient._loggedNetworkErrors) apiClient._loggedNetworkErrors = new Set();
      if (!apiClient._loggedNetworkErrors.has(url)) {
        console.warn(
          `[API] No response from server for: ${url}\n` +
          `  → Check Flask is running on port 5000\n` +
          `  → Check CORS is enabled (flask-cors)\n` +
          `  → Check Vite proxy config in vite.config.js`
        );
        apiClient._loggedNetworkErrors.add(url);
      }
    } else {
      console.error('Request setup error:', error.message);
    }
    return Promise.reject(error);
  }
);

/**
 * Resolve the second argument of apiService.get / .delete.
 *
 * Callers use two different conventions:
 *   1. Query-params object  → apiService.get('/history', { limit: 50, offset: 0 })
 *   2. Axios config object  → apiService.get('/report',  { responseType: 'blob' })
 *
 * We distinguish them by checking for known axios config keys.
 * If any are present we treat the whole object as an axios config;
 * otherwise we nest it under { params: ... }.
 */
const AXIOS_CONFIG_KEYS = new Set([
  'params', 'headers', 'timeout', 'responseType', 'signal',
  'cancelToken', 'auth', 'proxy', 'decompress', 'maxContentLength',
  'maxBodyLength', 'onDownloadProgress', 'onUploadProgress',
]);

function resolveGetConfig(paramsOrConfig = {}) {
  const isAxiosConfig = Object.keys(paramsOrConfig).some((k) =>
    AXIOS_CONFIG_KEYS.has(k)
  );
  return isAxiosConfig ? paramsOrConfig : { params: paramsOrConfig };
}

// API service object
export const apiService = {
  // GET request
  // Second arg can be a plain query-params object OR a full axios config object.
  get: async (url, paramsOrConfig = {}) => {
    try {
      const config = resolveGetConfig(paramsOrConfig);
      const response = await apiClient.get(url, config);
      return response.data;
    } catch (error) {
      // FIX: preserve both .error and .message from server response
      throw error.response?.data || error;
    }
  },

  // POST request
  post: async (url, data, config = {}) => {
    try {
      const response = await apiClient.post(url, data, config);
      return response.data;
    } catch (error) {
      throw error.response?.data || error;
    }
  },

  // PUT request
  put: async (url, data, config = {}) => {
    try {
      const response = await apiClient.put(url, data, config);
      return response.data;
    } catch (error) {
      throw error.response?.data || error;
    }
  },

  // DELETE request
  // Second arg follows the same convention as GET.
  delete: async (url, paramsOrConfig = {}) => {
    try {
      const config = resolveGetConfig(paramsOrConfig);
      const response = await apiClient.delete(url, config);
      return response.data;
    } catch (error) {
      throw error.response?.data || error;
    }
  },

  // Upload file with progress
  upload: async (url, formData, onUploadProgress) => {
    try {
      const response = await apiClient.post(url, formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
        onUploadProgress: (progressEvent) => {
          if (onUploadProgress && progressEvent.total) {
            const percentCompleted = Math.round(
              (progressEvent.loaded * 100) / progressEvent.total
            );
            onUploadProgress(percentCompleted);
          }
        },
      });
      return response.data;
    } catch (error) {
      throw error.response?.data || error;
    }
  },
};

export default apiClient;