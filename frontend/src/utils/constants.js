// Triage levels
export const TRIAGE_LEVELS = {
  CRITICAL: 'Critical',
  URGENT: 'Urgent',
  MODERATE: 'Moderate',
  LOW: 'Low',
};

// Triage level colors
export const TRIAGE_COLORS = {
  CRITICAL: 'text-red-700 bg-red-100 border-red-300',
  URGENT: 'text-yellow-700 bg-yellow-100 border-yellow-300',
  MODERATE: 'text-blue-700 bg-blue-100 border-blue-300',
  LOW: 'text-green-700 bg-green-100 border-green-300',
};

// File upload constraints
export const FILE_UPLOAD = {
  MAX_SIZE: 10 * 1024 * 1024, // 10MB
  ACCEPTED_TYPES: ['image/jpeg', 'image/png', 'image/jpg', 'image/gif', 'image/bmp'],
  ACCEPTED_EXTENSIONS: ['.jpg', '.jpeg', '.png', '.gif', '.bmp'],
};

// Patient info validation
export const VALIDATION_RULES = {
  NAME: {
    MIN_LENGTH: 2,
    MAX_LENGTH: 100,
    PATTERN: /^[a-zA-Z\s'-]+$/,
  },
  ID: {
    MIN_LENGTH: 1,
    MAX_LENGTH: 50,
  },
  AGE: {
    MIN: 0,
    MAX: 150,
  },
};

// API endpoints (relative to base URL)
export const API_ENDPOINTS = {
  AUTH: {
    LOGIN: '/auth/login',
    REGISTER: '/auth/register',
    FORGOT_PASSWORD: '/auth/forgot-password',
    RESET_PASSWORD: '/auth/reset-password',
    COMPLETE_PROFILE: '/auth/complete-profile',
    VALIDATE: '/auth/validate',
  },
  ANALYSIS: {
    ANALYZE: '/analysis/analyze',
    HISTORY: '/analysis/history',
    BY_ID: (id) => `/analysis/${id}`,
    DELETE: (id) => `/analysis/${id}`,
    REPORT: (id) => `/analysis/${id}/report`,
    STATISTICS: '/analysis/statistics',
  },
};

// Local storage keys
export const STORAGE_KEYS = {
  AUTH_TOKEN: 'authToken',
  USER_DATA: 'userData',
  THEME: 'theme',
};

// Routes
export const ROUTES = {
  HOME: '/',
  LOGIN: '/login',
  REGISTER: '/register',
  FORGOT_PASSWORD: '/forgot-password',
  COMPLETE_PROFILE: '/complete-profile',
  DASHBOARD: '/dashboard',
  ADMIN_DASHBOARD: '/admin/dashboard',
  RECEPTIONIST_DASHBOARD: '/receptionist/dashboard',
  RADIOLOGIST: '/radiologist',
};
