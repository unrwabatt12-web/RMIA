import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { authService } from '../services/authService';
import { useLanguage } from '../context/LanguageContext';
import LanguageSwitcher from '../components/LanguageSwitcher';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faUser, faEnvelope, faLock, faUserMd, faUserPlus, faSignInAlt,
  faArrowLeft, faEye, faEyeSlash, faCheckCircle, faExclamationCircle,
  faShieldAlt, faCircle, faCheck, faTimes, faInfoCircle,
  faBriefcaseMedical, faPhone, faStethoscope, faFileContract,
  faLungs, faMicroscope, faChartLine, faHospitalUser, faClock,
  faChevronDown, faSpinner, faBell, faEnvelopeOpenText, faSync,
  faTimesCircle,
} from '@fortawesome/free-solid-svg-icons';
import { useToast } from '../hooks/useToast';

/** Real flag image via jsdelivr — reliable globally, no npm install needed. */
const FlagImg = ({ iso2, size = 22 }) => {
  const [failed, setFailed] = React.useState(false);
  if (!iso2) return null;
  if (failed) return <span style={{ fontFamily: 'monospace', fontSize: size * 0.65, color: '#94a3b8' }}>{iso2.toUpperCase()}</span>;
  return (
    <img
      src={`https://cdn.jsdelivr.net/gh/lipis/flag-icons@7.2.3/flags/4x3/${iso2}.svg`}
      width={size}
      height={Math.round(size * 0.67)}
      alt={iso2.toUpperCase()}
      onError={() => setFailed(true)}
      style={{ borderRadius: 2, objectFit: 'cover', flexShrink: 0, display: 'inline-block', verticalAlign: 'middle' }}
    />
  );
};


