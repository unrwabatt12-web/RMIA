import React, { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { authService } from '../services/authService';
import { useLanguage } from '../context/LanguageContext';
import LanguageSwitcher from '../components/LanguageSwitcher';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faEnvelope, faKey, faArrowLeft, faSignInAlt, faCheckCircle,
  faExclamationCircle, faPaperPlane, faEye, faEyeSlash,
  faStethoscope, faShieldAlt, faLungs, faMicroscope, faChartLine,
  faLock, faRotateRight, faHospitalUser, faClock,
} from '@fortawesome/free-solid-svg-icons';
import { useToast } from '../hooks/useToast';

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
  .forgot-container {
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
  .forgot-grid {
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

  /* Step progress */
  .step-progress {
    display: flex;
    align-items: center;
    margin-bottom: 28px;
  }

  .step-item {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    flex: 1;
  }

  .step-circle {
    width: 36px;
    height: 36px;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 13px;
    font-weight: 700;
    border: 2px solid #e2e8f0;
    background: white;
    color: #94a3b8;
    transition: all 0.3s;
  }

  .step-circle.done { background: #10b981; border-color: #10b981; color: white; }
  .step-circle.active { background: #0f4c75; border-color: #0f4c75; color: white; box-shadow: 0 0 0 4px rgba(15, 76, 117, 0.15); }
  .step-label { font-size: 10px; font-weight: 600; color: #94a3b8; }
  .step-label.active { color: #0f4c75; }
  .step-label.done { color: #10b981; }

  .step-line {
    flex: 1;
    height: 2px;
    background: #e2e8f0;
    margin-bottom: 18px;
  }
  .step-line.done { background: #10b981; }

  /* Avatar */
  .avatar {
    width: 64px;
    height: 64px;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    margin: 0 auto 14px;
    font-size: 24px;
  }
  .avatar.step1 { background: linear-gradient(135deg, #e0f2fe, #bae6fd); color: #0f4c75; }
  .avatar.step2 { background: linear-gradient(135deg, #fef9c3, #fde68a); color: #d97706; }
  .avatar.success { background: linear-gradient(135deg, #dcfce7, #bbf7d0); color: #10b981; }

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

  .form-input.code-input {
    text-align: center;
    font-size: 22px;
    letter-spacing: 8px;
    font-weight: 700;
    padding-left: 12px;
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
    font-size: 13px;
    transition: color 0.2s;
  }

  .password-toggle:hover { color: #0f4c75; }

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

  /* Info banner */
  .info-banner {
    background: rgba(15, 76, 117, 0.08);
    border: none;
    border-radius: 11px;
    padding: 12px 14px;
    margin-bottom: 18px;
    display: flex;
    align-items: flex-start;
    gap: 10px;
    font-size: 12px;
    color: #0f4c75;
    line-height: 1.5;
  }

  .info-banner svg { flex-shrink: 0; margin-top: 1px; }

  /* Code display box */
  .code-display {
    background: linear-gradient(135deg, #ecfdf5, #d1fae5);
    border: 1.5px solid #6ee7b7;
    border-radius: 12px;
    padding: 14px 18px;
    margin-bottom: 18px;
    text-align: center;
  }

  .code-display-label {
    font-size: 11px;
    font-weight: 700;
    color: #047857;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    margin-bottom: 6px;
  }

  .code-display-value {
    font-family: monospace;
    font-size: 36px;
    font-weight: 800;
    color: #065f46;
    letter-spacing: 16px;
    line-height: 1;
    margin-bottom: 6px;
  }

  .code-display-hint {
    font-size: 11px;
    color: #059669;
  }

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
    margin-bottom: 12px;
  }

  .submit-btn:hover:not(:disabled) {
    transform: translateY(-1px);
    box-shadow: 0 5px 14px rgba(15, 76, 117, 0.3);
  }

  .submit-btn:disabled { opacity: 0.6; cursor: not-allowed; }

  .resend-btn {
    width: 100%;
    padding: 11px;
    background: white;
    border: 1.5px solid #e2e8f0;
    border-radius: 11px;
    color: #64748b;
    font-size: 13px;
    font-weight: 500;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 7px;
    transition: all 0.2s;
  }

  .resend-btn:hover:not(:disabled) { background: #f8fafc; border-color: #cbd5e1; color: #334155; }
  .resend-btn:disabled { opacity: 0.5; cursor: not-allowed; }

  .spinner {
    width: 15px;
    height: 15px;
    border: 2px solid rgba(255, 255, 255, 0.3);
    border-top-color: white;
    border-radius: 50%;
    animation: spin 0.6s linear infinite;
  }

  @keyframes spin { to { transform: rotate(360deg); } }

  /* Meta row */
  .meta-row {
    text-align: center;
    margin-top: 20px;
    padding-top: 16px;
    border-top: 1px solid #e2e8f0;
    font-size: 12px;
    color: #64748b;
  }

  .meta-row a {
    color: #0f4c75;
    text-decoration: none;
    font-weight: 600;
    display: inline-flex;
    align-items: center;
    gap: 5px;
  }

  .meta-row a:hover { text-decoration: underline; }

  /* Success body */
  .success-body { text-align: center; padding: 8px 0; }
  .success-body h3 { font-size: 20px; font-weight: 700; color: #1e293b; margin-bottom: 8px; }
  .success-body p { font-size: 13px; color: #475569; line-height: 1.6; margin-bottom: 10px; }
  .success-email { font-size: 14px; font-weight: 600; color: #0f4c75; margin-bottom: 16px; display: block; }

  .go-login-btn {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 12px 28px;
    background: linear-gradient(135deg, #0f4c75, #0a3a5a);
    color: white;
    border: none;
    border-radius: 11px;
    font-size: 14px;
    font-weight: 600;
    cursor: pointer;
    text-decoration: none;
  }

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

  /* Responsive */
  @media (max-width: 800px) {
    .forgot-grid {
      grid-template-columns: 1fr;
      max-width: 420px;
    }
    .brand-panel { display: none; }
    .form-panel { padding: 28px 24px; }
    .footer { position: relative; margin-top: 30px; }
  }

  @media (max-width: 480px) {
    .form-panel { padding: 24px 20px; }
    .form-header h3 { font-size: 20px; }
    .back-btn { top: 14px; left: 14px; padding: 5px 12px; }
    .back-btn span { display: none; }
    .footer { flex-direction: column; gap: 8px; padding: 10px 20px; text-align: center; }
    .footer-text { order: 2; }
    .code-display-value { font-size: 24px; letter-spacing: 8px; }
  }
`;

const FEATURES = [
  { icon: faLungs, title: 'Chest X-Ray Analysis', desc: 'AI-driven TB detection with 94%+ accuracy' },
  { icon: faMicroscope, title: 'Rapid Triage Estimation', desc: 'Automated results in under 60 seconds' },
  { icon: faChartLine, title: 'Clinical Dashboard', desc: 'Track cases and monitor patient outcomes' },
  { icon: faShieldAlt, title: 'HIPAA Compliant', desc: 'End-to-end encrypted patient data' },
];

const ForgotPasswordPage = () => {
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState('');
  const [step, setStep] = useState(1);
  const [verificationCode, setVerificationCode] = useState('');
  const [displayCode, setDisplayCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const urlToken = params.get('token');
    const urlEmail = params.get('email');
    if (urlToken && urlEmail) {
      setEmail(urlEmail.trim());
      setVerificationCode(urlToken.trim());
      setDisplayCode(urlToken.trim());
      setStep(2);
      toast.success('Reset code auto-filled! Enter your new password below.', '', { duration: 6000 });
    }
  }, [location.search]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    if (name === 'email') setEmail(value);
    if (name === 'verificationCode') { setVerificationCode(value); setDisplayCode(value); }
    if (name === 'newPassword') setNewPassword(value);
    if (name === 'confirmPassword') setConfirmPassword(value);
    if (error) setError('');
    if (errors[name]) setErrors({ ...errors, [name]: '' });
  };

  const validateEmail = () => {
    if (!email) { setError('Email is required'); return false; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setError('Please enter a valid email address'); return false; }
    return true;
  };

  const validateVerificationForm = () => {
    const e = {};
    if (!verificationCode || verificationCode.length !== 6) e.verificationCode = 'Please enter the 6-digit code';
    if (!newPassword || newPassword.length < 6) e.newPassword = 'Password must be at least 6 characters';
    if (newPassword !== confirmPassword) e.confirmPassword = 'Passwords do not match';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateEmail()) return;
    setLoading(true); setError('');
    try {
      const response = await authService.forgotPassword(email);
      if (response.success) {
        if (response.token) {
          setVerificationCode(response.token);
          setDisplayCode(response.token);
          toast.success('Reset code generated — see it highlighted below.', '', { duration: 6000 });
        } else {
          toast.success('If that email is registered, a reset code has been generated.', { duration: 6000 });
        }
        setStep(2);
      } else {
        setError(response.error || 'Failed to generate reset code');
        toast.error(response.error || 'Failed to generate reset code');
      }
    } catch (err) {
      const msg = err.error || err.message || 'Failed to generate reset code. Please try again.';
      setError(msg); toast.error(msg);
    } finally { setLoading(false); }
  };

  const handleVerificationSubmit = async (e) => {
    e.preventDefault();
    if (!validateVerificationForm()) return;
    setLoading(true); setErrors({});
    try {
      const response = await authService.resetPassword(email, verificationCode, newPassword);
      if (response && response.success) {
        setSuccess(true);
        toast.success('Password reset successful!');
      } else {
        const msg = response?.error || 'Invalid verification code';
        setErrors({ verificationCode: msg }); toast.error(msg);
      }
    } catch (err) {
      const msg = err?.error || err?.message || 'Failed to reset password. Please try again.';
      setErrors({ verificationCode: msg }); toast.error(msg);
    } finally { setLoading(false); }
  };

  const resendCode = async (e) => {
    e.preventDefault();
    setLoading(true); setErrors({});
    try {
      const response = await authService.forgotPassword(email);
      if (response.success) {
        if (response.token) {
          setVerificationCode(response.token);
          setDisplayCode(response.token);
          toast.success('New reset code generated — see it highlighted below.', '', { duration: 6000 });
        } else {
          toast.success('New reset code generated.', '', { duration: 6000 });
        }
      } else {
        toast.error(response.error || 'Failed to generate new code');
      }
    } catch {
      toast.error('Failed to generate new code. Please try again.');
    } finally { setLoading(false); }
  };

  const ErrorMessage = ({ msg }) => msg ? (
    <div className="error-message"><FontAwesomeIcon icon={faExclamationCircle} />{msg}</div>
  ) : null;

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

        <div className="forgot-container">
          <div className="forgot-grid">
            {/* Left Panel */}
            <div className="brand-panel">
              <div className="brand-logo">
                <div className="brand-icon"><FontAwesomeIcon icon={faStethoscope} /></div>
                <div><h2>TB Detection AI</h2><p>Medical Imaging System</p></div>
              </div>
              <div className="brand-title">
                <h1>Reset Your Password</h1>
                <p>We'll help you regain access to your account</p>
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
              {!success ? (
                <>
                  {/* Step Progress */}
                  <div className="step-progress">
                    <div className="step-item">
                      <div className={`step-circle ${step > 1 ? 'done' : step === 1 ? 'active' : ''}`}>
                        {step > 1 ? <FontAwesomeIcon icon={faCheckCircle} /> : '1'}
                      </div>
                      <span className={`step-label ${step === 1 ? 'active' : step > 1 ? 'done' : ''}`}>Email</span>
                    </div>
                    <div className={`step-line ${step > 1 ? 'done' : ''}`} />
                    <div className="step-item">
                      <div className={`step-circle ${step === 2 ? 'active' : ''}`}>2</div>
                      <span className={`step-label ${step === 2 ? 'active' : ''}`}>Reset</span>
                    </div>
                  </div>

                  {/* Header */}
                  <div className="form-header">
                    <div className={`avatar ${step === 1 ? 'step1' : 'step2'}`}>
                      <FontAwesomeIcon icon={step === 1 ? faKey : faLock} />
                    </div>
                    <h3>{step === 1 ? 'Forgot Password?' : 'Enter Reset Code'}</h3>
                    <p>
                      {step === 1
                        ? "Enter your email and we'll generate a reset code for you."
                        : `A reset code has been generated for ${email}. Enter it below to set your new password.`}
                    </p>
                  </div>

                  {step === 1 ? (
                    <form onSubmit={handleSubmit}>
                      <div className="form-group">
                        <label className="form-label"><FontAwesomeIcon icon={faEnvelope} /> Email Address</label>
                        <div className="input-group">
                          <FontAwesomeIcon icon={faEnvelope} />
                          <input type="email" name="email" className={`form-input ${error ? 'error' : ''}`}
                            placeholder="Enter your email account...." value={email} onChange={handleChange} autoComplete="email" />
                        </div>
                        <ErrorMessage msg={error} />
                      </div>
                      <button type="submit" className="submit-btn" disabled={loading}>
                        {loading ? <><div className="spinner" /><span>Generating code...</span></>
                          : <><FontAwesomeIcon icon={faPaperPlane} /><span>Generate Reset Code</span></>}
                      </button>
                      <div className="meta-row">
                        Remember your password?{''} <button type="button" onClick={() => navigate('/?openLogin=true')} style={{background:'none',border:'none',cursor:'pointer',color:'#0f4c75',fontWeight:600,fontSize:'12px',display:'inline-flex',alignItems:'center',gap:'5px',fontFamily:'inherit'}}><FontAwesomeIcon icon={faSignInAlt} /> Sign in here</button>
                      </div>
                    </form>
                  ) : (
                    <form onSubmit={handleVerificationSubmit}>
                      {displayCode ? (
                        <div className="code-display">
                          <div className="code-display-label"><FontAwesomeIcon icon={faCheckCircle} /> Your Reset Code</div>
                          <div className="code-display-value">{displayCode}</div>
                          <div className="code-display-hint">Auto-filled below · Valid for 15 minutes</div>
                        </div>
                      ) : (
                        <div className="info-banner">
                          <FontAwesomeIcon icon={faKey} />
                          <span>Enter the 6-digit reset code for <strong>{email}</strong> and your new password below.</span>
                        </div>
                      )}

                      <div className="form-group">
                        <label className="form-label"><FontAwesomeIcon icon={faKey} /> Verification Code</label>
                        <div className="input-group">
                          <input type="text" name="verificationCode" className={`form-input code-input ${errors.verificationCode ? 'error' : ''}`}
                            placeholder="000000" value={verificationCode} onChange={handleChange} maxLength="6" />
                        </div>
                        {verificationCode && verificationCode.length === 6 && !errors.verificationCode && (
                          <div className="success-text"><FontAwesomeIcon icon={faCheckCircle} /> Code ready</div>
                        )}
                        <ErrorMessage msg={errors.verificationCode} />
                      </div>

                      <div className="form-group">
                        <label className="form-label"><FontAwesomeIcon icon={faLock} /> New Password</label>
                        <div className="input-group">
                          <FontAwesomeIcon icon={faLock} />
                          <input type={showNewPassword ? 'text' : 'password'} name="newPassword"
                            className={`form-input ${errors.newPassword ? 'error' : ''}`}
                            placeholder="Enter new password..." value={newPassword} onChange={handleChange} />
                          <button type="button" className="password-toggle" onClick={() => setShowNewPassword(!showNewPassword)}>
                            <FontAwesomeIcon icon={showNewPassword ? faEyeSlash : faEye} />
                          </button>
                        </div>
                        <ErrorMessage msg={errors.newPassword} />
                      </div>

                      <div className="form-group">
                        <label className="form-label"><FontAwesomeIcon icon={faLock} /> Confirm Password</label>
                        <div className="input-group">
                          <FontAwesomeIcon icon={faLock} />
                          <input type={showConfirmPassword ? 'text' : 'password'} name="confirmPassword"
                            className={`form-input ${errors.confirmPassword ? 'error' : ''}`}
                            placeholder="Confirm new password..." value={confirmPassword} onChange={handleChange} />
                          <button type="button" className="password-toggle" onClick={() => setShowConfirmPassword(!showConfirmPassword)}>
                            <FontAwesomeIcon icon={showConfirmPassword ? faEyeSlash : faEye} />
                          </button>
                        </div>
                        {confirmPassword && newPassword === confirmPassword && (
                          <div className="success-text"><FontAwesomeIcon icon={faCheckCircle} /> Passwords match</div>
                        )}
                        <ErrorMessage msg={errors.confirmPassword} />
                      </div>

                      <button type="submit" className="submit-btn" disabled={loading}>
                        {loading ? <><div className="spinner" /><span>Resetting password...</span></>
                          : <><FontAwesomeIcon icon={faCheckCircle} /><span>Reset Password</span></>}
                      </button>

                      <button type="button" className="resend-btn" onClick={resendCode} disabled={loading}>
                        <FontAwesomeIcon icon={faRotateRight} /> Generate new code
                      </button>
                    </form>
                  )}
                </>
              ) : (
                <div className="success-body">
                  <div className="avatar success"><FontAwesomeIcon icon={faCheckCircle} /></div>
                  <h3>Password Reset!</h3>
                  <p>Your password has been successfully reset for:</p>
                  <span className="success-email">{email}</span>
                  <p>You can now sign in with your new password.</p>
                  <button className="go-login-btn" onClick={() => navigate('/?openLogin=true')}><FontAwesomeIcon icon={faSignInAlt} /> Go to Login</button>
                </div>
              )}
            </div>
          </div>
        </div>

        <footer className="footer">
          <div className="footer-brand"><FontAwesomeIcon icon={faHospitalUser} /><span>TB Detection AI System</span></div>
          <div className="footer-text">AI-Powered Medical Imaging · Southern Province, Rwanda</div>
          <div className="footer-copyright">© {new Date().getFullYear()} All rights reserved</div>
        </footer>
      </body>
    </>
  );
};

export default ForgotPasswordPage;