import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import LanguageSwitcher from '../components/LanguageSwitcher';
import { apiService } from '../services/apiService';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faPhone, faShieldAlt, faCheckCircle, faExclamationCircle,
  faStethoscope, faUserCheck, faFileContract, faCheck,
  faLungs, faMicroscope, faChartLine, faTimes, faArrowLeft,
  faHospitalUser, faClock, faLock, faEnvelope, faChevronDown,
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

  /* Main container */
  .profile-container {
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 40px 20px;
    position: relative;
    z-index: 1;
    width: 100%;
    min-height: 100vh;
  }

  /* Grid layout */
  .profile-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    max-width: 880px;
    width: 100%;
    background: rgba(255, 255, 255, 0.98);
    border-radius: 26px;
    overflow: hidden;
    box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.15);
  }

  /* Left Panel */
  .brand-panel {
    background: linear-gradient(135deg, rgba(15, 76, 117, 0.95) 0%, rgba(10, 58, 90, 0.96) 50%, rgba(11, 43, 68, 0.97) 100%);
    padding: 34px 28px;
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

  .brand-icon svg { font-size: 19px; color: #48cae4; }
  .brand-logo h2 { font-size: 17px; font-weight: 700; color: white; }
  .brand-logo p { font-size: 10px; color: rgba(255, 255, 255, 0.8); margin-top: 2px; }

  .brand-title {
    margin-bottom: 26px;
    position: relative;
    z-index: 2;
  }

  .brand-title h1 {
    font-size: 24px;
    font-weight: 800;
    color: white;
    line-height: 1.3;
    margin-bottom: 10px;
  }

  .brand-title p {
    font-size: 11.5px;
    color: rgba(255, 255, 255, 0.9);
    line-height: 1.5;
  }

  .feature-list {
    display: flex;
    flex-direction: column;
    gap: 16px;
    margin-top: 20px;
    position: relative;
    z-index: 2;
  }

  .feature-item {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .feature-icon {
    width: 35px;
    height: 35px;
    background: rgba(255, 255, 255, 0.12);
    border-radius: 9px;
    display: flex;
    align-items: center;
    justify-content: center;
    backdrop-filter: blur(4px);
  }

  .feature-icon svg { font-size: 16px; color: #48cae4; }
  .feature-text h4 { font-size: 12.5px; font-weight: 600; color: white; margin-bottom: 3px; }
  .feature-text p { font-size: 10px; color: rgba(255, 255, 255, 0.8); }

  /* Right Panel */
  .form-panel {
    padding: 34px 30px;
    background: white;
  }

  .form-header {
    text-align: center;
    margin-bottom: 26px;
  }

  .form-header h3 {
    font-size: 23px;
    font-weight: 700;
    color: #1e293b;
    margin-bottom: 6px;
  }

  .form-header p {
    font-size: 12.5px;
    color: #64748b;
  }

  .avatar {
    width: 64px;
    height: 64px;
    border-radius: 50%;
    background: linear-gradient(135deg, #ede9fe, #ddd6fe);
    color: #0f4c75;
    display: flex;
    align-items: center;
    justify-content: center;
    margin: 0 auto 14px;
    font-size: 24px;
  }

  /* Progress bar */
  .progress-section {
    margin-bottom: 24px;
  }

  .progress-label {
    display: flex;
    justify-content: space-between;
    font-size: 11px;
    color: #94a3b8;
    margin-bottom: 6px;
  }

  .progress-track {
    height: 5px;
    background: #e2e8f0;
    border-radius: 3px;
    overflow: hidden;
  }

  .progress-fill {
    height: 100%;
    background: linear-gradient(90deg, #0f4c75, #0a3a5a);
    border-radius: 3px;
    transition: width 0.4s ease;
  }

  /* Form groups */
  .form-group {
    margin-bottom: 18px;
  }

  .form-label {
    display: block;
    font-size: 12px;
    font-weight: 600;
    color: #334155;
    margin-bottom: 7px;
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
    padding: 11px 14px 11px 40px;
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

  /* Terms checkbox - FIXED */
  .terms-box {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    background: #f8fafc;
    border: 1.8px solid #e2e8f0;
    border-radius: 11px;
    padding: 12px 14px;
    transition: all 0.2s;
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
    margin-top: 6px;
  }

  .submit-btn:hover:not(:disabled) {
    transform: translateY(-1px);
    box-shadow: 0 5px 14px rgba(15, 76, 117, 0.3);
  }

  .submit-btn:disabled { opacity: 0.6; cursor: not-allowed; }

  .spinner {
    width: 15px;
    height: 15px;
    border: 2px solid rgba(255, 255, 255, 0.3);
    border-top-color: white;
    border-radius: 50%;
    animation: spin 0.6s linear infinite;
  }

  @keyframes spin { to { transform: rotate(360deg); } }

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

  .footer-brand { display: flex; align-items: center; gap: 10px; }
  .footer-brand svg { color: #48cae4; font-size: 16px; }
  .footer-brand span { font-size: 13px; font-weight: 600; color: #e2e8f0; }
  .footer-text { font-size: 11px; color: #94a3b8; }
  .footer-copyright { font-size: 11px; color: #64748b; }

  /* Modal */
  .modal-overlay {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.5);
    backdrop-filter: blur(4px);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 1000;
    padding: 20px;
  }

  .modal-content {
    background: white;
    border-radius: 20px;
    max-width: 500px;
    width: 100%;
    max-height: 80vh;
    overflow: hidden;
    display: flex;
    flex-direction: column;
  }

  .modal-header {
    padding: 18px 22px;
    border-bottom: 1px solid #e2e8f0;
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  .modal-header h3 {
    font-size: 18px;
    font-weight: 700;
    color: #1e293b;
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .modal-header h3 svg { color: #0f4c75; }
  .modal-close { background: #f1f5f9; border: none; width: 30px; height: 30px; border-radius: 8px; cursor: pointer; color: #64748b; }
  .modal-body { padding: 20px 22px; overflow-y: auto; flex: 1; }
  .modal-body h4 { font-size: 13px; font-weight: 700; color: #1e293b; margin: 16px 0 6px; }
  .modal-body h4:first-of-type { margin-top: 0; }
  .modal-body p { font-size: 12px; color: #475569; line-height: 1.6; }
  .modal-body ul { padding-left: 20px; margin: 8px 0; }
  .modal-body li { font-size: 12px; color: #475569; margin-bottom: 4px; }
  .modal-footer { padding: 14px 22px; border-top: 1px solid #e2e8f0; background: #f8fafc; }
  .modal-footer button {
    width: 100%;
    padding: 10px;
    background: linear-gradient(135deg, #0f4c75, #0a3a5a);
    color: white;
    border: none;
    border-radius: 10px;
    font-weight: 600;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
  }

  /* Responsive */
  @media (max-width: 800px) {
    .profile-grid {
      grid-template-columns: 1fr;
      max-width: 420px;
    }
    .brand-panel { display: none; }
    .form-panel { padding: 28px 24px; }
    .footer { position: relative; margin-top: 30px; }
    .phone-wrapper { flex-direction: column; align-items: stretch; }
    .country-selector { width: 100%; }
    .country-btn { width: 100%; justify-content: space-between; }
    .country-dropdown { width: 100%; }
  }

  @media (max-width: 480px) {
    .form-panel { padding: 24px 20px; }
    .form-header h3 { font-size: 20px; }
    .back-btn { top: 14px; left: 14px; padding: 5px 12px; }
    .back-btn span { display: none; }
    .footer { flex-direction: column; gap: 8px; padding: 10px 20px; text-align: center; }
    .footer-text { order: 2; }
  }
`;

const FEATURES = [
  { icon: faLungs, title: 'Chest X-Ray Analysis', desc: 'AI-driven TB detection with 94%+ accuracy' },
  { icon: faMicroscope, title: 'Rapid Triage Estimation', desc: 'Automated results in under 60 seconds' },
  { icon: faChartLine, title: 'Clinical Dashboard', desc: 'Track cases and monitor patient outcomes' },
  { icon: faShieldAlt, title: 'HIPAA Compliant', desc: 'End-to-end encrypted patient data' },
];

// Country codes data matching RegisterPage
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

const CompleteProfilePage = () => {
  const toast = useToast();
  const navigate = useNavigate();
  const { user, updateUser, getRoleRoute } = useAuth();
  const { t } = useLanguage();

  const [selectedCountry, setSelectedCountry] = useState(COUNTRIES[0]);
  const [showCountryDropdown, setShowCountryDropdown] = useState(false);
  const [phone, setPhone] = useState('');
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [agreePrivacy, setAgreePrivacy] = useState(false);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [showTerms, setShowTerms] = useState(false);
  const [showPrivacy, setShowPrivacy] = useState(false);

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
    setPhone(raw);
    if (errors.phone) setErrors(p => ({ ...p, phone: '' }));
  };

  const handleCountrySelect = (country) => {
    setSelectedCountry(country);
    setPhone('');
    setShowCountryDropdown(false);
    if (errors.phone) setErrors(p => ({ ...p, phone: '' }));
  };

  const validate = () => {
    const e = {};
    const digits = phone.replace(/\D/g, '');
    if (!digits) {
      e.phone = 'Phone number is required';
    } else if (digits.length !== selectedCountry.localLength) {
      e.phone = `Enter a ${selectedCountry.localLength}-digit ${selectedCountry.name} mobile number`;
    } else {
      if (selectedCountry.code === '+250') {
        if (!['78', '79', '72', '73'].includes(digits.slice(0, 2))) {
          e.phone = 'Must start with 078, 079, 072, or 073';
        }
      }
    }
    if (!agreeTerms) e.agreeTerms = 'You must accept the Terms & Conditions';
    if (!agreePrivacy) e.agreePrivacy = 'You must accept the Privacy Policy';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (ev) => {
    ev.preventDefault();
    if (!validate()) return;
    setLoading(true);
    try {
      const localDigits = phone.replace(/\D/g, '');
      const fullPhone = `${selectedCountry.dialCode}${localDigits}`;

      const response = await apiService.post('/auth/complete-profile', {
        phone: fullPhone,
        agreed_terms: true,
      });

      if (response.success) {
        updateUser({ ...response.user, profile_completed: true });
        toast.success('Profile completed! Welcome to the TB Detection AI platform.');
        navigate(getRoleRoute(user?.role));
      } else {
        toast.error(response.error || 'Failed to complete profile');
      }
    } catch (err) {
      toast.error(err.error || err.message || 'Failed to complete profile. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const completedSteps = [
    phone && phone.length === selectedCountry.localLength,
    agreeTerms,
    agreePrivacy,
  ].filter(Boolean).length;
  const progress = Math.round((completedSteps / 3) * 100);

  const ErrorMessage = ({ msg }) => msg ? (
    <div className="error-message"><FontAwesomeIcon icon={faExclamationCircle} />{msg}</div>
  ) : null;

  // Handle click outside for country dropdown
  React.useEffect(() => {
    const handleClickOutside = (event) => {
      if (showCountryDropdown && !event.target.closest('.country-selector')) {
        setShowCountryDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showCountryDropdown]);

  return (
    <>
      <style>{styles}</style>
      <body>
        <button onClick={() => navigate('/')} className="back-btn">
          <FontAwesomeIcon icon={faArrowLeft} />
          <span>Back to Home</span>
        </button>
        <div style={{ position: 'fixed', top: 16, right: 16, zIndex: 1000 }}>
          <LanguageSwitcher theme="dark" />
        </div>

        <div className="profile-container">
          <div className="profile-grid">
            {/* Left Panel */}
            <div className="brand-panel">
              <div className="brand-logo">
                <div className="brand-icon"><FontAwesomeIcon icon={faStethoscope} /></div>
                <div><h2>TB Detection AI</h2><p>Medical Imaging System</p></div>
              </div>
              <div className="brand-title">
                <h1><span style={{ color: '#48cae4' }}>Almost</span><br />There!</h1>
                <p>Complete your profile to activate your account and access the TB Detection AI platform.</p>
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

            {/* Right Panel */}
            <div className="form-panel">
              <div className="form-header">
                <div className="avatar"><FontAwesomeIcon icon={faUserCheck} /></div>
                <h3>Welcome, {user?.name?.split(' ')[0] || 'there'}!</h3>
                <p>Your account has been created. Please complete the details below to activate access.</p>
              </div>

              {/* Progress */}
              <div className="progress-section">
                <div className="progress-label">
                  <span>Profile completion</span>
                  <span style={{ fontWeight: 600, color: progress === 100 ? '#10b981' : '#0f4c75' }}>{progress}%</span>
                </div>
                <div className="progress-track">
                  <div className="progress-fill" style={{ width: `${progress}%` }} />
                </div>
              </div>

              <form onSubmit={handleSubmit}>
                {/* Phone Number with Country Selector */}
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
                      value={formatPhoneDisplay(phone)}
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

                {/* Terms & Conditions - FIXED */}
                <div className="form-group">
                  <label className="form-label"><FontAwesomeIcon icon={faFileContract} /> Terms & Conditions *</label>
                  <div className={`terms-box ${agreeTerms ? 'checked' : ''} ${errors.agreeTerms ? 'error' : ''}`}>
                    <input 
                      type="checkbox" 
                      checked={agreeTerms} 
                      onChange={(e) => {
                        setAgreeTerms(e.target.checked);
                        if (errors.agreeTerms) setErrors(prev => ({ ...prev, agreeTerms: '' }));
                      }}
                    />
                    <span>
                      I agree to the{' '}
                      <button type="button" className="terms-link" onClick={(e) => { e.preventDefault(); setShowTerms(true); }}>
                        Terms & Conditions
                      </button>
                    </span>
                  </div>
                  <ErrorMessage msg={errors.agreeTerms} />
                </div>

                {/* Privacy Policy - FIXED */}
                <div className="form-group">
                  <label className="form-label"><FontAwesomeIcon icon={faShieldAlt} /> Privacy Policy *</label>
                  <div className={`terms-box ${agreePrivacy ? 'checked' : ''} ${errors.agreePrivacy ? 'error' : ''}`}>
                    <input 
                      type="checkbox" 
                      checked={agreePrivacy} 
                      onChange={(e) => {
                        setAgreePrivacy(e.target.checked);
                        if (errors.agreePrivacy) setErrors(prev => ({ ...prev, agreePrivacy: '' }));
                      }}
                    />
                    <span>
                      I have read and accept the{' '}
                      <button type="button" className="terms-link" onClick={(e) => { e.preventDefault(); setShowPrivacy(true); }}>
                        Privacy Policy
                      </button>
                    </span>
                  </div>
                  <ErrorMessage msg={errors.agreePrivacy} />
                </div>

                <button type="submit" className="submit-btn" disabled={loading}>
                  {loading ? <><div className="spinner" /><span>Activating account...</span></>
                    : <><FontAwesomeIcon icon={faCheckCircle} /><span>Complete & Enter Platform</span></>}
                </button>
              </form>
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
                <p>This AI system is designed to assist healthcare professionals in TB detection and should not be used as the sole basis for medical decisions.</p>
                <h4>3. User Responsibilities</h4>
                <ul><li>Maintain confidentiality of your account credentials</li><li>Use the system only for authorised medical purposes</li></ul>
                <h4>4. Limitation of Liability</h4>
                <p>The system is provided "as is" without warranties.</p>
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
                <ul><li>User account information (name, email, department, role)</li><li>Medical images uploaded for analysis</li></ul>
                <h4>2. How We Use Your Information</h4>
                <ul><li>Provide TB detection services</li><li>Improve AI model accuracy</li></ul>
                <h4>3. Data Security</h4>
                <p>We implement industry-standard security measures including encryption.</p>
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

export default CompleteProfilePage;