const styles = `
  @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@300;400;500;600;700;800&display=swap');

  * {
    margin: 0;
    padding: 0;
    box-sizing: border-box;
  }

  body {
    font-family: 'Plus Jakarta Sans', sans-serif;
    min-height: 100vh;
    background: #f0f4f8;
    position: relative;
    overflow-x: hidden;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  /* Hide Edge/Chrome native password reveal button */
  .form-input[type="password"]::-ms-reveal,
  .form-input[type="password"]::-ms-clear,
  .form-input[type="password"]::-webkit-contacts-auto-fill-button,
  .form-input[type="password"]::-webkit-credentials-auto-fill-button,
  .form-input[type="password"]::-webkit-clear-button,
  .form-input[type="password"]::-webkit-password-toggle-button {
    display: none !important;
    visibility: hidden !important;
    pointer-events: none !important;
  }

  /* Main container - Centered */
  .register-container {
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 40px 20px;
    position: relative;
    z-index: 1;
    width: 100%;
    min-height: 100vh;
  }

  /* Grid layout with balanced panel widths */
  .register-grid {
    display: grid;
    grid-template-columns: 1fr 1.2fr;
    max-width: 1100px;
    width: 100%;
    background: rgba(255, 255, 255, 0.98);
    border-radius: 26px;
    overflow: hidden;
    box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.15);
  }

  /* Left Panel - Brand Section */
  .brand-panel {
    background: linear-gradient(135deg, rgba(15, 76, 117, 0.95) 0%, rgba(10, 58, 90, 0.96) 50%, rgba(11, 43, 68, 0.97) 100%);
    padding: 40px 32px;
    display: flex;
    flex-direction: column;
    position: relative;
    overflow: hidden;
  }

  .brand-panel::before {
    content: '';
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    background: url('https://images.unsplash.com/photo-1516549655169-df83a0774514?w=1920&q=80') center/cover no-repeat;
    opacity: 0.12;
    pointer-events: none;
    z-index: 0;
  }

  .brand-panel::after {
    content: '';
    position: absolute;
    top: -30%;
    right: -20%;
    width: 240px;
    height: 240px;
    background: radial-gradient(circle, rgba(72, 202, 228, 0.12) 0%, transparent 70%);
    border-radius: 50%;
    pointer-events: none;
    z-index: 1;
  }

  .brand-logo {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-bottom: 32px;
    position: relative;
    z-index: 2;
  }

  .brand-icon {
    width: 42px;
    height: 42px;
    background: rgba(255, 255, 255, 0.15);
    border-radius: 12px;
    display: flex;
    align-items: center;
    justify-content: center;
    backdrop-filter: blur(5px);
  }

  .brand-icon svg {
    font-size: 19px;
    color: #48cae4;
  }

  .brand-logo h2 {
    font-size: 17px;
    font-weight: 700;
    color: white;
  }

  .brand-logo p {
    font-size: 10px;
    color: rgba(255, 255, 255, 0.8);
    margin-top: 2px;
  }

  .brand-title {
    margin-bottom: 32px;
    position: relative;
    z-index: 2;
  }

  .brand-title h1 {
    font-size: 28px;
    font-weight: 800;
    color: white;
    line-height: 1.3;
    margin-bottom: 12px;
  }

  .brand-title p {
    font-size: 12px;
    color: rgba(255, 255, 255, 0.9);
    line-height: 1.5;
  }

  .feature-list {
    display: flex;
    flex-direction: column;
    gap: 20px;
    margin-top: 24px;
    position: relative;
    z-index: 2;
  }

  .feature-item {
    display: flex;
    align-items: center;
    gap: 14px;
  }

  .feature-icon {
    width: 38px;
    height: 38px;
    background: rgba(255, 255, 255, 0.12);
    border-radius: 10px;
    display: flex;
    align-items: center;
    justify-content: center;
    backdrop-filter: blur(4px);
  }

  .feature-icon svg {
    font-size: 17px;
    color: #48cae4;
  }

  .feature-text h4 {
    font-size: 13px;
    font-weight: 600;
    color: white;
    margin-bottom: 3px;
  }

  .feature-text p {
    font-size: 10.5px;
    color: rgba(255, 255, 255, 0.8);
  }

  /* Right Panel - Form Section */
  .form-panel {
    padding: 40px 36px;
    background: white;
    overflow-y: auto;
    max-height: 85vh;
  }

  .form-header {
    text-align: center;
    margin-bottom: 28px;
  }

  .form-header h3 {
    font-size: 24px;
    font-weight: 700;
    color: #1e293b;
    margin-bottom: 8px;
  }

  .form-header p {
    font-size: 13px;
    color: #64748b;
  }

  /* Section divider */
  .section-divider {
    font-size: 11px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 1px;
    color: #94a3b8;
    display: flex;
    align-items: center;
    gap: 8px;
    margin: 20px 0 16px;
    padding-bottom: 8px;
    border-bottom: 1px solid #e2e8f0;
  }
  .section-divider:first-of-type { margin-top: 0; }
  .section-divider svg { color: #0f4c75; font-size: 11px; }

  /* Two column grid */
  .two-col {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 18px;
  }

  /* Full width column */
  .full-width-col {
    grid-column: 1 / -1;
  }

  .full-width { grid-column: 1 / -1; }

  /* Form groups */
  .form-group {
    margin-bottom: 18px;
  }

  .form-label {
    display: block;
    font-size: 12px;
    font-weight: 600;
    color: #334155;
    margin-bottom: 6px;
  }

  .form-label svg {
    margin-right: 5px;
    font-size: 11px;
    color: #0f4c75;
  }

  .input-group {
    position: relative;
  }

  .input-group svg:first-child {
    position: absolute;
    left: 12px;
    top: 50%;
    transform: translateY(-50%);
    color: #94a3b8;
    font-size: 13px;
    z-index: 1;
  }

  .form-input {
    width: 100%;
    padding: 11px 42px 11px 40px;
    border: 1.8px solid #e2e8f0;
    border-radius: 11px;
    font-size: 13px;
    font-family: 'Plus Jakarta Sans', sans-serif;
    transition: all 0.2s ease;
    background: #f8fafc;
  }

  .form-input:focus {
    outline: none;
    border-color: #0f4c75;
    background: white;
    box-shadow: 0 0 0 3px rgba(15, 76, 117, 0.1);
  }

  .form-input.error {
    border-color: #ef4444;
    background: #fef2f2;
  }

  select.form-input {
    appearance: none;
    cursor: pointer;
  }

  .select-arrow {
    position: absolute;
    right: 12px;
    top: 50%;
    transform: translateY(-50%);
    color: #94a3b8;
    font-size: 12px;
    pointer-events: none;
  }

  .password-toggle {
    position: absolute;
    right: 12px;
    top: 50%;
    transform: translateY(-50%);
    background: none;
    border: none;
    cursor: pointer;
    color: #94a3b8;
    font-size: 14px;
    transition: color 0.2s;
    z-index: 2;
    padding: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 24px;
    height: 24px;
  }

  .password-toggle:hover {
    color: #0f4c75;
  }

  .error-message {
    font-size: 10px;
    color: #ef4444;
    display: flex;
    align-items: center;
    gap: 4px;
    margin-top: 5px;
  }

  .hint-text {
    font-size: 10px;
    color: #94a3b8;
    margin-top: 4px;
  }

  .success-text {
    font-size: 10px;
    color: #10b981;
    display: flex;
    align-items: center;
    gap: 4px;
    margin-top: 4px;
  }

  /* Password strength grid */
  .pw-strength {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 5px 12px;
    margin-top: 8px;
  }

  .pw-req {
    font-size: 10px;
    display: flex;
    align-items: center;
    gap: 5px;
    color: #cbd5e1;
  }

  .pw-req.met { color: #10b981; }
  .pw-req svg { font-size: 9px; }

  /* Phone wrapper with country selector */
  .phone-wrapper {
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .country-selector {
    position: relative;
    flex-shrink: 0;
  }

  .country-btn {
    display: flex;
    align-items: center;
    gap: 8px;
    height: 44px;
    padding: 0 14px;
    background: #f1f5f9;
    border: 1.8px solid #e2e8f0;
    border-radius: 11px;
    font-size: 13px;
    font-weight: 600;
    color: #475569;
    cursor: pointer;
    transition: all 0.2s;
  }

  .country-btn:hover {
    background: #e2e8f0;
    border-color: #cbd5e1;
  }

  .country-flag {
    
  }

  .country-code {
    font-family: monospace;
    font-size: 13px;
  }

  .country-dropdown {
    position: absolute;
    top: 100%;
    left: 0;
    margin-top: 4px;
    background: white;
    border: 1px solid #e2e8f0;
    border-radius: 12px;
    box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.1);
    z-index: 100;
    max-height: 300px;
    overflow-y: auto;
    min-width: 220px;
  }

  .country-option {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 10px 14px;
    cursor: pointer;
    transition: background 0.2s;
    border-bottom: 1px solid #f1f5f9;
  }

  .country-option:hover {
    background: #f8fafc;
  }

  .country-option.selected {
    background: #e0f2fe;
  }

  .country-option .flag {
    font-size: 20px;
  }

  .country-option .name {
    flex: 1;
    font-size: 13px;
    color: #1e293b;
  }

  .country-option .code {
    font-family: monospace;
    font-size: 12px;
    color: #64748b;
  }

  .phone-input {
    flex: 1;
    padding: 11px 14px;
    border: 1.8px solid #e2e8f0;
    border-radius: 11px;
    font-size: 13px;
    font-family: 'Plus Jakarta Sans', sans-serif;
    transition: all 0.2s ease;
    background: #f8fafc;
  }

  .phone-input:focus {
    outline: none;
    border-color: #0f4c75;
    background: white;
    box-shadow: 0 0 0 3px rgba(15, 76, 117, 0.1);
  }

  .phone-input.error { border-color: #ef4444; background: #fef2f2; }

  /* Terms checkbox */
  .terms-box {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    background: #f8fafc;
    border: 1.8px solid #e2e8f0;
    border-radius: 11px;
    padding: 12px 14px;
    transition: all 0.2s;
    cursor: pointer;
    margin: 8px 0 4px;
  }

  .terms-box.checked { border-color: #0f4c75; background: rgba(15, 76, 117, 0.04); }
  .terms-box.error { border-color: #ef4444; background: #fef2f2; }

  .terms-box input[type="checkbox"] {
    width: 16px;
    height: 16px;
    margin-top: 1px;
    accent-color: #0f4c75;
    cursor: pointer;
    flex-shrink: 0;
  }

  .terms-box span {
    font-size: 12px;
    color: #475569;
    line-height: 1.5;
  }

  .terms-link {
    background: none;
    border: none;
    padding: 0;
    font-family: inherit;
    font-size: 12px;
    color: #0f4c75;
    font-weight: 600;
    cursor: pointer;
    text-decoration: underline;
    text-underline-offset: 2px;
  }

  .terms-link:hover { color: #0a3a5a; }

  /* Submit button */
  .submit-btn {
    width: 100%;
    padding: 12px;
    background: linear-gradient(135deg, #0f4c75 0%, #0a3a5a 100%);
    color: white;
    border: none;
    border-radius: 11px;
    font-size: 14px;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.2s ease;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    font-family: 'Plus Jakarta Sans', sans-serif;
    margin-top: 12px;
  }

  .submit-btn:hover:not(:disabled) {
    transform: translateY(-1px);
    box-shadow: 0 5px 14px rgba(15, 76, 117, 0.3);
  }

  .submit-btn:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }

  .spinner {
    width: 15px;
    height: 15px;
    border: 2px solid rgba(255, 255, 255, 0.3);
    border-top-color: white;
    border-radius: 50%;
    animation: spin 0.6s linear infinite;
  }

  @keyframes spin {
    to { transform: rotate(360deg); }
  }

  /* Sign in row */
  .signin-row {
    text-align: center;
    margin-top: 18px;
    padding-top: 16px;
    border-top: 1px solid #e2e8f0;
    font-size: 12px;
    color: #64748b;
  }

  .signin-row a,
  .signin-row button {
    color: #0f4c75;
    text-decoration: none;
    font-weight: 600;
    display: inline-flex;
    align-items: center;
    gap: 5px;
    background: none;
    border: none;
    cursor: pointer;
    font-size: 12px;
    font-family: inherit;
    padding: 0;
  }

  .signin-row a:hover,
  .signin-row button:hover { text-decoration: underline; }

  /* Back button */
  .back-btn {
    position: fixed;
    top: 22px;
    left: 22px;
    display: inline-flex;
    align-items: center;
    gap: 7px;
    font-size: 12px;
    font-weight: 500;
    color: #0f4c75;
    text-decoration: none;
    padding: 7px 16px;
    border-radius: 40px;
    background: rgba(15, 76, 117, 0.1);
    backdrop-filter: blur(10px);
    border: none;
    transition: all 0.2s ease;
    z-index: 100;
  }

  .back-btn:hover {
    background: rgba(15, 76, 117, 0.15);
    transform: translateX(-3px);
  }

  /* Footer */
  .footer {
    position: fixed;
    bottom: 0;
    left: 0;
    right: 0;
    background: rgba(15, 23, 42, 0.95);
    backdrop-filter: blur(10px);
    border-top: 1px solid rgba(255, 255, 255, 0.1);
    padding: 12px 48px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    z-index: 100;
  }

  .footer-brand {
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .footer-brand svg { color: #48cae4; font-size: 16px; }
  .footer-brand span { font-size: 13px; font-weight: 600; color: #e2e8f0; }
  .footer-text { font-size: 11px; color: #94a3b8; }
  .footer-copyright { font-size: 11px; color: #64748b; }

  /* Pending approval screen */
  .pending-container {
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 40px 20px;
    width: 100%;
    min-height: 100vh;
  }

  .pending-card {
    max-width: 520px;
    width: 100%;
    background: white;
    border-radius: 28px;
    padding: 44px 40px;
    text-align: center;
    box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.2);
    animation: fadeInUp 0.5s ease-out;
  }

  @keyframes fadeInUp {
    from {
      opacity: 0;
      transform: translateY(30px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
    }
  }

  .pending-icon {
    width: 88px;
    height: 88px;
    background: linear-gradient(135deg, #0f4c75, #0a3a5a);
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    margin: 0 auto 20px;
    animation: pulse 2s infinite;
  }

  @keyframes pulse {
    0%, 100% {
      transform: scale(1);
      box-shadow: 0 0 0 0 rgba(15, 76, 117, 0.4);
    }
    50% {
      transform: scale(1.05);
      box-shadow: 0 0 0 15px rgba(15, 76, 117, 0);
    }
  }

  .pending-icon svg { font-size: 40px; color: white; }
  .pending-card h2 { font-size: 26px; font-weight: 700; color: #1e293b; margin-bottom: 12px; }
  .pending-card > p { font-size: 13.5px; color: #64748b; margin-bottom: 28px; }

  /* Status Banner */
  .status-banner {
    background: linear-gradient(135deg, #fef3c7, #fde68a);
    border-radius: 16px;
    padding: 16px 20px;
    margin-bottom: 28px;
    text-align: left;
    border-left: 4px solid #f59e0b;
  }

  .status-banner.approved {
    background: linear-gradient(135deg, #d1fae5, #a7f3d0);
    border-left-color: #10b981;
  }

  .status-banner.rejected {
    background: linear-gradient(135deg, #fee2e2, #fecaca);
    border-left-color: #ef4444;
  }

  .status-banner .status-title {
    font-size: 14px;
    font-weight: 700;
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 6px;
  }

  .status-banner.approved .status-title { color: #065f46; }
  .status-banner.rejected .status-title { color: #991b1b; }
  .status-banner:not(.approved):not(.rejected) .status-title { color: #92400e; }

  .status-banner .status-message {
    font-size: 12px;
    color: #475569;
  }

  /* Info Card */
  .info-card {
    background: #f8fafc;
    border-radius: 16px;
    padding: 20px;
    margin: 20px 0;
    text-align: left;
    border: 1px solid #e2e8f0;
  }

  .info-row {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 10px 0;
    border-bottom: 1px solid #e2e8f0;
  }
  .info-row:last-child { border-bottom: none; }
  .info-icon { width: 36px; height: 36px; background: #e2e8f0; border-radius: 10px; display: flex; align-items: center; justify-content: center; }
  .info-icon svg { color: #0f4c75; font-size: 16px; }
  .info-label { font-size: 10px; color: #94a3b8; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px; }
  .info-value { font-size: 14px; font-weight: 600; color: #1e293b; }

  /* Step List */
  .step-list {
    text-align: left;
    margin: 24px 0;
    background: #f8fafc;
    border-radius: 16px;
    padding: 16px;
  }

  .step-item {
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 14px 0;
    position: relative;
    transition: all 0.3s ease;
  }

  .step-item:not(:last-child)::after {
    content: '';
    position: absolute;
    left: 15px;
    top: 54px;
    width: 2px;
    height: calc(100% - 20px);
    background: #e2e8f0;
    transition: background 0.3s ease;
  }

  .step-item.completed:not(:last-child)::after {
    background: #10b981;
  }

  .step-item.active:not(:last-child)::after {
    background: linear-gradient(180deg, #0f4c75, #e2e8f0);
  }

  .step-circle {
    width: 32px;
    height: 32px;
    border-radius: 50%;
    background: #e2e8f0;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    transition: all 0.3s ease;
    z-index: 1;
  }

  .step-circle.completed {
    background: linear-gradient(135deg, #10b981, #059669);
  }

  .step-circle.active {
    background: linear-gradient(135deg, #0f4c75, #0a3a5a);
    animation: stepPulse 1.5s infinite;
  }

  .step-circle.rejected {
    background: linear-gradient(135deg, #ef4444, #dc2626);
  }

  @keyframes stepPulse {
    0%, 100% {
      box-shadow: 0 0 0 0 rgba(15, 76, 117, 0.4);
    }
    50% {
      box-shadow: 0 0 0 8px rgba(15, 76, 117, 0);
    }
  }

  .step-circle svg { font-size: 14px; color: white; }

  .step-content {
    flex: 1;
  }

  .step-content h4 {
    font-size: 14px;
    font-weight: 600;
    color: #1e293b;
    margin-bottom: 2px;
  }

  .step-content p {
    font-size: 11px;
    color: #94a3b8;
    margin-top: 2px;
  }

  .step-content .step-time {
    font-size: 10px;
    color: #10b981;
    margin-top: 4px;
    display: flex;
    align-items: center;
    gap: 4px;
  }

  .step-spinner {
    width: 14px;
    height: 14px;
    border: 2px solid rgba(255, 255, 255, 0.3);
    border-top-color: white;
    border-radius: 50%;
    animation: spin 0.6s linear infinite;
  }

  /* Back to Login Button */
  .back-login-btn {
    width: 100%;
    padding: 12px;
    background: linear-gradient(135deg, #0f4c75, #0a3a5a);
    color: white;
    border: none;
    border-radius: 12px;
    font-size: 14px;
    font-weight: 600;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    margin-top: 20px;
    transition: all 0.2s;
  }

  .back-login-btn:hover {
    transform: translateY(-2px);
    box-shadow: 0 6px 16px rgba(15, 76, 117, 0.3);
  }

  /* Refresh Button */
  .refresh-status-btn {
    background: #f1f5f9;
    border: 1px solid #e2e8f0;
    padding: 8px 16px;
    border-radius: 40px;
    font-size: 12px;
    font-weight: 500;
    color: #0f4c75;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    margin-bottom: 16px;
    transition: all 0.2s;
  }

  .refresh-status-btn:hover {
    background: #e2e8f0;
  }

  /* Modal Styles */
  .modal-overlay {
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    background: rgba(0, 0, 0, 0.6);
    backdrop-filter: blur(4px);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 1000;
    animation: fadeIn 0.2s ease;
  }

  @keyframes fadeIn {
    from { opacity: 0; }
    to { opacity: 1; }
  }

  .modal-content {
    background: white;
    border-radius: 20px;
    max-width: 500px;
    width: 90%;
    max-height: 80vh;
    overflow: hidden;
    animation: slideUp 0.3s ease;
    box-shadow: 0 25px 40px -12px rgba(0, 0, 0, 0.3);
  }

  @keyframes slideUp {
    from {
      opacity: 0;
      transform: translateY(30px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
    }
  }

  .modal-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 16px 20px;
    border-bottom: 1px solid #e2e8f0;
    background: #f8fafc;
  }

  .modal-header h3 {
    font-size: 16px;
    font-weight: 700;
    color: #1e293b;
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .modal-header h3 svg {
    color: #0f4c75;
    font-size: 16px;
  }

  .modal-close {
    background: none;
    border: none;
    font-size: 16px;
    cursor: pointer;
    color: #94a3b8;
    transition: color 0.2s;
    padding: 4px 8px;
  }

  .modal-close:hover {
    color: #ef4444;
  }

  .modal-body {
    padding: 20px;
    overflow-y: auto;
    max-height: 60vh;
  }

  .modal-body h4 {
    font-size: 14px;
    font-weight: 700;
    color: #1e293b;
    margin-top: 16px;
    margin-bottom: 8px;
  }

  .modal-body h4:first-child {
    margin-top: 0;
  }

  .modal-body p {
    font-size: 13px;
    color: #475569;
    line-height: 1.5;
    margin-bottom: 12px;
  }

  .modal-body ul {
    margin: 8px 0 12px 20px;
  }

  .modal-body li {
    font-size: 13px;
    color: #475569;
    margin-bottom: 6px;
  }

  .modal-footer {
    padding: 14px 20px;
    border-top: 1px solid #e2e8f0;
    display: flex;
    justify-content: flex-end;
  }

  .modal-footer button {
    background: linear-gradient(135deg, #0f4c75, #0a3a5a);
    border: none;
    padding: 8px 20px;
    border-radius: 30px;
    color: white;
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
    display: flex;
    align-items: center;
    gap: 6px;
    transition: all 0.2s;
  }

  .modal-footer button:hover {
    transform: translateY(-1px);
    box-shadow: 0 2px 8px rgba(15, 76, 117, 0.3);
  }

  /* Responsive */
  @media (max-width: 900px) {
    .register-grid {
      grid-template-columns: 1fr;
      max-width: 500px;
    }
    .brand-panel { display: none; }
    .form-panel { padding: 28px 24px; max-height: none; }
    .footer { position: relative; margin-top: 30px; }
    .two-col { grid-template-columns: 1fr; gap: 0; }
    .phone-wrapper { flex-direction: column; align-items: stretch; }
    .country-selector { width: 100%; }
    .country-btn { width: 100%; justify-content: space-between; }
    .country-dropdown { width: 100%; }
    .pending-card { margin: 16px; padding: 32px 24px; }
  }

  @media (max-width: 480px) {
    .form-panel { padding: 24px 20px; }
    .form-header h3 { font-size: 22px; }
    .back-btn { top: 14px; left: 14px; padding: 5px 12px; }
    .back-btn span { display: none; }
    .footer { flex-direction: column; gap: 8px; padding: 10px 20px; text-align: center; }
    .footer-text { order: 2; }
  }

  .capitalize {
    text-transform: capitalize;
  }
`;

