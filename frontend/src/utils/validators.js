import { VALIDATION_RULES, FILE_UPLOAD } from './constants';

/**
 * Validate email format
 * @param {string} email
 * @returns {{valid: boolean, message: string}}
 */
export const validateEmail = (email) => {
  if (!email || !email.trim()) {
    return { valid: false, message: 'Email is required' };
  }

  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailPattern.test(email)) {
    return { valid: false, message: 'Invalid email format' };
  }

  return { valid: true, message: '' };
};

/**
 * Validate password strength
 * @param {string} password
 * @returns {{valid: boolean, message: string}}
 */
export const validatePassword = (password) => {
  if (!password) {
    return { valid: false, message: 'Password is required' };
  }

  if (password.length < 8) {
    return { valid: false, message: 'Password must be at least 8 characters' };
  }

  if (!/[A-Z]/.test(password)) {
    return { valid: false, message: 'Password must contain at least one uppercase letter' };
  }

  if (!/[a-z]/.test(password)) {
    return { valid: false, message: 'Password must contain at least one lowercase letter' };
  }

  if (!/[0-9]/.test(password)) {
    return { valid: false, message: 'Password must contain at least one number' };
  }

  return { valid: true, message: '' };
};

/**
 * Validate patient name
 * @param {string} name
 * @returns {{valid: boolean, message: string}}
 */
export const validatePatientName = (name) => {
  if (!name || !name.trim()) {
    return { valid: false, message: 'Patient name is required' };
  }

  if (name.trim().length < VALIDATION_RULES.NAME.MIN_LENGTH) {
    return {
      valid: false,
      message: `Name must be at least ${VALIDATION_RULES.NAME.MIN_LENGTH} characters`,
    };
  }

  if (name.length > VALIDATION_RULES.NAME.MAX_LENGTH) {
    return {
      valid: false,
      message: `Name must not exceed ${VALIDATION_RULES.NAME.MAX_LENGTH} characters`,
    };
  }

  if (!VALIDATION_RULES.NAME.PATTERN.test(name)) {
    return {
      valid: false,
      message: 'Name contains invalid characters',
    };
  }

  return { valid: true, message: '' };
};

/**
 * Validate patient ID
 * @param {string} id
 * @returns {{valid: boolean, message: string}}
 */
export const validatePatientId = (id) => {
  if (!id || !id.trim()) {
    return { valid: false, message: 'Patient ID is required' };
  }

  if (id.trim().length < VALIDATION_RULES.ID.MIN_LENGTH) {
    return {
      valid: false,
      message: `ID must be at least ${VALIDATION_RULES.ID.MIN_LENGTH} character`,
    };
  }

  if (id.length > VALIDATION_RULES.ID.MAX_LENGTH) {
    return {
      valid: false,
      message: `ID must not exceed ${VALIDATION_RULES.ID.MAX_LENGTH} characters`,
    };
  }

  return { valid: true, message: '' };
};

/**
 * Validate patient age
 * @param {string|number} age
 * @returns {{valid: boolean, message: string}}
 */
export const validateAge = (age) => {
  if (!age) {
    return { valid: true, message: '' }; // Age is optional
  }

  const numAge = Number(age);
  if (isNaN(numAge)) {
    return { valid: false, message: 'Age must be a number' };
  }

  if (numAge < VALIDATION_RULES.AGE.MIN || numAge > VALIDATION_RULES.AGE.MAX) {
    return {
      valid: false,
      message: `Age must be between ${VALIDATION_RULES.AGE.MIN} and ${VALIDATION_RULES.AGE.MAX}`,
    };
  }

  return { valid: true, message: '' };
};

/**
 * Validate uploaded file
 * @param {File} file
 * @returns {{valid: boolean, message: string}}
 */
export const validateFile = (file) => {
  if (!file) {
    return { valid: false, message: 'No file selected' };
  }

  if (file.size > FILE_UPLOAD.MAX_SIZE) {
    return {
      valid: false,
      message: `File size must be less than ${FILE_UPLOAD.MAX_SIZE / 1024 / 1024}MB`,
    };
  }

  if (!FILE_UPLOAD.ACCEPTED_TYPES.includes(file.type)) {
    return {
      valid: false,
      message: 'Invalid file type. Please upload JPG, PNG, GIF, or BMP image',
    };
  }

  return { valid: true, message: '' };
};

/**
 * Validate all patient information
 * @param {Object} patientInfo
 * @returns {{valid: boolean, errors: Object}}
 */
export const validatePatientInfo = (patientInfo) => {
  const errors = {};

  const nameValidation = validatePatientName(patientInfo.name);
  if (!nameValidation.valid) {
    errors.name = nameValidation.message;
  }

  const idValidation = validatePatientId(patientInfo.id);
  if (!idValidation.valid) {
    errors.id = idValidation.message;
  }

  if (patientInfo.age) {
    const ageValidation = validateAge(patientInfo.age);
    if (!ageValidation.valid) {
      errors.age = ageValidation.message;
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
};
