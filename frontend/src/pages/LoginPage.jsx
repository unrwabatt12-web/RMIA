import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import LanguageSwitcher from '../components/LanguageSwitcher';
import { authService } from '../services/authService';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faEnvelope, faLock, faSignInAlt, faUserPlus,
  faArrowLeft, faEye, faEyeSlash, faCheckCircle,
  faExclamationCircle, faStethoscope, faShieldAlt,
  faHospitalUser, faClock, faMicroscope,
  faRocket, faArrowRight, faUserCircle,
} from '@fortawesome/free-solid-svg-icons';
import { useToast } from '../hooks/useToast';

const loginPageStyles = `
  @import url('https://fonts.googleapis.com/css2?family=Times+New+Roman&display=swap');

  .lp-input[type="password"]::-ms-reveal,
  .lp-input[type="password"]::-ms-clear,
  .lp-input[type="password"]::-webkit-password-toggle-button {
    display: none !important;
    visibility: hidden !important;
    pointer-events: none !important;
  }

  .lp-wrapper {
    min-height: 100vh;
    background: #f0f4f8;
    position: relative;
    overflow-x: hidden;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-direction: column;
    font-family: 'Times New Roman', Times, serif;
  }

  .lp-container {
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 40px 20px;
    position: relative;
    z-index: 1;
    width: 100%;
  }

  .lp-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    max-width: 880px;
    width: 100%;
    background: #fff;
    border-radius: 24px;
    overflow: hidden;
    box-shadow: 0 32px 64px -12px rgba(0, 0, 0, 0.35);
    animation: lpSlideUp 0.3s ease;
  }

  @keyframes lpSlideUp {
    from { opacity: 0; transform: translateY(28px); }
    to { opacity: 1; transform: translateY(0); }
  }

  @media (max-width: 640px) {
    .lp-grid {
      grid-template-columns: 1fr;
      max-width: 420px;
    }
    .lp-brand {
      display: none !important;
    }
  }

  .lp-brand {
    background: linear-gradient(135deg, rgba(15, 76, 117, 0.97) 0%, rgba(10, 58, 90, 0.97) 50%, rgba(11, 43, 68, 0.98) 100%);
    padding: 34px 28px;
    display: flex;
    flex-direction: column;
    position: relative;
    overflow: hidden;
  }

  .lp-brand::before {
    content: '';
    position: absolute;
    inset: 0;
    background: url('https://images.unsplash.com/photo-1516549655169-df83a0774514?w=1920&q=80') center/cover no-repeat;
    opacity: 0.1;
    pointer-events: none;
  }

  .lp-brand-logo {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-bottom: 28px;
    position: relative;
    z-index: 2;
  }

  .lp-brand-icon {
    width: 44px;
    height: 44px;
    background: rgba(255, 255, 255, 0.15);
    border-radius: 12px;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .lp-brand-icon svg {
    font-size: 20px;
    color: #48cae4;
  }

  .lp-brand-logo h2 {
    font-size: 20px;
    font-weight: 700;
    color: #fff;
    margin: 0;
  }

  .lp-brand-logo p {
    font-size: 12px;
    color: rgba(255, 255, 255, 0.8);
    margin: 2px 0 0;
  }

  .lp-brand-title {
    margin-bottom: 26px;
    position: relative;
    z-index: 2;
  }

  .lp-brand-title h1 {
    font-size: 32px;
    font-weight: 800;
    color: #fff;
    line-height: 1.3;
    margin: 0 0 12px;
  }

  .lp-brand-title p {
    font-size: 14px;
    color: rgba(255, 255, 255, 0.9);
    line-height: 1.5;
    margin: 0;
  }

  .lp-features {
    display: flex;
    flex-direction: column;
    gap: 18px;
    position: relative;
    z-index: 2;
    margin-top: 20px;
  }

  .lp-feature {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .lp-ficon {
    width: 38px;
    height: 38px;
    background: rgba(255, 255, 255, 0.12);
    border-radius: 10px;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .lp-ficon svg {
    font-size: 17px;
    color: #48cae4;
  }

  .lp-ftext h4 {
    font-size: 14px;
    font-weight: 600;
    color: #fff;
    margin: 0 0 3px;
  }

  .lp-ftext p {
    font-size: 12px;
    color: rgba(255, 255, 255, 0.8);
    margin: 0;
  }

  .lp-form-panel {
    padding: 34px 30px;
    background: #fff;
    overflow-y: auto;
    position: relative;
  }

  .lp-header {
    text-align: center;
    margin-bottom: 20px;
  }

  .lp-header h3 {
    font-size: 24px;
    font-weight: 700;
    color: #1e293b;
    margin: 0 0 6px;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
  }

  .lp-header h3 svg {
    font-size: 44px;
    color: #0f4c75;
    margin-bottom: 2px;
  }

  .lp-header p {
    font-size: 13px;
    color: #64748b;
    margin: 0;
  }

  .lp-alert {
    padding: 8px 12px;
    border-radius: 10px;
    margin-bottom: 14px;
    font-size: 12px;
    display: flex;
    align-items: center;
    gap: 6px;
    animation: lpSlideIn 0.3s ease;
  }

  @keyframes lpSlideIn {
    from { opacity: 0; transform: translateY(-8px); }
    to { opacity: 1; transform: translateY(0); }
  }

  .lp-alert-error {
    background: #fef2f2;
    border: 1px solid #fecaca;
    color: #dc2626;
  }

  .lp-alert-success {
    background: #f0fdf4;
    border: 1px solid #bbf7d0;
    color: #16a34a;
  }

  .lp-group {
    margin-bottom: 16px;
  }

  .lp-label {
    display: block;
    font-size: 12px;
    font-weight: 600;
    color: #334155;
    margin-bottom: 5px;
  }

  .lp-label svg {
    margin-right: 6px;
    font-size: 11px;
    color: #0f4c75;
  }

  .lp-igroup {
    position: relative;
  }

  .lp-igroup > svg:first-child {
    position: absolute;
    left: 12px;
    top: 50%;
    transform: translateY(-50%);
    color: #94a3b8;
    font-size: 13px;
    z-index: 1;
  }

  .lp-input {
    width: 100%;
    padding: 10px 40px 10px 40px;
    border: 1.5px solid #e2e8f0;
    border-radius: 10px;
    font-size: 13px;
    font-family: 'Times New Roman', Times, serif;
    transition: all 0.2s;
    background: #f8fafc;
  }

  .lp-input:focus {
    outline: none;
    border-color: #0f4c75;
    background: #fff;
    box-shadow: 0 0 0 3px rgba(15, 76, 117, 0.1);
  }

  .lp-input.lp-err {
    border-color: #ef4444;
    background: #fef2f2;
  }

  .lp-pwd-toggle {
    position: absolute;
    right: 12px;
    top: 50%;
    transform: translateY(-50%);
    background: none;
    border: none;
    cursor: pointer;
    color: #94a3b8;
    font-size: 13px;
    transition: color 0.2s;
    z-index: 2;
    padding: 0;
    display: flex;
    align-items: center;
    width: 26px;
    height: 26px;
  }

  .lp-pwd-toggle:hover {
    color: #0f4c75;
  }

  .lp-err-msg {
    font-size: 11px;
    color: #ef4444;
    display: flex;
    align-items: center;
    gap: 4px;
    margin-top: 4px;
  }

  .lp-options {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 18px;
  }

  .lp-checkbox {
    display: flex;
    align-items: center;
    gap: 6px;
    cursor: pointer;
    font-size: 12px;
    color: #475569;
  }

  .lp-checkbox input {
    width: 14px;
    height: 14px;
    cursor: pointer;
    accent-color: #0f4c75;
  }

  .lp-forgot {
    font-size: 12px;
    font-weight: 600;
    color: #0f4c75;
    text-decoration: none;
    transition: color 0.2s;
    background: none;
    border: none;
    cursor: pointer;
  }

  .lp-forgot:hover {
    color: #0a3a5a;
    text-decoration: underline;
  }

  .lp-submit {
    width: 100%;
    padding: 10px;
    background: linear-gradient(135deg, #0f4c75 0%, #0a3a5a 100%);
    color: #fff;
    border: none;
    border-radius: 10px;
    font-size: 14px;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.2s;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    font-family: 'Times New Roman', Times, serif;
  }

  .lp-submit:hover:not(:disabled) {
    transform: translateY(-1px);
    box-shadow: 0 4px 12px rgba(15, 76, 117, 0.3);
  }

  .lp-submit:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }

  .lp-spin {
    width: 14px;
    height: 14px;
    border: 2px solid rgba(255, 255, 255, 0.3);
    border-top-color: #fff;
    border-radius: 50%;
    animation: lpSpin 0.6s linear infinite;
  }

  @keyframes lpSpin {
    to { transform: rotate(360deg); }
  }

  .lp-badges {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 16px;
    margin-top: 16px;
    padding-top: 14px;
    border-top: 1px solid #e2e8f0;
  }

  .lp-badge {
    display: flex;
    align-items: center;
    gap: 5px;
    font-size: 11px;
    color: #64748b;
  }

  .lp-badge svg {
    font-size: 11px;
    color: #10b981;
  }

  .lp-register {
    text-align: center;
    margin-top: 16px;
  }

  .lp-register span {
    font-size: 12px;
    color: #64748b;
  }

  .lp-register a {
    color: #0f4c75;
    text-decoration: none;
    font-weight: 600;
    font-size: 12px;
    display: inline-flex;
    align-items: center;
    gap: 5px;
    background: none;
    border: none;
    cursor: pointer;
  }

  .lp-register a:hover {
    text-decoration: underline;
  }

  .lp-back-btn {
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
    cursor: pointer;
    transition: all 0.2s ease;
    z-index: 100;
    font-family: 'Times New Roman', Times, serif;
  }

  .lp-back-btn:hover {
    background: rgba(15, 76, 117, 0.15);
    transform: translateX(-3px);
  }

  .lp-footer {
    width: 100%;
    background: #0a0e14;
    border-top: 1px solid rgba(56, 189, 248, 0.1);
    padding: 15px 48px;
    flex-shrink: 0;
    margin-top: auto;
  }

  .lp-footer-inner {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    flex-wrap: wrap;
    max-width: 1280px;
    margin: 0 auto;
  }

  .lp-footer-brand {
    display: flex;
    align-items: center;
    gap: 9px;
    flex-shrink: 0;
  }

  .lp-footer-icon {
    width: 28px;
    height: 30px;
    border-radius: 7px;
    background: linear-gradient(135deg, #0ea5e9, #2563eb);
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .lp-footer-icon svg {
    font-size: 14px;
    color: #fff;
  }

  .lp-footer-brand span {
    font-family: 'Times New Roman', Times, serif;
    font-weight: 700;
    font-size: 1rem;
    color: #ffffff;
  }

  .lp-footer-brand span span {
    color: #38bdf8;
  }

  .lp-footer-links {
    display: flex;
    align-items: center;
    gap: 20px;
    flex-wrap: wrap;
  }

  .lp-footer-link {
    background: none;
    border: none;
    font-family: 'Times New Roman', Times, serif;
    font-size: 0.875rem;
    color: rgba(255, 255, 255, 0.45);
    cursor: pointer;
    transition: color 0.2s;
    padding: 0;
  }

  .lp-footer-link:hover {
    color: #38bdf8;
  }

  .lp-footer-contact {
    color: rgba(255, 255, 255, 0.28);
    font-size: 0.9rem;
    font-family: 'Times New Roman', Times, serif;
  }

  .lp-footer-copyright {
    font-family: 'Times New Roman', Times, serif;
    font-size: 0.85rem;
    color: rgba(56, 173, 223, 0.72);
    margin: 0;
    white-space: nowrap;
  }

  @media (max-width: 767px) {
    .lp-footer-inner {
      flex-direction: column;
      align-items: center;
      text-align: center;
      gap: 12px;
    }
    .lp-footer-links {
      justify-content: center;
    }
    .lp-footer-copyright {
      white-space: normal;
    }
    .lp-back-btn span {
      display: none;
    }
    .lp-back-btn {
      top: 14px;
      left: 14px;
      padding: 5px 12px;
    }
  }

  @media (max-width: 480px) {
    .lp-form-panel {
      padding: 24px 20px;
    }
    .lp-header h3 {
      font-size: 20px;
    }
  }
`;