// Country codes data
const COUNTRIES = [
  { code: '+250', name: 'Rwanda', flag: '🇷🇼', iso2: 'rw', dialCode: '250', pattern: '78,79,72,73', localLength: 9 },
  { code: '+256', name: 'Uganda', flag: '🇺🇬', iso2: 'ug', dialCode: '256', pattern: '7', localLength: 9 },
  { code: '+254', name: 'Kenya', flag: '🇰🇪', iso2: 'ke', dialCode: '254', pattern: '7', localLength: 9 },
  { code: '+255', name: 'Tanzania', flag: '🇹🇿', iso2: 'tz', dialCode: '255', pattern: '7', localLength: 9 },
  { code: '+257', name: 'Burundi', flag: '🇧🇮', iso2: 'bi', dialCode: '257', pattern: '7', localLength: 8 },
  { code: '+243', name: 'DR Congo', flag: '🇨🇩', iso2: 'cd', dialCode: '243', pattern: '9', localLength: 9 },
  { code: '+211', name: 'South Sudan', flag: '🇸🇸', iso2: 'ss', dialCode: '211', pattern: '7', localLength: 9 },
  { code: '+1', name: 'United States', flag: '🇺🇸', iso2: 'us', dialCode: '1', pattern: '2-9', localLength: 10 },
  { code: '+44', name: 'United Kingdom', flag: '🇬🇧', iso2: 'gb', dialCode: '44', pattern: '7', localLength: 10 },
  { code: '+91', name: 'India', flag: '🇮🇳', iso2: 'in', dialCode: '91', pattern: '6-9', localLength: 10 },
  { code: '+86', name: 'China', flag: '🇨🇳', iso2: 'cn', dialCode: '86', pattern: '1', localLength: 11 },
  { code: '+55', name: 'Brazil', flag: '🇧🇷', iso2: 'br', dialCode: '55', pattern: '1', localLength: 11 },
  { code: '+27', name: 'South Africa', flag: '🇿🇦', iso2: 'za', dialCode: '27', pattern: '6-8', localLength: 9 },
  { code: '+33', name: 'France', flag: '🇫🇷', iso2: 'fr', dialCode: '33', pattern: '6-7', localLength: 9 },
  { code: '+49', name: 'Germany', flag: '🇩🇪', iso2: 'de', dialCode: '49', pattern: '15-17', localLength: 11 },
  { code: '+61', name: 'Australia', flag: '🇦🇺', iso2: 'au', dialCode: '61', pattern: '4', localLength: 9 },
];

