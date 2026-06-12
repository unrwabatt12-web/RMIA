import { apiService } from './apiService';

export const authService = {
  /**
   * Login user
   * @param {string} email
   * @param {string} password
   * @returns {Promise<{success: boolean, token: string, user: Object}>}
   */
  login: async (email, password) => {
    try {
      const response = await apiService.post('/auth/login', { 
        email, 
        password 
      });
      return response;
    } catch (error) {
      console.error('Login error:', error);
      throw error;
    }
  },

  /**
   * Register new user
   * @param {Object} userData
   * @returns {Promise<{success: boolean, message: string}>}
   */
  register: async (userData) => {
    try {
      const requestData = {
        username: userData.name,
        name: userData.name,
        email: userData.email,
        password: userData.password,
        role: userData.role || 'doctor',
        department: userData.department || null,
      };

      console.log('Registration request:', { ...requestData, password: '***' });

      const response = await apiService.post('/auth/register', requestData);
      return response;
    } catch (error) {
      console.error('Registration error:', error);
      throw error;
    }
  },

  /**
   * Request password reset - generates a 6-digit token
   * @param {string} email
   * @returns {Promise<{success: boolean, message: string, token: string}>}
   */
  forgotPassword: async (email) => {
    try {
      const response = await apiService.post('/auth/forgot-password', { email });
      console.log('Forgot password response:', response);
      return response;
    } catch (error) {
      console.error('Forgot password error:', error);
      throw error;
    }
  },

  /**
   * Reset password with token
   * @param {string} email - User's email address
   * @param {string} token - 6-digit verification token  
   * @param {string} newPassword - New password to set
   * @returns {Promise<{success: boolean, message: string}>}
   */
  resetPassword: async (email, token, newPassword) => {
    try {
      console.log('🔍 resetPassword called with:', {
        email: email,
        token: token,
        newPassword: newPassword ? '***' : undefined,
        emailType: typeof email,
        tokenType: typeof token,
        passwordType: typeof newPassword
      });

      if (!email || !token || !newPassword) {
        console.error(' Validation failed:', {
          hasEmail: !!email,
          hasToken: !!token,
          hasPassword: !!newPassword
        });
        throw {
          error: 'Missing required fields: email, token, and newPassword are required'
        };
      }

      const requestData = {
        email: email,
        token: token,
        newPassword: newPassword,
      };

      console.log('✅ Sending reset password request:', { 
        email, 
        token: token.substring(0, 2) + '****',
        passwordLength: newPassword.length 
      });

      const response = await apiService.post('/auth/reset-password', requestData);
      console.log('✅ Reset password response:', response);
      return response;
    } catch (error) {
      console.error(' Reset password error:', error);
      throw error;
    }
  },

  /**
   * Validate current token
   * @returns {Promise<{success: boolean, user: Object}>}
   */
  validateToken: async () => {
    try {
      const response = await apiService.get('/auth/validate');
      return response;
    } catch (error) {
      console.error('Token validation error:', error);
      throw error;
    }
  },

  /**
   * Logout user (clear local storage)
   */
  logout: () => {
    localStorage.removeItem('authToken');
    localStorage.removeItem('userData');
  },

  /**
   * Get current auth token from localStorage
   * @returns {string|null}
   */
  getToken: () => {
    return localStorage.getItem('authToken');
  },

  /**
   * Get current user data from localStorage
   * @returns {Object|null}
   */
  getUserData: () => {
    try {
      const userData = localStorage.getItem('userData');
      return userData ? JSON.parse(userData) : null;
    } catch (error) {
      console.error('Error parsing user data:', error);
      return null;
    }
  },

  /**
   * Check if user is authenticated
   * @returns {boolean}
   */
  isAuthenticated: () => {
    return !!localStorage.getItem('authToken');
  },
};