const LoginPage = () => {
  const toast = useToast();
  const navigate = useNavigate();
  const { login, isAuthenticated, user } = useAuth();
  const { t } = useLanguage();

  const [formData, setFormData] = useState({ email: '', password: '', rememberMe: false });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [flashMessage, setFlashMessage] = useState(null);

  useEffect(() => {
    if (isAuthenticated()) {
      if (user?.profile_completed === false) {
        navigate('/complete-profile');
      } else {
        navigate(getRoleRoute(user?.role));
      }
    }
    const saved = localStorage.getItem('rememberedUser');
    if (saved) {
      try {
        const d = JSON.parse(saved);
        if (new Date().getTime() - d.timestamp < 7 * 24 * 60 * 60 * 1000) {
          setFormData(p => ({ ...p, email: d.email, rememberMe: true }));
        } else {
          localStorage.removeItem('rememberedUser');
        }
      } catch {
        localStorage.removeItem('rememberedUser');
      }
    }
  }, [isAuthenticated, user, navigate]);

  const getRoleRoute = (role) => {
    switch (role) {
      case 'admin': return '/admin/dashboard';
      case 'receptionist': return '/receptionist/dashboard';
      case 'radiologist': return '/radiologist';
      case 'doctor':
      case 'nurse':
      default: return '/dashboard';
    }
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(p => ({ ...p, [name]: type === 'checkbox' ? checked : value }));
    if (errors[name]) setErrors(p => ({ ...p, [name]: '' }));
    if (flashMessage) setFlashMessage(null);
  };

  const validate = () => {
    const e = {};
    if (!formData.email) {
      e.email = t('emailRequired');
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      e.email = t('validEmailRequired');
    }
    if (!formData.password) {
      e.password = t('passwordRequired');
    } else if (formData.password.length < 6) {
      e.password = t('passwordMinChars');
    }
    setErrors(e);
    return !Object.keys(e).length;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setLoading(true);
    try {
      const response = await authService.login(formData.email, formData.password);
      if (response.success) {
        login(response.token, response.user);
        if (formData.rememberMe) {
          localStorage.setItem('rememberedUser', JSON.stringify({
            email: formData.email,
            timestamp: new Date().getTime()
          }));
        }
        toast.success(t('loginSuccess'));
        if (response.user.profile_completed === false) {
          navigate('/complete-profile');
        } else {
          navigate(getRoleRoute(response.user.role));
        }
      }
    } catch (error) {
      let msg = error.error || t('invalidCredentials');
      if (error.code === 'EMAIL_NOT_VERIFIED' || msg.toLowerCase().includes('not verified')) {
        msg = t('emailNotVerified');
        setErrors({ email: msg });
        setFlashMessage({ type: 'error', message: msg });
        toast.error(t('unverifiedEmailMessage'), '', { duration: 6000 });
      } else if (msg.includes('not found')) {
        msg = t('noAccountFound');
        setErrors({ email: msg });
        setFlashMessage({ type: 'error', message: msg });
        toast.error(msg);
      } else if (msg.includes('Invalid email or password') || msg.includes('password')) {
        msg = t('incorrectCredentials');
        setErrors({ password: msg });
        setFlashMessage({ type: 'error', message: msg });
        toast.error(msg);
      } else if (msg.includes('inactive')) {
        msg = t('accountInactive');
        setErrors({ password: msg });
        setFlashMessage({ type: 'error', message: msg });
        toast.error(msg);
      } else {
        setErrors({ password: msg });
        setFlashMessage({ type: 'error', message: msg });
        toast.error(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleOpenForgot = () => {
    navigate('/?openForgot=true');
  };

  const handleOpenRegister = () => {
    navigate('/?openRegister=true');
  };

  const handleBackToHome = () => {
    navigate('/');
  };

  return (
    <>
      <style>{loginPageStyles}</style>
      <div className="lp-wrapper">
        <button onClick={handleBackToHome} className="lp-back-btn">
          <FontAwesomeIcon icon={faArrowLeft} />
          <span>{t('backToHome')}</span>
        </button>

        <div className="absolute top-4 right-4 z-50">
          <LanguageSwitcher theme="dark" />
        </div>

        <div className="lp-container">
          <div className="lp-grid">
            <div className="lp-brand">
              <div className="lp-brand-logo">
                <div className="lp-brand-icon">
                  <FontAwesomeIcon icon={faStethoscope} />
                </div>
                <div>
                  <h2>{t('appName')}</h2>
                  <p>{t('medicalImagingSystem')}</p>
                </div>
              </div>

              <div className="lp-brand-title">
                <h1><span style={{ color: '#48cae4' }}>{t('aiPowered')}</span><br />{t('tuberculosisDetection')}</h1>
                <p>{t('advancedMedicalImageAnalysis')}</p>
              </div>

              <div className="lp-features">
                <div className="lp-feature">
                  <div className="lp-ficon"><FontAwesomeIcon icon={faMicroscope} /></div>
                  <div className="lp-ftext">
                    <h4>{t('detectionAccuracy')}</h4>
                    <p>{t('poweredByDeepLearning')}</p>
                  </div>
                </div>
                <div className="lp-feature">
                  <div className="lp-ficon"><FontAwesomeIcon icon={faClock} /></div>
                  <div className="lp-ftext">
                    <h4>{t('resultsInSeconds')}</h4>
                    <p>{t('fastAiInference')}</p>
                  </div>
                </div>
                <div className="lp-feature">
                  <div className="lp-ficon"><FontAwesomeIcon icon={faShieldAlt} /></div>
                  <div className="lp-ftext">
                    <h4>{t('enterpriseSecurity')}</h4>
                    <p>{t('hipaaCompliantEncryption')}</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="lp-form-panel">
              <div className="lp-header">
                <h3>
                  <FontAwesomeIcon icon={faUserCircle} />
                  {t('welcomeBack')}
                </h3>
                <p>{t('signInToContinue')}</p>
              </div>

              {flashMessage && (
                <div className={`lp-alert lp-alert-${flashMessage.type}`}>
                  <FontAwesomeIcon icon={flashMessage.type === 'error' ? faExclamationCircle : faCheckCircle} />
                  {flashMessage.message}
                </div>
              )}

              <form onSubmit={handleSubmit}>
                <div className="lp-group">
                  <label className="lp-label"><FontAwesomeIcon icon={faEnvelope} /> {t('emailAddress')}</label>
                  <div className="lp-igroup">
                    <FontAwesomeIcon icon={faEnvelope} />
                    <input
                      type="email"
                      name="email"
                      className={`lp-input ${errors.email ? 'lp-err' : ''}`}
                      placeholder={t('enterYourEmail')}
                      value={formData.email}
                      onChange={handleChange}
                      autoComplete="email"
                    />
                  </div>
                  {errors.email && (
                    <div className="lp-err-msg">
                      <FontAwesomeIcon icon={faExclamationCircle} />
                      {errors.email}
                    </div>
                  )}
                </div>

                <div className="lp-group">
                  <label className="lp-label"><FontAwesomeIcon icon={faLock} /> {t('password')}</label>
                  <div className="lp-igroup">
                    <FontAwesomeIcon icon={faLock} />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      name="password"
                      className={`lp-input ${errors.password ? 'lp-err' : ''}`}
                      placeholder={t('enterYourPassword')}
                      value={formData.password}
                      onChange={handleChange}
                      autoComplete="current-password"
                    />
                    <button
                      type="button"
                      className="lp-pwd-toggle"
                      onClick={() => setShowPassword(!showPassword)}
                      aria-label={showPassword ? t('hidePassword') : t('showPassword')}
                    >
                      <FontAwesomeIcon icon={showPassword ? faEyeSlash : faEye} />
                    </button>
                  </div>
                  {errors.password && (
                    <div className="lp-err-msg">
                      <FontAwesomeIcon icon={faExclamationCircle} />
                      {errors.password}
                    </div>
                  )}
                </div>

                <div className="lp-options">
                  <label className="lp-checkbox">
                    <input
                      type="checkbox"
                      name="rememberMe"
                      checked={formData.rememberMe}
                      onChange={handleChange}
                    />
                    {t('rememberMe')}
                  </label>
                  <button type="button" className="lp-forgot" onClick={handleOpenForgot}>
                    {t('forgotPassword')}
                  </button>
                </div>

                <button type="submit" className="lp-submit" disabled={loading}>
                  {loading ? (
                    <>
                      <div className="lp-spin" />
                      <span>{t('signingIn')}</span>
                    </>
                  ) : (
                    <>
                      <FontAwesomeIcon icon={faSignInAlt} />
                      <span>{t('signIn')}</span>
                    </>
                  )}
                </button>

                <div className="lp-badges">
                  <div className="lp-badge">
                    <FontAwesomeIcon icon={faClock} />
                    <span>{t('support247')}</span>
                  </div>
                </div>
              </form>

              <div className="lp-register">
                <span>{t('dontHaveAccount')} </span>
                <button type="button" onClick={handleOpenRegister}>
                  {t('createAnAccount')} <FontAwesomeIcon icon={faUserPlus} style={{ fontSize: 11 }} />
                </button>
              </div>
            </div>
          </div>
        </div>

        <footer className="lp-footer">
          <div className="lp-footer-inner">
            <div className="lp-footer-brand">
              <div className="lp-footer-icon">
                <FontAwesomeIcon icon={faStethoscope} />
              </div>
              <span>{t('appName')} <span>AI</span></span>
            </div>

            <div className="lp-footer-links">
              <button onClick={() => navigate('/about')} className="lp-footer-link">{t('about')}</button>
              <button onClick={handleOpenForgot} className="lp-footer-link">{t('forgotPassword')}</button>
              <button onClick={handleOpenRegister} className="lp-footer-link">{t('register')}</button>
              {window.innerWidth >= 768 && (
                <span className="lp-footer-contact">
                  info@hospital.rw · +250 788 882 690
                </span>
              )}
            </div>

            <p className="lp-footer-copyright">
              © {new Date().getFullYear()} · Southern Province, Rwanda
            </p>
          </div>
        </footer>
      </div>
    </>
  );
};

export default LoginPage;