const FEATURES = [
  { icon: faLungs, title: 'Chest X-Ray Analysis', desc: 'AI-driven TB detection with 95%+ accuracy' },
  { icon: faMicroscope, title: 'Rapid Triage Estimation', desc: 'Automated results in under 60 seconds' },
  { icon: faChartLine, title: 'Clinical Dashboard', desc: 'Track cases and monitor patient outcomes' },
  { icon: faShieldAlt, title: 'HIPAA Compliant', desc: 'End-to-end encrypted patient data' },
];

const DEPARTMENTS = [
  { value: 'emergency', label: 'Emergency' },
  { value: 'radiology', label: 'Radiology' },
  { value: 'pulmonology', label: 'Pulmonology' },
  { value: 'infectious_disease', label: 'Infectious Disease' },
  { value: 'laboratory', label: 'Laboratory' },
  { value: 'administration', label: 'Administration' },
];

const RegisterPage = () => {
  const toast = useToast();
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    name: '', email: '', password: '', confirmPassword: '',
    role: 'doctor', department: '', phone: '', agreeTerms: false,
  });
  const [selectedCountry, setSelectedCountry] = useState(COUNTRIES[0]);
  const [showCountryDropdown, setShowCountryDropdown] = useState(false);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [showTerms, setShowTerms] = useState(false);
  const [showPrivacy, setShowPrivacy] = useState(false);
  const [registrationPending, setRegistrationPending] = useState(false);
  const [passwordStrength, setPasswordStrength] = useState({
    length: false, uppercase: false, lowercase: false, number: false,
  });
  
  // Approval status tracking
  const [approvalStatus, setApprovalStatus] = useState(null);
  const [statusMessage, setStatusMessage] = useState('');
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [submittedEmail, setSubmittedEmail] = useState('');
  const [submittedName, setSubmittedName] = useState('');
  const [submittedRole, setSubmittedRole] = useState('');

  useEffect(() => {
    const p = formData.password;
    setPasswordStrength({
      length: p.length >= 8,
      uppercase: /[A-Z]/.test(p),
      lowercase: /[a-z]/.test(p),
      number: /[0-9]/.test(p),
    });
  }, [formData.password]);

  // Auto-check approval status when registration is pending
  useEffect(() => {
    let intervalId = null;
    
    if (registrationPending && submittedEmail) {
      checkApprovalStatus();
      intervalId = setInterval(() => {
        checkApprovalStatus();
      }, 10000);
    }
    
    return () => {
      if (intervalId) clearInterval(intervalId);
    };
  }, [registrationPending, submittedEmail]);

  const checkApprovalStatus = async () => {
    if (!submittedEmail) return;
    
    setCheckingStatus(true);
    try {
      const response = await authService.login(submittedEmail, formData.password);
      
      if (response.success && response.user) {
        setApprovalStatus('approved');
        setStatusMessage('Your account has been approved! You can now log in.');
        toast.success('Account approved! Redirecting to login...');
        setRegistrationPending(false);
        setTimeout(() => {
          navigate('/?openLogin=true');
        }, 2000);
      }
    } catch (error) {
      const errorMsg = error.error || error.message || '';
      
      if (errorMsg.toLowerCase().includes('declined') || 
          errorMsg.toLowerCase().includes('rejected')) {
        setApprovalStatus('rejected');
        setStatusMessage('Your registration request has been declined. Please contact the administrator for more information.');
        toast.error('Registration declined. Please contact administrator.');
      } else {
        setApprovalStatus('pending');
        setStatusMessage('Your account is awaiting admin approval. This usually takes 24-48 hours.');
      }
    } finally {
      setCheckingStatus(false);
    }
  };

  const manualRefreshStatus = () => {
    toast.info('Checking approval status...');
    checkApprovalStatus();
  };

  const formatPhoneDisplay = (digits) => {
    const d = digits.replace(/\D/g, '');
    if (d.length === 0) return '';
    
    if (selectedCountry.code === '+250') {
      if (d.length <= 2) return d;
      if (d.length <= 5) return `${d.slice(0,2)} ${d.slice(2)}`;
      if (d.length <= 8) return `${d.slice(0,2)} ${d.slice(2,5)} ${d.slice(5)}`;
      return `${d.slice(0,2)} ${d.slice(2,5)} ${d.slice(5,8)} ${d.slice(8,9)}`;
    } else {
      const parts = [];
      for (let i = 0; i < d.length; i += 3) {
        parts.push(d.slice(i, i + 3));
      }
      return parts.join(' ');
    }
  };

  const handlePhoneChange = (e) => {
    const raw = e.target.value.replace(/\D/g, '').slice(0, selectedCountry.localLength || 15);
    setFormData(prev => ({ ...prev, phone: raw }));
    if (errors.phone) setErrors(prev => ({ ...prev, phone: '' }));
  };

  const handleCountrySelect = (country) => {
    setSelectedCountry(country);
    setFormData(prev => ({ ...prev, phone: '' }));
    setShowCountryDropdown(false);
    if (errors.phone) setErrors(prev => ({ ...prev, phone: '' }));
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    if (type === 'checkbox') {
      setFormData(prev => ({ ...prev, [name]: checked }));
    } else {
      setFormData(prev => ({ ...prev, [name]: value }));
    }
    if (errors[name]) setErrors(prev => ({ ...prev, [name]: '' }));
  };

  // Handle checkbox change separately
  const handleCheckboxChange = (e) => {
    const { name, checked } = e.target;
    setFormData(prev => ({ ...prev, [name]: checked }));
    if (errors[name]) setErrors(prev => ({ ...prev, [name]: '' }));
  };

  const validateForm = () => {
    const e = {};
    if (!formData.name || formData.name.trim().length < 2) e.name = 'Name must be at least 2 characters';
    if (!formData.email) e.email = 'Email is required';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) e.email = 'Please enter a valid email';
    else {
      const domain = formData.email.split('@')[1]?.toLowerCase();
      const verifiedDomains = [
        'gmail.com', 'googlemail.com',
        'yahoo.com', 'yahoo.fr', 'yahoo.co.uk', 'yahoo.co.jp',
        'yahoo.de', 'yahoo.es', 'yahoo.it', 'yahoo.ca', 'yahoo.com.au',
        'ymail.com', 'rocketmail.com',
      ];
      if (!verifiedDomains.includes(domain)) {
        e.email = 'Only Gmail or Yahoo email addresses are allowed.';
      }
    }
    
    const phoneDigits = formData.phone.replace(/\D/g, '');
    if (!phoneDigits) {
      e.phone = 'Phone number is required';
    } else if (phoneDigits.length !== selectedCountry.localLength) {
      e.phone = `Enter a ${selectedCountry.localLength}-digit ${selectedCountry.name} mobile number`;
    } else {
      if (selectedCountry.code === '+250') {
        if (!['78', '79', '72', '73'].includes(phoneDigits.slice(0, 2))) {
          e.phone = 'Must start with 078, 079, 072, or 073';
        }
      }
    }
    
    if (!formData.department) e.department = 'Please select a department';
    if (!formData.password) e.password = 'Password is required';
    else if (formData.password.length < 8) e.password = 'Password must be at least 8 characters';
    else if (!passwordStrength.uppercase || !passwordStrength.lowercase || !passwordStrength.number) {
      e.password = 'Needs uppercase, lowercase and a number';
    }
    if (formData.password !== formData.confirmPassword) e.confirmPassword = 'Passwords do not match';
    if (!formData.agreeTerms) e.agreeTerms = 'You must agree to the Terms & Conditions';
    
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;
    setLoading(true);
    try {
      const localDigits = formData.phone.replace(/\D/g, '');
      const fullPhone = `${selectedCountry.dialCode}${localDigits}`;
      
      const response = await authService.register({
        name: formData.name,
        email: formData.email,
        password: formData.password,
        role: formData.role,
        department: formData.department,
        phone: fullPhone,
      });
      
      if (response.success) {
        toast.success('Registration submitted! Awaiting admin approval.');
        
        setSubmittedEmail(formData.email);
        setSubmittedName(formData.name);
        setSubmittedRole(formData.role);
        setApprovalStatus('pending');
        setStatusMessage('Your account is awaiting admin approval. This usually takes 24-48 hours.');
        setRegistrationPending(true);
      }
    } catch (error) {
      const msg = error.error || 'Registration failed. Please try again.';
      if (error.code === 'EMAIL_NOT_VERIFIED' || msg.toLowerCase().includes('gmail or yahoo')) {
        setErrors({ email: 'Only Gmail or Yahoo email addresses are allowed.' });
        toast.error('Unverified email provider. Please use a Gmail or Yahoo address.', '', { duration: 5000 });
      } else if (msg.includes('already exists')) {
        setErrors({ email: 'An account with this email already exists' });
        toast.error('An account with this email already exists');
      } else {
        setErrors({ password: msg });
        toast.error(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  const ErrorMessage = ({ msg }) => msg ? (
    <div className="error-message"><FontAwesomeIcon icon={faExclamationCircle} />{msg}</div>
  ) : null;

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (showCountryDropdown && !event.target.closest('.country-selector')) {
        setShowCountryDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showCountryDropdown]);

  // Pending approval screen
  if (registrationPending) {
    const isApproved = approvalStatus === 'approved';
    const isRejected = approvalStatus === 'rejected';
    const isPending = approvalStatus === 'pending';
    
    const steps = [
      { 
        key: 'submitted',
        icon: faCheckCircle, 
        label: 'Registration Received', 
        description: 'Your details have been submitted to the system',
        completed: true,
        active: false
      },
      { 
        key: 'review',
        icon: faUserMd, 
        label: 'Admin Review', 
        description: 'Administrator reviewing your request',
        completed: isApproved,
        active: isPending && !isApproved && !isRejected,
        rejected: isRejected
      },
      { 
        key: 'activation',
        icon: faShieldAlt, 
        label: 'Account Activation', 
        description: isApproved ? 'Your account has been activated!' : (isRejected ? 'Registration was declined' : 'You will be notified once approved'),
        completed: isApproved,
        active: false,
        rejected: isRejected
      },
    ];

    return (
      <>
        <style>{styles}</style>
        <body>
          <button onClick={() => navigate('/')} className="back-btn">
            <FontAwesomeIcon icon={faArrowLeft} />
            <span>Back to Home</span>
          </button>
          <div className="pending-container">
            <div className="pending-card">
              <div className="pending-icon">
                {isApproved ? (
                  <FontAwesomeIcon icon={faCheckCircle} />
                ) : isRejected ? (
                  <FontAwesomeIcon icon={faTimesCircle} />
                ) : (
                  <FontAwesomeIcon icon={faClock} />
                )}
              </div>
              
              <h2>
                {isApproved ? 'Account Approved!' : 
                 isRejected ? 'Registration Declined' : 
                 'Registration Submitted!'}
              </h2>
              <p>
                {isApproved ? 'Your account has been approved. Redirecting to login...' :
                 isRejected ? 'We regret to inform you that your registration request has been declined.' :
                 'Your request is awaiting admin approval. You cannot log in until your account is approved.'}
              </p>

              <div className={`status-banner ${isApproved ? 'approved' : isRejected ? 'rejected' : ''}`}>
                <div className="status-title">
                  {isApproved ? (
                    <><FontAwesomeIcon icon={faCheckCircle} /> Account Approved</>
                  ) : isRejected ? (
                    <><FontAwesomeIcon icon={faTimesCircle} /> Registration Declined</>
                  ) : (
                    <><FontAwesomeIcon icon={faSpinner} className="step-spinner" /> Pending Review</>
                  )}
                </div>
                <div className="status-message">
                  {statusMessage || (isApproved ? 'You can now log in to the system.' : 
                   isRejected ? 'Please contact the administrator for more information.' : 
                   'We will notify you as soon as your account is reviewed.')}
                </div>
                {isPending && (
                  <button onClick={manualRefreshStatus} className="refresh-status-btn" style={{ marginTop: '12px' }}>
                    <FontAwesomeIcon icon={faSync} />
                    Check Status
                  </button>
                )}
              </div>

              <div className="info-card">
                <div className="info-row">
                  <div className="info-icon"><FontAwesomeIcon icon={faUser} /></div>
                  <div><div className="info-label">Name</div><div className="info-value">{submittedName || formData.name}</div></div>
                </div>
                <div className="info-row">
                  <div className="info-icon"><FontAwesomeIcon icon={faEnvelope} /></div>
                  <div><div className="info-label">Email</div><div className="info-value">{submittedEmail || formData.email}</div></div>
                </div>
                <div className="info-row">
                  <div className="info-icon"><FontAwesomeIcon icon={faUserMd} /></div>
                  <div><div className="info-label">Role</div><div className="info-value capitalize">{submittedRole || formData.role}</div></div>
                </div>
              </div>

              <div className="step-list">
                {steps.map((step, idx) => (
                  <div key={idx} className={`step-item ${step.completed ? 'completed' : step.active ? 'active' : step.rejected ? 'rejected' : ''}`}>
                    <div className={`step-circle ${step.completed ? 'completed' : step.active ? 'active' : step.rejected ? 'rejected' : ''}`}>
                      {step.completed ? (
                        <FontAwesomeIcon icon={faCheck} />
                      ) : step.rejected ? (
                        <FontAwesomeIcon icon={faTimes} />
                      ) : step.active ? (
                        <div className="step-spinner"></div>
                      ) : (
                        <span style={{ fontSize: '12px', color: '#64748b' }}>{idx + 1}</span>
                      )}
                    </div>
                    <div className="step-content">
                      <h4 style={{ color: step.rejected ? '#dc2626' : step.completed ? '#10b981' : step.active ? '#0f4c75' : '#64748b' }}>
                        {step.label}
                      </h4>
                      <p>{step.description}</p>
                      {step.active && (
                        <div className="step-time">
                          <FontAwesomeIcon icon={faBell} />
                          Checking for updates...
                        </div>
                      )}
                      {step.completed && step.key === 'activation' && (
                        <div className="step-time">
                          <FontAwesomeIcon icon={faEnvelopeOpenText} />
                          Redirecting to login...
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {!isApproved && !isRejected && (
                <p style={{ fontSize: '11px', color: '#94a3b8', marginTop: '16px', textAlign: 'center' }}>
                  <FontAwesomeIcon icon={faClock} /> This page automatically checks for approval status every 10 seconds.
                </p>
              )}

              <button onClick={() => navigate('/?openLogin=true')} className="back-login-btn">
                <FontAwesomeIcon icon={faSignInAlt} /> Back to Login
              </button>
            </div>
          </div>
          <footer className="footer">
            <div className="footer-brand"><FontAwesomeIcon icon={faHospitalUser} /><span>TB Detection AI</span></div>
            <div className="footer-text">AI-Powered Medical Imaging · Southern Province, Rwanda</div>
            <div className="footer-copyright">© {new Date().getFullYear()} All rights reserved</div>
          </footer>
        </body>
      </>
    );
  }

  return (
    <>
      <style>{styles}</style>
      <body>
        <button onClick={() => navigate('/')} className="back-btn">
          <FontAwesomeIcon icon={faArrowLeft} />
          <span>Back to Home</span>
        </button>
        <div style={{ position: 'absolute', top: '16px', right: '16px', zIndex: 50 }}>
          <LanguageSwitcher theme="dark" />
        </div>

        <div className="register-container">
          <div className="register-grid">
            {/* Left Panel */}
            <div className="brand-panel">
              <div className="brand-logo">
                <div className="brand-icon"><FontAwesomeIcon icon={faStethoscope} /></div>
                <div><h2>TB Detection AI</h2><p>Medical Imaging System</p></div>
              </div>
              <div className="brand-title">
                <h1><span style={{ color: '#48cae4' }}>Join the AI-Powered</span><br />TB Detection Platform</h1>
                <p>Advanced medical image analysis for accurate and rapid TB triage</p>
              </div>
              <div className="feature-list">
                {FEATURES.map((feature, idx) => (
                  <div className="feature-item" key={idx}>
                    <div className="feature-icon"><FontAwesomeIcon icon={feature.icon} /></div>
                    <div className="feature-text"><h4>{feature.title}</h4><p>{feature.desc}</p></div>
                  </div>
                ))}
              </div>
            </div>

            {/* Right Panel - Form */}
            <div className="form-panel">
              <div className="form-header">
                <h3>Create an Account</h3>
                <p>Join the TB Detection AI platform</p>
              </div>

              <form onSubmit={handleSubmit}>
                {/* Personal Information */}
                <div className="section-divider"><FontAwesomeIcon icon={faUser} /> Personal Information</div>
                
                {/* Full Name */}
                <div className="form-group">
                  <label className="form-label"><FontAwesomeIcon icon={faUser} /> Full Name</label>
                  <div className="input-group">
                    <FontAwesomeIcon icon={faUser} />
                    <input type="text" name="name" className={`form-input ${errors.name ? 'error' : ''}`}
                      placeholder="Dr. John Smith" value={formData.name} onChange={handleChange} />
                  </div>
                  <ErrorMessage msg={errors.name} />
                </div>
                
                {/* Email Address */}
                <div className="form-group">
                  <label className="form-label"><FontAwesomeIcon icon={faEnvelope} /> Email Address</label>
                  <div className="input-group">
                    <FontAwesomeIcon icon={faEnvelope} />
                    <input type="email" name="email" className={`form-input ${errors.email ? 'error' : ''}`}
                      placeholder="Enter your email account..." value={formData.email} onChange={handleChange} />
                  </div>
                  <ErrorMessage msg={errors.email} />
                </div>
                
                {/* Phone Number */}
                <div className="form-group">
                  <label className="form-label"><FontAwesomeIcon icon={faPhone} /> Phone Number *</label>
                  <div className="phone-wrapper">
                    <div className="country-selector">
                      <button 
                        type="button"
                        className="country-btn"
                        onClick={() => setShowCountryDropdown(!showCountryDropdown)}
                      >
                        <FlagImg iso2={selectedCountry.iso2} size={22} />
                        <span className="country-code">{selectedCountry.code}</span>
                        <FontAwesomeIcon icon={faChevronDown} style={{ fontSize: '10px', color: '#94a3b8' }} />
                      </button>
                      {showCountryDropdown && (
                        <div className="country-dropdown">
                          {COUNTRIES.map(country => (
                            <div
                              key={country.code}
                              className={`country-option ${selectedCountry.code === country.code ? 'selected' : ''}`}
                              onClick={() => handleCountrySelect(country)}
                            >
                              <FlagImg iso2={country.iso2} size={20} />
                              <span className="name">{country.name}</span>
                              <span className="code">{country.code}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                    <input
                      type="tel"
                      className={`phone-input ${errors.phone ? 'error' : ''}`}
                      value={formatPhoneDisplay(formData.phone)}
                      onChange={handlePhoneChange}
                      placeholder={`${selectedCountry.localLength}-digit number`}
                      autoComplete="tel"
                    />
                  </div>
                  <div className="hint-text">
                    {selectedCountry.code === '+250' 
                      ? 'Rwanda mobile: 078, 079, 072, or 073' 
                      : `Enter ${selectedCountry.localLength} digits for ${selectedCountry.name}`}
                  </div>
                  <ErrorMessage msg={errors.phone} />
                </div>

                {/* Role & Department */}
                <div className="section-divider"><FontAwesomeIcon icon={faBriefcaseMedical} /> Role & Department</div>
                
                <div className="two-col">
                  <div className="form-group">
                    <label className="form-label"><FontAwesomeIcon icon={faUserMd} /> Role</label>
                    <div className="input-group">
                      <FontAwesomeIcon icon={faUserMd} />
                      <select name="role" className="form-input" value={formData.role} onChange={handleChange}>
                        <option value="doctor">Doctor</option>
                        <option value="radiologist">Radiologist</option>
                        <option value="nurse">Nurse</option>
                        <option value="receptionist">Receptionist</option>
                      </select>
                      <span className="select-arrow">▼</span>
                    </div>
                  </div>
                  
                  <div className="form-group">
                    <label className="form-label"><FontAwesomeIcon icon={faBriefcaseMedical} /> Department</label>
                    <div className="input-group">
                      <FontAwesomeIcon icon={faBriefcaseMedical} />
                      <select name="department" className={`form-input ${errors.department ? 'error' : ''}`}
                        value={formData.department} onChange={handleChange}>
                        <option value="">Select department...</option>
                        {DEPARTMENTS.map(dept => <option key={dept.value} value={dept.value}>{dept.label}</option>)}
                      </select>
                      <span className="select-arrow">▼</span>
                    </div>
                    <ErrorMessage msg={errors.department} />
                  </div>
                </div>

                {/* Security - Full Width with Working Password Toggle */}
                <div className="section-divider"><FontAwesomeIcon icon={faShieldAlt} /> Security</div>
                
                {/* Password - Full Width */}
                <div className="form-group full-width-col">
                  <label className="form-label"><FontAwesomeIcon icon={faLock} /> Password</label>
                  <div className="input-group">
                    <FontAwesomeIcon icon={faLock} />
                    <input 
                      type={showPassword ? 'text' : 'password'} 
                      name="password"
                      className={`form-input ${errors.password ? 'error' : ''}`}
                      placeholder="Create a strong password" 
                      value={formData.password} 
                      onChange={handleChange} 
                    />
                    <button 
                      type="button" 
                      className="password-toggle" 
                      onClick={() => setShowPassword(!showPassword)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      <FontAwesomeIcon icon={showPassword ? faEyeSlash : faEye} />
                    </button>
                  </div>
                  {formData.password && (
                    <div className="pw-strength">
                      <div className={`pw-req ${passwordStrength.length ? 'met' : ''}`}>
                        <FontAwesomeIcon icon={passwordStrength.length ? faCheckCircle : faCircle} /> 8+ characters
                      </div>
                      <div className={`pw-req ${passwordStrength.uppercase ? 'met' : ''}`}>
                        <FontAwesomeIcon icon={passwordStrength.uppercase ? faCheckCircle : faCircle} /> Uppercase
                      </div>
                      <div className={`pw-req ${passwordStrength.lowercase ? 'met' : ''}`}>
                        <FontAwesomeIcon icon={passwordStrength.lowercase ? faCheckCircle : faCircle} /> Lowercase
                      </div>
                      <div className={`pw-req ${passwordStrength.number ? 'met' : ''}`}>
                        <FontAwesomeIcon icon={passwordStrength.number ? faCheckCircle : faCircle} /> Number
                      </div>
                    </div>
                  )}
                  <ErrorMessage msg={errors.password} />
                </div>
                
                {/* Confirm Password - Full Width */}
                <div className="form-group full-width-col">
                  <label className="form-label"><FontAwesomeIcon icon={faLock} /> Confirm Password</label>
                  <div className="input-group">
                    <FontAwesomeIcon icon={faLock} />
                    <input 
                      type={showConfirmPassword ? 'text' : 'password'} 
                      name="confirmPassword"
                      className={`form-input ${errors.confirmPassword ? 'error' : ''}`}
                      placeholder="Confirm your password" 
                      value={formData.confirmPassword} 
                      onChange={handleChange} 
                    />
                    <button 
                      type="button" 
                      className="password-toggle" 
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                    >
                      <FontAwesomeIcon icon={showConfirmPassword ? faEyeSlash : faEye} />
                    </button>
                  </div>
                  {formData.confirmPassword && formData.password === formData.confirmPassword && (
                    <div className="success-text"><FontAwesomeIcon icon={faCheckCircle} /> Passwords match</div>
                  )}
                  <ErrorMessage msg={errors.confirmPassword} />
                </div>

                {/* Terms & Conditions */}
                <div className={`terms-box ${formData.agreeTerms ? 'checked' : ''} ${errors.agreeTerms ? 'error' : ''}`}>
                  <input 
                    type="checkbox" 
                    name="agreeTerms"
                    checked={formData.agreeTerms} 
                    onChange={handleCheckboxChange}
                  />
                  <span>
                    I agree to the{' '}
                    <button type="button" className="terms-link" onClick={e => { e.preventDefault(); setShowTerms(true); }}>Terms & Conditions</button>
                    {' '}and{' '}
                    <button type="button" className="terms-link" onClick={e => { e.preventDefault(); setShowPrivacy(true); }}>Privacy Policy</button>
                  </span>
                </div>
                <ErrorMessage msg={errors.agreeTerms} />

                <button type="submit" className="submit-btn" disabled={loading}>
                  {loading ? <><div className="spinner" /><span>Creating Account...</span></>
                    : <><FontAwesomeIcon icon={faUserPlus} /><span>Create Account</span></>}
                </button>
              </form>

              <div className="signin-row">
                Already have an account?{' '}
                <button type="button" onClick={() => navigate('/?openLogin=true')}>
                  <FontAwesomeIcon icon={faSignInAlt} /> Sign in here
                </button>
              </div>
            </div>
          </div>
        </div>

        <footer className="footer">
          <div className="footer-brand"><FontAwesomeIcon icon={faHospitalUser} /><span>TB Detection AI System</span></div>
          <div className="footer-text">AI-Powered Medical Imaging · Southern Province, Rwanda</div>
          <div className="footer-copyright">© {new Date().getFullYear()} All rights reserved</div>
        </footer>

        {/* Terms Modal */}
        {showTerms && (
          <div className="modal-overlay" onClick={() => setShowTerms(false)}>
            <div className="modal-content" onClick={e => e.stopPropagation()}>
              <div className="modal-header">
                <h3><FontAwesomeIcon icon={faFileContract} /> Terms & Conditions</h3>
                <button className="modal-close" onClick={() => setShowTerms(false)}><FontAwesomeIcon icon={faTimes} /></button>
              </div>
              <div className="modal-body">
                <h4>1. Acceptance of Terms</h4>
                <p>By accessing and using the TB Detection AI system, you accept and agree to be bound by the terms and provisions of this agreement.</p>
                <h4>2. Medical Disclaimer</h4>
                <p>This AI system is designed to assist healthcare professionals in TB detection and should not be used as the sole basis for medical decisions. All results must be verified by qualified medical personnel.</p>
                <h4>3. User Responsibilities</h4>
                <ul><li>Maintain confidentiality of your account credentials</li><li>Use the system only for authorised medical purposes</li><li>Comply with all applicable healthcare regulations</li></ul>
                <h4>4. Limitation of Liability</h4>
                <p>The system is provided "as is" without warranties. Developers shall not be liable for damages arising from its use.</p>
              </div>
              <div className="modal-footer">
                <button onClick={() => setShowTerms(false)}><FontAwesomeIcon icon={faCheck} /> Close</button>
              </div>
            </div>
          </div>
        )}

        {/* Privacy Modal */}
        {showPrivacy && (
          <div className="modal-overlay" onClick={() => setShowPrivacy(false)}>
            <div className="modal-content" onClick={e => e.stopPropagation()}>
              <div className="modal-header">
                <h3><FontAwesomeIcon icon={faShieldAlt} /> Privacy Policy</h3>
                <button className="modal-close" onClick={() => setShowPrivacy(false)}><FontAwesomeIcon icon={faTimes} /></button>
              </div>
              <div className="modal-body">
                <h4>1. Information We Collect</h4>
                <ul><li>User account information (name, email, department, role)</li><li>Medical images uploaded for analysis</li><li>Analysis results and patient data</li></ul>
                <h4>2. How We Use Your Information</h4>
                <ul><li>Provide TB detection and analysis services</li><li>Improve AI model accuracy</li><li>Maintain system security</li></ul>
                <h4>3. Data Security</h4>
                <p>We implement industry-standard security measures including encryption and access controls.</p>
                <h4>4. Contact</h4>
                <p>For privacy concerns: <strong>privacy@tbdetection.rw</strong></p>
              </div>
              <div className="modal-footer">
                <button onClick={() => setShowPrivacy(false)}><FontAwesomeIcon icon={faCheck} /> Close</button>
              </div>
            </div>
          </div>
        )}
      </body>
    </>
  );
};

export default RegisterPage;