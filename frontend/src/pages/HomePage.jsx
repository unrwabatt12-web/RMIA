import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Activity, Zap, Shield, BarChart3,
  ArrowRight, LogIn, UserPlus, CheckCircle, Menu, X,
} from 'lucide-react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faUser, faEnvelope, faLock, faUserMd, faUserPlus, faSignInAlt,
  faEye, faEyeSlash, faCheckCircle, faExclamationCircle,
  faShieldAlt, faCircle, faCheck, faTimes, faFileContract,
  faBriefcaseMedical, faPhone, faStethoscope,
  faLungs, faMicroscope, faChartLine, faClock,
  faKey, faPaperPlane, faRotateRight,
  faChevronDown, faSpinner, faBell, faEnvelopeOpenText, faSync,
  faTimesCircle, faHospitalUser, faHeartbeat, faUserCircle,
  faUserCheck, faArrowLeft,
} from '@fortawesome/free-solid-svg-icons';
import { authService } from '../services/authService';
import { apiService } from '../services/apiService';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import LanguageSwitcher from '../components/LanguageSwitcher';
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


/* ─── Register modal data ─────────────────────────────────────── */
const COUNTRIES = [
  { code: '+250', name: 'Rwanda',         flag: '🇷🇼', iso2: 'rw', dialCode: '250', localLength: 9 },
  { code: '+256', name: 'Uganda',         flag: '🇺🇬', iso2: 'ug', dialCode: '256', localLength: 9 },
  { code: '+254', name: 'Kenya',          flag: '🇰🇪', iso2: 'ke', dialCode: '254', localLength: 9 },
  { code: '+255', name: 'Tanzania',       flag: '🇹🇿', iso2: 'tz', dialCode: '255', localLength: 9 },
  { code: '+257', name: 'Burundi',        flag: '🇧🇮', iso2: 'bi', dialCode: '257', localLength: 8 },
  { code: '+243', name: 'DR Congo',       flag: '🇨🇩', iso2: 'cd', dialCode: '243', localLength: 9 },
  { code: '+211', name: 'South Sudan',    flag: '🇸🇸', iso2: 'ss', dialCode: '211', localLength: 9 },
  { code: '+1',   name: 'United States',  flag: '🇺🇸', iso2: 'us', dialCode: '1',   localLength: 10 },
  { code: '+44',  name: 'United Kingdom', flag: '🇬🇧', iso2: 'gb', dialCode: '44',  localLength: 10 },
  { code: '+91',  name: 'India',          flag: '🇮🇳', iso2: 'in', dialCode: '91',  localLength: 10 },
  { code: '+86',  name: 'China',          flag: '🇨🇳', iso2: 'cn', dialCode: '86',  localLength: 11 },
  { code: '+55',  name: 'Brazil',         flag: '🇧🇷', iso2: 'br', dialCode: '55',  localLength: 11 },
  { code: '+27',  name: 'South Africa',   flag: '🇿🇦', iso2: 'za', dialCode: '27',  localLength: 9 },
  { code: '+33',  name: 'France',         flag: '🇫🇷', iso2: 'fr', dialCode: '33',  localLength: 9 },
  { code: '+49',  name: 'Germany',        flag: '🇩🇪', iso2: 'de', dialCode: '49',  localLength: 11 },
  { code: '+61',  name: 'Australia',      flag: '🇦🇺', iso2: 'au', dialCode: '61',  localLength: 9 },
];

const REG_FEATURES = [
  { icon: faLungs,      titleKey: 'chestXrayAnalysis',      descKey: 'chestXrayAnalysisDesc' },
  { icon: faMicroscope, titleKey: 'rapidTriage', descKey: 'rapidTriageDesc' },
  { icon: faChartLine,  titleKey: 'clinicalDashboard',      descKey: 'clinicalDashboardDesc' },
  { icon: faShieldAlt,  titleKey: 'hipaaCompliant',         descKey: 'hipaaDesc' },
];

const PROFILE_FEATURES = [
  { icon: faLungs,      titleKey: 'chestXrayAnalysis',    descKey: 'chestXrayAnalysisDesc' },
  { icon: faMicroscope, titleKey: 'rapidTriage', descKey: 'rapidTriageDesc' },
  { icon: faChartLine,  titleKey: 'clinicalDashboard',      descKey: 'clinicalDashboardDesc' },
  { icon: faShieldAlt,  titleKey: 'hipaaCompliant',         descKey: 'hipaaDesc' },
];

const DEPARTMENTS = [
  { value: 'emergency',          labelKey: 'emergency' },
  { value: 'radiology',          labelKey: 'radiology' },
  { value: 'pulmonology',        labelKey: 'pulmonology' },
  { value: 'infectious_disease', labelKey: 'infectiousDisease' },
  { value: 'laboratory',         labelKey: 'laboratory' },
  { value: 'administration',     labelKey: 'administration' },
];

/* ─── Register Modal styles ───────────────────────────────────── */
const registerStyles = `
  @import url('https://fonts.googleapis.com/css2?family=Times+New+Roman&display=swap');

  .rm-input[type="password"]::-ms-reveal,
  .rm-input[type="password"]::-ms-clear,
  .rm-input[type="password"]::-webkit-contacts-auto-fill-button,
  .rm-input[type="password"]::-webkit-credentials-auto-fill-button,
  .rm-input[type="password"]::-webkit-clear-button,
  .rm-input[type="password"]::-webkit-password-toggle-button {
    display: none !important; visibility: hidden !important; pointer-events: none !important;
  }

  .rm-overlay {
    position: fixed; inset: 0;
    background: rgba(0,0,0,0.65);
    backdrop-filter: blur(6px);
    display: flex; align-items: center; justify-content: center;
    z-index: 9999;
    animation: rmFadeIn 0.25s ease;
    padding: 16px;
  }
  @keyframes rmFadeIn { from { opacity:0; } to { opacity:1; } }

  .rm-dialog {
    display: grid;
    grid-template-columns: 1fr 1.2fr;
    max-width: 1100px; width: 100%;
    background: #fff;
    border-radius: 24px;
    overflow: hidden;
    box-shadow: 0 32px 64px -12px rgba(0,0,0,0.35);
    max-height: 92vh;
    animation: rmSlideUp 0.3s ease;
    font-family: 'Times New Roman', Times, serif;
  }
  @keyframes rmSlideUp { from { opacity:0; transform:translateY(28px); } to { opacity:1; transform:translateY(0); } }

  @media(max-width:700px) {
    .rm-dialog { grid-template-columns: 1fr; max-height: 96vh; }
    .rm-brand { display: none !important; }
  }

  .rm-brand {
    background: linear-gradient(135deg, rgba(15,76,117,0.97) 0%, rgba(10,58,90,0.97) 50%, rgba(11,43,68,0.98) 100%);
    padding: 40px 32px;
    display: flex; flex-direction: column;
    position: relative; overflow: hidden;
  }
  .rm-brand::before {
    content: ''; position: absolute; inset: 0;
    background: url('https://images.unsplash.com/photo-1516549655169-df83a0774514?w=1920&q=80') center/cover no-repeat;
    opacity: 0.1; pointer-events: none;
  }
  .rm-brand-logo { display:flex; align-items:center; gap:10px; margin-bottom:28px; position:relative; z-index:2; }
  .rm-brand-icon { width:40px; height:40px; background:rgba(255,255,255,0.15); border-radius:11px;
    display:flex; align-items:center; justify-content:center; }
  .rm-brand-icon svg { font-size:18px; color:#48cae4; }
  .rm-brand-logo h2 { font-size:18px; font-weight:700; color:#fff; margin:0; }
  .rm-brand-logo p  { font-size:12px; color:rgba(255,255,255,0.75); margin:2px 0 0; }
  .rm-brand-title { margin-bottom:24px; position:relative; z-index:2; }
  .rm-brand-title h1 { font-size:32px; font-weight:800; color:#fff; line-height:1.3; margin:0 0 12px; }
  .rm-brand-title p  { font-size:14px; color:rgba(255,255,255,0.85); line-height:1.5; margin:0; }
  .rm-features { display:flex; flex-direction:column; gap:18px; position:relative; z-index:2; margin-top:20px; }
  .rm-feature  { display:flex; align-items:center; gap:12px; }
  .rm-ficon { width:34px; height:34px; background:rgba(255,255,255,0.12); border-radius:9px;
    display:flex; align-items:center; justify-content:center; }
  .rm-ficon svg { font-size:15px; color:#48cae4; }
  .rm-ftext h4 { font-size:14px; font-weight:600; color:#fff; margin:0 0 2px; }
  .rm-ftext p  { font-size:12px; color:rgba(255,255,255,0.75); margin:0; }

  .rm-form-panel {
    padding: 40px 36px;
    overflow-y: auto;
    max-height: 92vh;
    background: #fff;
    position: relative;
  }
  .rm-close-btn {
    position: absolute; top: 14px; right: 14px;
    background: #f1f5f9; border: none; width: 32px; height: 32px;
    border-radius: 50%; cursor: pointer; display: flex; align-items: center; justify-content: center;
    color: #64748b; font-size: 14px; transition: all 0.2s; z-index: 10;
  }
  .rm-close-btn:hover { background: #fee2e2; color: #ef4444; }

  .rm-header { text-align:center; margin-bottom:22px; }
  .rm-header h3 { font-size:28px; font-weight:700; color:#1e293b; margin:0 0 6px; }
  .rm-header p  { font-size:14px; color:#64748b; margin:0; }

  .rm-divider {
    font-size:12px; font-weight:700; text-transform:uppercase; letter-spacing:1px;
    color:#94a3b8; display:flex; align-items:center; gap:7px;
    margin:18px 0 14px; padding-bottom:7px; border-bottom:1px solid #e2e8f0;
  }
  .rm-divider svg { color:#0f4c75; font-size:10px; }

  .rm-group { margin-bottom:15px; }
  .rm-label { display:block; font-size:13px; font-weight:600; color:#334155; margin-bottom:5px; }
  .rm-label svg { margin-right:5px; font-size:10px; color:#0f4c75; }
  .rm-igroup { position:relative; }
  .rm-igroup > svg:first-child {
    position:absolute; left:11px; top:50%; transform:translateY(-50%);
    color:#94a3b8; font-size:12px; z-index:1;
  }
  .rm-input {
    width:100%; padding:10px 38px 10px 36px;
    border:1.8px solid #e2e8f0; border-radius:10px;
    font-size:14px; font-family:'Times New Roman', Times, serif;
    transition:all 0.2s; background:#f8fafc;
  }
  .rm-input:focus { outline:none; border-color:#0f4c75; background:#fff; box-shadow:0 0 0 3px rgba(15,76,117,0.1); }
  .rm-input.err { border-color:#ef4444; background:#fef2f2; }
  select.rm-input { appearance:none; cursor:pointer; }
  .rm-arrow { position:absolute; right:11px; top:50%; transform:translateY(-50%); color:#94a3b8; font-size:11px; pointer-events:none; }
  .rm-pwd-toggle {
    position:absolute; right:11px; top:50%; transform:translateY(-50%);
    background:none; border:none; cursor:pointer; color:#94a3b8; font-size:13px;
    z-index:2; padding:0; display:flex; align-items:center; width:22px; height:22px;
    transition:color 0.2s;
  }
  .rm-pwd-toggle:hover { color:#0f4c75; }

  .rm-two { display:grid; grid-template-columns:1fr 1fr; gap:14px; }
  @media(max-width:480px) { .rm-two { grid-template-columns:1fr; gap:0; } }

  .rm-err  { font-size:11px; color:#ef4444; display:flex; align-items:center; gap:4px; margin-top:4px; }
  .rm-hint { font-size:11px; color:#94a3b8; margin-top:3px; }
  .rm-ok   { font-size:11px; color:#10b981; display:flex; align-items:center; gap:4px; margin-top:3px; }

  .rm-strength { display:grid; grid-template-columns:1fr 1fr; gap:4px 10px; margin-top:7px; }
  .rm-req { font-size:11px; display:flex; align-items:center; gap:4px; color:#cbd5e1; }
  .rm-req.met { color:#10b981; }
  .rm-req svg { font-size:9px; }

  .rm-phone-wrap { display:flex; gap:8px; }
  .rm-country-sel { position:relative; flex-shrink:0; }
  .rm-country-btn {
    display:flex; align-items:center; gap:6px; height:42px; padding:0 12px;
    background:#f1f5f9; border:1.8px solid #e2e8f0; border-radius:10px;
    font-size:13px; font-weight:600; color:#475569; cursor:pointer; transition:all 0.2s;
  }
  .rm-country-btn:hover { background:#e2e8f0; }
  .rm-flag {  }
  .rm-ccode { font-family:monospace; font-size:13px; }
  .rm-cdrop {
    position:absolute; top:100%; left:0; margin-top:4px;
    background:#fff; border:1px solid #e2e8f0; border-radius:12px;
    box-shadow:0 10px 24px rgba(0,0,0,0.1); z-index:200;
    max-height:260px; overflow-y:auto; min-width:210px;
  }
  .rm-copt { display:flex; align-items:center; gap:8px; padding:9px 12px; cursor:pointer; transition:background 0.15s; border-bottom:1px solid #f1f5f9; font-size:13px; }
  .rm-copt:hover { background:#f8fafc; }
  .rm-copt.sel { background:#e0f2fe; }
  .rm-copt .cn { flex:1; color:#1e293b; }
  .rm-copt .cc { font-family:monospace; font-size:11px; color:#64748b; }
  .rm-phone-input {
    flex:1; padding:10px 12px; border:1.8px solid #e2e8f0; border-radius:10px;
    font-size:14px; font-family:'Times New Roman', Times, serif;
    transition:all 0.2s; background:#f8fafc;
  }
  .rm-phone-input:focus { outline:none; border-color:#0f4c75; background:#fff; box-shadow:0 0 0 3px rgba(15,76,117,0.1); }
  .rm-phone-input.err { border-color:#ef4444; background:#fef2f2; }

  .rm-terms {
    display:flex; align-items:flex-start; gap:9px;
    background:#f8fafc; border:1.8px solid #e2e8f0; border-radius:10px;
    padding:11px 13px; transition:all 0.2s; cursor:pointer; margin:8px 0 4px;
  }
  .rm-terms.chk { border-color:#0f4c75; background:rgba(15,76,117,0.04); }
  .rm-terms.err2 { border-color:#ef4444; background:#fef2f2; }
  .rm-terms input[type="checkbox"] { width:15px; height:15px; margin-top:1px; accent-color:#0f4c75; cursor:pointer; flex-shrink:0; }
  .rm-terms span { font-size:13px; color:#475569; line-height:1.5; }
  .rm-tlink { background:none; border:none; padding:0; font-family:inherit; font-size:13px; color:#0f4c75; font-weight:600; cursor:pointer; text-decoration:underline; }
  .rm-tlink:hover { color:#0a3a5a; }

  .rm-submit {
    width:100%; padding:11px; margin-top:12px;
    background:linear-gradient(135deg,#0f4c75 0%,#0a3a5a 100%);
    color:#fff; border:none; border-radius:10px;
    font-size:15px; font-weight:600; cursor:pointer;
    display:flex; align-items:center; justify-content:center; gap:7px;
    font-family:'Times New Roman', Times, serif; transition:all 0.2s;
  }
  .rm-submit:hover:not(:disabled) { transform:translateY(-1px); box-shadow:0 5px 14px rgba(15,76,117,0.3); }
  .rm-submit:disabled { opacity:0.6; cursor:not-allowed; }
  .rm-spin { width:14px; height:14px; border:2px solid rgba(255,255,255,0.3); border-top-color:#fff; border-radius:50%; animation:rmSpin 0.6s linear infinite; }
  @keyframes rmSpin { to { transform:rotate(360deg); } }

  .rm-signin { text-align:center; margin-top:16px; padding-top:14px; border-top:1px solid #e2e8f0; font-size:13px; color:#64748b; }
  .rm-signin a, .rm-signin button { color:#0f4c75; text-decoration:none; font-weight:600; display:inline-flex; align-items:center; gap:4px; background:none; border:none; cursor:pointer; font-size:13px; font-family:inherit; padding:0; }
  .rm-signin a:hover, .rm-signin button:hover { text-decoration:underline; }

  .rm-mini-overlay {
    position:fixed; inset:0; background:rgba(0,0,0,0.5); backdrop-filter:blur(3px);
    display:flex; align-items:center; justify-content:center; z-index:10001; padding:16px;
  }
  .rm-mini { background:#fff; border-radius:18px; max-width:480px; width:100%; max-height:80vh; overflow:hidden; box-shadow:0 20px 40px rgba(0,0,0,0.25); }
  .rm-mini-head { display:flex; align-items:center; justify-content:space-between; padding:14px 18px; border-bottom:1px solid #e2e8f0; background:#f8fafc; }
  .rm-mini-head h3 { font-size:16px; font-weight:700; color:#1e293b; display:flex; align-items:center; gap:7px; margin:0; }
  .rm-mini-head h3 svg { color:#0f4c75; }
  .rm-mini-body { padding:18px; overflow-y:auto; max-height:58vh; font-size:13px; color:#475569; line-height:1.6; }
  .rm-mini-body h4 { font-size:14px; font-weight:700; color:#1e293b; margin:14px 0 6px; }
  .rm-mini-body h4:first-child { margin-top:0; }
  .rm-mini-body ul { margin:6px 0 10px 18px; }
  .rm-mini-foot { padding:12px 18px; border-top:1px solid #e2e8f0; display:flex; justify-content:flex-end; }
  .rm-mini-foot button { background:linear-gradient(135deg,#0f4c75,#0a3a5a); border:none; padding:7px 18px; border-radius:28px; color:#fff; font-size:13px; font-weight:600; cursor:pointer; display:flex; align-items:center; gap:5px; }

  @keyframes rmStepPulse {
    0%, 100% { box-shadow: 0 0 0 0 rgba(15, 76, 117, 0.4); }
    50% { box-shadow: 0 0 0 7px rgba(15, 76, 117, 0); }
  }
  
  @keyframes rmPulse {
    0%, 100% { transform: scale(1); box-shadow: 0 0 0 0 rgba(15, 76, 117, 0.4); }
    50% { transform: scale(1.05); box-shadow: 0 0 0 14px rgba(15, 76, 117, 0); }
  }
`;

/* ─── Complete Profile Modal styles ─────────────────────────────── */
const completeProfileStyles = `
  @import url('https://fonts.googleapis.com/css2?family=Times+New+Roman&display=swap');

  .cp-input[type="password"]::-ms-reveal,
  .cp-input[type="password"]::-ms-clear,
  .cp-input[type="password"]::-webkit-password-toggle-button {
    display: none !important;
    visibility: hidden !important;
    pointer-events: none !important;
  }

  .cp-overlay {
    position: fixed; inset: 0;
    background: rgba(0,0,0,0.65);
    backdrop-filter: blur(6px);
    display: flex; align-items: center; justify-content: center;
    z-index: 9999;
    animation: cpFadeIn 0.25s ease;
    padding: 16px;
  }
  @keyframes cpFadeIn { from { opacity:0; } to { opacity:1; } }

  .cp-dialog {
    display: grid;
    grid-template-columns: 1fr 1fr;
    max-width: 880px; width: 100%;
    background: #fff;
    border-radius: 24px;
    overflow: hidden;
    box-shadow: 0 32px 64px -12px rgba(0,0,0,0.35);
    max-height: 92vh;
    animation: cpSlideUp 0.3s ease;
    font-family: 'Times New Roman', Times, serif;
  }
  @keyframes cpSlideUp { from { opacity:0; transform:translateY(28px); } to { opacity:1; transform:translateY(0); } }

  @media(max-width:640px) {
    .cp-dialog { grid-template-columns: 1fr; max-width: 420px; }
    .cp-brand { display: none !important; }
  }

  .cp-brand {
    background: linear-gradient(135deg, rgba(15,76,117,0.97) 0%, rgba(10,58,90,0.97) 50%, rgba(11,43,68,0.98) 100%);
    padding: 34px 28px;
    display: flex; flex-direction: column;
    position: relative; overflow: hidden;
  }
  .cp-brand::before {
    content: ''; position: absolute; inset: 0;
    background: url('https://images.unsplash.com/photo-1516549655169-df83a0774514?w=1920&q=80') center/cover no-repeat;
    opacity: 0.1; pointer-events: none;
  }
  .cp-brand-logo { display:flex; align-items:center; gap:10px; margin-bottom:28px; position:relative; z-index:2; }
  .cp-brand-icon { width:42px; height:42px; background:rgba(255,255,255,0.15); border-radius:12px;
    display:flex; align-items:center; justify-content:center; }
  .cp-brand-icon svg { font-size:19px; color:#48cae4; }
  .cp-brand-logo h2 { font-size:18px; font-weight:700; color:#fff; margin:0; }
  .cp-brand-logo p  { font-size:12px; color:rgba(255,255,255,0.8); margin:2px 0 0; }
  .cp-brand-title { margin-bottom:26px; position:relative; z-index:2; }
  .cp-brand-title h1 { font-size:28px; font-weight:800; color:#fff; line-height:1.3; margin:0 0 12px; }
  .cp-brand-title p  { font-size:13px; color:rgba(255,255,255,0.9); line-height:1.5; margin:0; }
  .cp-features { display:flex; flex-direction:column; gap:16px; position:relative; z-index:2; margin-top:20px; }
  .cp-feature  { display:flex; align-items:center; gap:12px; }
  .cp-ficon { width:35px; height:35px; background:rgba(255,255,255,0.12); border-radius:9px;
    display:flex; align-items:center; justify-content:center; }
  .cp-ficon svg { font-size:16px; color:#48cae4; }
  .cp-ftext h4 { font-size:14px; font-weight:600; color:#fff; margin:0 0 3px; }
  .cp-ftext p  { font-size:12px; color:rgba(255,255,255,0.8); margin:0; }

  .cp-form-panel {
    padding: 34px 30px;
    background: #fff;
    overflow-y: auto;
    position: relative;
  }
  .cp-close-btn {
    position: absolute; top: 14px; right: 14px;
    background: #f1f5f9; border: none; width: 32px; height: 32px;
    border-radius: 50%; cursor: pointer; display: flex; align-items: center; justify-content: center;
    color: #64748b; font-size: 14px; transition: all 0.2s; z-index: 10;
  }
  .cp-close-btn:hover { background: #fee2e2; color: #ef4444; }

  .cp-header { text-align:center; margin-bottom:26px; }
  .cp-header h3 { font-size:23px; font-weight:700; color:#1e293b; margin:0 0 6px; }
  .cp-header p  { font-size:12.5px; color:#64748b; margin:0; }
  .cp-avatar {
    width:64px; height:64px; border-radius:50%;
    background:linear-gradient(135deg, #ede9fe, #ddd6fe);
    color:#0f4c75;
    display:flex; align-items:center; justify-content:center;
    margin:0 auto 14px; font-size:24px;
  }

  .cp-progress-section { margin-bottom:24px; }
  .cp-progress-label { display:flex; justify-content:space-between; font-size:11px; color:#94a3b8; margin-bottom:6px; }
  .cp-progress-track { height:5px; background:#e2e8f0; border-radius:3px; overflow:hidden; }
  .cp-progress-fill { height:100%; background:linear-gradient(90deg, #0f4c75, #0a3a5a); border-radius:3px; transition:width 0.4s ease; }

  .cp-group { margin-bottom:18px; }
  .cp-label { display:block; font-size:12px; font-weight:600; color:#334155; margin-bottom:7px; }
  .cp-label svg { margin-right:5px; font-size:11px; color:#0f4c75; }
  .cp-igroup { position:relative; }
  .cp-igroup > svg:first-child {
    position:absolute; left:12px; top:50%; transform:translateY(-50%);
    color:#94a3b8; font-size:13px; z-index:1;
  }
  .cp-input {
    width:100%; padding:11px 14px 11px 40px;
    border:1.8px solid #e2e8f0; border-radius:11px;
    font-size:13px; font-family:'Times New Roman', Times, serif;
    transition:all 0.2s; background:#f8fafc;
  }
  .cp-input:focus { outline:none; border-color:#0f4c75; background:#fff; box-shadow:0 0 0 3px rgba(15,76,117,0.1); }
  .cp-input.error { border-color:#ef4444; background:#fef2f2; }
  .cp-error { font-size:10px; color:#ef4444; display:flex; align-items:center; gap:4px; margin-top:5px; }
  .cp-hint { font-size:10px; color:#94a3b8; margin-top:4px; }

  .cp-phone-wrapper { display:flex; align-items:center; gap:10px; }
  .cp-country-selector { position:relative; flex-shrink:0; }
  .cp-country-btn {
    display:flex; align-items:center; gap:8px; height:44px; padding:0 14px;
    background:#f1f5f9; border:1.8px solid #e2e8f0; border-radius:11px;
    font-size:13px; font-weight:600; color:#475569; cursor:pointer; transition:all 0.2s;
  }
  .cp-country-btn:hover { background:#e2e8f0; border-color:#cbd5e1; }
  .cp-country-flag {  }
  .cp-country-code { font-family:monospace; font-size:13px; }
  .cp-country-dropdown {
    position:absolute; top:100%; left:0; margin-top:4px;
    background:#fff; border:1px solid #e2e8f0; border-radius:12px;
    box-shadow:0 10px 25px -5px rgba(0,0,0,0.1); z-index:100;
    max-height:300px; overflow-y:auto; min-width:220px;
  }
  .cp-country-option {
    display:flex; align-items:center; gap:10px; padding:10px 14px;
    cursor:pointer; transition:background 0.2s; border-bottom:1px solid #f1f5f9;
  }
  .cp-country-option:hover { background:#f8fafc; }
  .cp-country-option.selected { background:#e0f2fe; }
  .cp-country-option .flag {  }
  .cp-country-option .name { flex:1; font-size:13px; color:#1e293b; }
  .cp-country-option .code { font-family:monospace; font-size:12px; color:#64748b; }
  .cp-phone-input {
    flex:1; padding:11px 14px; border:1.8px solid #e2e8f0; border-radius:11px;
    font-size:13px; font-family:'Times New Roman', Times, serif;
    transition:all 0.2s; background:#f8fafc;
  }
  .cp-phone-input:focus { outline:none; border-color:#0f4c75; background:#fff; box-shadow:0 0 0 3px rgba(15,76,117,0.1); }
  .cp-phone-input.error { border-color:#ef4444; background:#fef2f2; }

  .cp-terms-box {
    display:flex; align-items:flex-start; gap:10px;
    background:#f8fafc; border:1.8px solid #e2e8f0; border-radius:11px;
    padding:12px 14px; transition:all 0.2s;
  }
  .cp-terms-box.checked { border-color:#0f4c75; background:rgba(15,76,117,0.04); }
  .cp-terms-box.error { border-color:#ef4444; background:#fef2f2; }
  .cp-terms-box input[type="checkbox"] { width:16px; height:16px; margin-top:1px; accent-color:#0f4c75; cursor:pointer; flex-shrink:0; }
  .cp-terms-box span { font-size:12px; color:#475569; line-height:1.5; }
  .cp-terms-link {
    background:none; border:none; padding:0; font-family:inherit;
    font-size:12px; color:#0f4c75; font-weight:600; cursor:pointer;
    text-decoration:underline; text-underline-offset:2px;
  }
  .cp-terms-link:hover { color:#0a3a5a; }

  .cp-submit {
    width:100%; padding:12px; margin-top:6px;
    background:linear-gradient(135deg, #0f4c75 0%, #0a3a5a 100%);
    color:#fff; border:none; border-radius:11px; font-size:14px; font-weight:600;
    cursor:pointer; display:flex; align-items:center; justify-content:center; gap:8px;
    font-family:'Times New Roman', Times, serif; transition:all 0.2s;
  }
  .cp-submit:hover:not(:disabled) { transform:translateY(-1px); box-shadow:0 5px 14px rgba(15,76,117,0.3); }
  .cp-submit:disabled { opacity:0.6; cursor:not-allowed; }
  .cp-spin { width:15px; height:15px; border:2px solid rgba(255,255,255,0.3); border-top-color:#fff; border-radius:50%; animation:cpSpin 0.6s linear infinite; }
  @keyframes cpSpin { to { transform:rotate(360deg); } }

  @media (max-width: 800px) {
    .cp-phone-wrapper { flex-direction: column; align-items: stretch; }
    .cp-country-selector { width: 100%; }
    .cp-country-btn { width: 100%; justify-content: space-between; }
    .cp-country-dropdown { width: 100%; }
  }
`;

/* ─── CompleteProfileModal component ──────────────────────────── */
const CompleteProfileModal = ({ onClose, onComplete }) => {
  const toast = useToast();
  const { user, updateUser, getRoleRoute } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();

  const [selectedCountry, setSelectedCountry] = useState(COUNTRIES[0]);
  const [showCountryDropdown, setShowCountryDropdown] = useState(false);
  const [phone, setPhone] = useState('');
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [agreePrivacy, setAgreePrivacy] = useState(false);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [showTerms, setShowTerms] = useState(false);
  const [showPrivacy, setShowPrivacy] = useState(false);

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (showCountryDropdown && !event.target.closest('.cp-country-selector')) {
        setShowCountryDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showCountryDropdown]);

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
      e.phone = t('phoneRequired');
    } else if (digits.length !== selectedCountry.localLength) {
      e.phone = `${t('enter')} ${selectedCountry.localLength}-${t('digitMobileNumber')} ${selectedCountry.name}`;
    } else {
      if (selectedCountry.code === '+250') {
        if (!['78', '79', '72', '73'].includes(digits.slice(0, 2))) {
          e.phone = t('mustStartWith');
        }
      }
    }
    if (!agreeTerms) e.agreeTerms = t('acceptTermsRequired');
    if (!agreePrivacy) e.agreePrivacy = t('acceptPrivacyRequired');
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const completedSteps = [
    phone && phone.length === selectedCountry.localLength,
    agreeTerms,
    agreePrivacy,
  ].filter(Boolean).length;
  const progress = Math.round((completedSteps / 3) * 100);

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
        toast.success(t('profileCompleteMessage'));
        onClose();
        if (onComplete) onComplete();
        navigate(getRoleRoute(user?.role));
      } else {
        toast.error(response.error || t('profileCompleteFailed'));
      }
    } catch (err) {
      toast.error(err.error || err.message || t('profileCompleteFailed'));
    } finally {
      setLoading(false);
    }
  };

  const ErrorMessage = ({ msg }) => msg ? (
    <div className="cp-error"><FontAwesomeIcon icon={faExclamationCircle} />{msg}</div>
  ) : null;

  return (
    <div className="cp-overlay" onClick={onClose}>
      <style>{completeProfileStyles}</style>
      <div className="cp-dialog" onClick={e => e.stopPropagation()}>
        <div className="cp-brand">
          <div className="cp-brand-logo">
            <div className="cp-brand-icon"><FontAwesomeIcon icon={faStethoscope} /></div>
            <div><h2>{t('appName')}</h2><p>{t('medicalImagingSystem')}</p></div>
          </div>
          <div className="cp-brand-title">
            <h1><span style={{ color: '#48cae4' }}>{t('almost')}</span><br />{t('there')}!</h1>
            <p>{t('completeProfileSubtitle')}</p>
          </div>
          <div className="cp-features">
            {PROFILE_FEATURES.map((feature, idx) => (
              <div className="cp-feature" key={idx}>
                <div className="cp-ficon"><FontAwesomeIcon icon={feature.icon} /></div>
                <div className="cp-ftext"><h4>{t(feature.titleKey)}</h4><p>{t(feature.descKey)}</p></div>
              </div>
            ))}
          </div>
        </div>

        <div className="cp-form-panel">
          <button className="cp-close-btn" onClick={onClose}><FontAwesomeIcon icon={faTimes} /></button>

          <div className="cp-header">
            <div className="cp-avatar"><FontAwesomeIcon icon={faUserCheck} /></div>
            <h3>{t('welcome')}, {user?.name?.split(' ')[0] || t('there')}!</h3>
            <p>{t('profileCompletionSubtitle')}</p>
          </div>

          <div className="cp-progress-section">
            <div className="cp-progress-label">
              <span>{t('profileCompletionTitle')}</span>
              <span style={{ fontWeight: 600, color: progress === 100 ? '#10b981' : '#0f4c75' }}>{progress}%</span>
            </div>
            <div className="cp-progress-track">
              <div className="cp-progress-fill" style={{ width: `${progress}%` }} />
            </div>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="cp-group">
              <label className="cp-label"><FontAwesomeIcon icon={faPhone} /> {t('phoneNumber')} *</label>
              <div className="cp-phone-wrapper">
                <div className="cp-country-selector">
                  <button type="button" className="cp-country-btn" onClick={() => setShowCountryDropdown(!showCountryDropdown)}>
                    <FlagImg iso2={selectedCountry.iso2} size={22} />
                    <span className="cp-country-code">{selectedCountry.code}</span>
                    <FontAwesomeIcon icon={faChevronDown} style={{ fontSize: '10px', color: '#94a3b8' }} />
                  </button>
                  {showCountryDropdown && (
                    <div className="cp-country-dropdown">
                      {COUNTRIES.map(country => (
                        <div
                          key={country.code}
                          className={`cp-country-option ${selectedCountry.code === country.code ? 'selected' : ''}`}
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
                  className={`cp-phone-input ${errors.phone ? 'error' : ''}`}
                  value={formatPhoneDisplay(phone)}
                  onChange={handlePhoneChange}
                  placeholder={`${selectedCountry.localLength}-${t('digitNumber')}`}
                  autoComplete="tel"
                />
              </div>
              <div className="cp-hint">
                {selectedCountry.code === '+250' 
                  ? t('rwandaMobileHint')
                  : `${t('enter')} ${selectedCountry.localLength} ${t('digitsFor')} ${selectedCountry.name}`}
              </div>
              <ErrorMessage msg={errors.phone} />
            </div>

            <div className="cp-group">
              <label className="cp-label"><FontAwesomeIcon icon={faFileContract} /> {t('termsAndConditions')} *</label>
              <div className={`cp-terms-box ${agreeTerms ? 'checked' : ''} ${errors.agreeTerms ? 'error' : ''}`}>
                <input 
                  type="checkbox" 
                  checked={agreeTerms} 
                  onChange={(e) => {
                    setAgreeTerms(e.target.checked);
                    if (errors.agreeTerms) setErrors(prev => ({ ...prev, agreeTerms: '' }));
                  }}
                />
                <span>
                  {t('iAgreeToThe')}{' '}
                  <button type="button" className="cp-terms-link" onClick={(e) => { e.preventDefault(); setShowTerms(true); }}>
                    {t('termsAndConditions')}
                  </button>
                </span>
              </div>
              <ErrorMessage msg={errors.agreeTerms} />
            </div>

            <div className="cp-group">
              <label className="cp-label"><FontAwesomeIcon icon={faShieldAlt} /> {t('privacyPolicy')} *</label>
              <div className={`cp-terms-box ${agreePrivacy ? 'checked' : ''} ${errors.agreePrivacy ? 'error' : ''}`}>
                <input 
                  type="checkbox" 
                  checked={agreePrivacy} 
                  onChange={(e) => {
                    setAgreePrivacy(e.target.checked);
                    if (errors.agreePrivacy) setErrors(prev => ({ ...prev, agreePrivacy: '' }));
                  }}
                />
                <span>
                  {t('iHaveReadAndAccept')}{' '}
                  <button type="button" className="cp-terms-link" onClick={(e) => { e.preventDefault(); setShowPrivacy(true); }}>
                    {t('privacyPolicy')}
                  </button>
                </span>
              </div>
              <ErrorMessage msg={errors.agreePrivacy} />
            </div>

            <button type="submit" className="cp-submit" disabled={loading}>
              {loading ? <><div className="cp-spin" /><span>{t('activatingAccount')}</span></>
                : <><FontAwesomeIcon icon={faCheckCircle} /><span>{t('completeAndEnterPlatform')}</span></>}
            </button>
          </form>
        </div>
      </div>

      {showTerms && (
        <div className="rm-mini-overlay" onClick={() => setShowTerms(false)}>
          <div className="rm-mini" onClick={e => e.stopPropagation()}>
            <div className="rm-mini-head">
              <h3><FontAwesomeIcon icon={faFileContract} /> {t('termsAndConditions')}</h3>
              <button className="rm-close-btn" style={{position:'static'}} onClick={() => setShowTerms(false)}><FontAwesomeIcon icon={faTimes} /></button>
            </div>
            <div className="rm-mini-body">
              <h4>1. {t('acceptanceOfTerms')}</h4>
              <p>{t('acceptanceOfTermsDesc')}</p>
              <h4>2. {t('medicalDisclaimer')}</h4>
              <p>{t('medicalDisclaimerDesc')}</p>
              <h4>3. {t('userResponsibilities')}</h4>
              <ul><li>{t('maintainConfidentiality')}</li><li>{t('useForAuthorisedPurposes')}</li></ul>
              <h4>4. {t('limitationOfLiability')}</h4>
              <p>{t('limitationOfLiabilityDesc')}</p>
            </div>
            <div className="rm-mini-foot"><button onClick={() => setShowTerms(false)}><FontAwesomeIcon icon={faCheck} /> {t('close')}</button></div>
          </div>
        </div>
      )}

      {showPrivacy && (
        <div className="rm-mini-overlay" onClick={() => setShowPrivacy(false)}>
          <div className="rm-mini" onClick={e => e.stopPropagation()}>
            <div className="rm-mini-head">
              <h3><FontAwesomeIcon icon={faShieldAlt} /> {t('privacyPolicy')}</h3>
              <button className="rm-close-btn" style={{position:'static'}} onClick={() => setShowPrivacy(false)}><FontAwesomeIcon icon={faTimes} /></button>
            </div>
            <div className="rm-mini-body">
              <h4>1. {t('informationWeCollect')}</h4>
              <ul><li>{t('dataAccountInfo')}</li><li>{t('dataMedicalImages')}</li></ul>
              <h4>2. {t('howWeUseYourInformation')}</h4>
              <ul><li>{t('provideTbDetection')}</li><li>{t('improveAiModel')}</li></ul>
              <h4>3. {t('dataSecurity')}</h4>
              <p>{t('securityNote')}</p>
              <h4>4. {t('contact')}</h4>
              <p>{t('privacyContact')}</p>
            </div>
            <div className="rm-mini-foot"><button onClick={() => setShowPrivacy(false)}><FontAwesomeIcon icon={faCheck} /> {t('close')}</button></div>
          </div>
        </div>
      )}
    </div>
  );
};

/* ─── ForgotPasswordModal styles ─────────────────────────────── */
const forgotModalStyles = `
  @import url('https://fonts.googleapis.com/css2?family=Times+New+Roman&display=swap');

  .fm-overlay {
    position:fixed; inset:0; background:rgba(0,0,0,0.65);
    backdrop-filter:blur(6px);
    display:flex; align-items:center; justify-content:center;
    z-index:9999; animation:fmFadeIn 0.25s ease; padding:16px;
  }
  @keyframes fmFadeIn { from{opacity:0} to{opacity:1} }

  .fm-dialog {
    display:grid; grid-template-columns:1fr 1fr;
    max-width:880px; width:100%;
    background:#fff; border-radius:24px; overflow:hidden;
    box-shadow:0 32px 64px -12px rgba(0,0,0,0.35);
    max-height:92vh; animation:fmSlideUp 0.3s ease;
    font-family:'Times New Roman', Times, serif;
  }
  @keyframes fmSlideUp { from{opacity:0;transform:translateY(28px)} to{opacity:1;transform:translateY(0)} }
  @media(max-width:640px){
    .fm-dialog { grid-template-columns:1fr; }
    .fm-brand { display:none !important; }
  }

  .fm-brand {
    background:linear-gradient(135deg,rgba(15,76,117,0.95) 0%,rgba(10,58,90,0.96) 50%,rgba(11,43,68,0.97) 100%);
    padding:34px 28px; display:flex; flex-direction:column; position:relative; overflow:hidden;
  }
  .fm-brand::before {
    content:''; position:absolute; inset:0;
    background:url('https://images.unsplash.com/photo-1516549655169-df83a0774514?w=1920&q=80') center/cover no-repeat;
    opacity:0.12; pointer-events:none; z-index:0;
  }
  .fm-brand::after {
    content:''; position:absolute; top:-30%; right:-20%; width:240px; height:240px;
    background:radial-gradient(circle,rgba(72,202,228,0.12) 0%,transparent 70%);
    border-radius:50%; pointer-events:none; z-index:1;
  }
  .fm-brand-logo { display:flex; align-items:center; gap:10px; margin-bottom:32px; position:relative; z-index:2; }
  .fm-brand-icon { width:42px; height:42px; background:rgba(255,255,255,0.15); border-radius:12px; display:flex; align-items:center; justify-content:center; backdrop-filter:blur(5px); }
  .fm-brand-icon svg { font-size:19px; color:#48cae4; }
  .fm-brand-logo h2 { font-size:18px; font-weight:700; color:#fff; margin:0; }
  .fm-brand-logo p  { font-size:12px; color:rgba(255,255,255,0.8); margin-top:2px; }
  .fm-brand-title { margin-bottom:26px; position:relative; z-index:2; }
  .fm-brand-title h1 { font-size:28px; font-weight:800; color:#fff; line-height:1.3; margin:0 0 10px; }
  .fm-brand-title p  { font-size:13px; color:rgba(255,255,255,0.9); line-height:1.5; margin:0; }
  .fm-features { display:flex; flex-direction:column; gap:16px; margin-top:20px; position:relative; z-index:2; }
  .fm-feature  { display:flex; align-items:center; gap:12px; }
  .fm-ficon { width:35px; height:35px; background:rgba(255,255,255,0.12); border-radius:9px; display:flex; align-items:center; justify-content:center; backdrop-filter:blur(4px); }
  .fm-ficon svg { font-size:16px; color:#48cae4; }
  .fm-ftext h4 { font-size:14px; font-weight:600; color:#fff; margin:0 0 3px; }
  .fm-ftext p  { font-size:12px; color:rgba(255,255,255,0.8); margin:0; }

  .fm-form-panel {
    padding:34px 30px; background:#fff; overflow-y:auto; position:relative; max-height:92vh;
  }
  .fm-close-btn {
    position:absolute; top:14px; right:14px;
    background:#f1f5f9; border:none; width:32px; height:32px;
    border-radius:50%; cursor:pointer; display:flex; align-items:center; justify-content:center;
    color:#64748b; font-size:14px; transition:all 0.2s; z-index:10;
  }
  .fm-close-btn:hover { background:#fee2e2; color:#ef4444; }

  .fm-steps { display:flex; align-items:center; margin-bottom:28px; }
  .fm-step-item { display:flex; flex-direction:column; align-items:center; gap:6px; flex:1; }
  .fm-step-circle {
    width:36px; height:36px; border-radius:50%; display:flex; align-items:center; justify-content:center;
    font-size:14px; font-weight:700; border:2px solid #e2e8f0; background:#fff; color:#94a3b8; transition:all 0.3s;
  }
  .fm-step-circle.done  { background:#10b981; border-color:#10b981; color:#fff; }
  .fm-step-circle.active{ background:#0f4c75; border-color:#0f4c75; color:#fff; box-shadow:0 0 0 4px rgba(15,76,117,0.15); }
  .fm-step-label { font-size:11px; font-weight:600; color:#94a3b8; }
  .fm-step-label.active { color:#0f4c75; }
  .fm-step-label.done   { color:#10b981; }
  .fm-step-line { flex:1; height:2px; background:#e2e8f0; margin-bottom:18px; }
  .fm-step-line.done { background:#10b981; }

  .fm-avatar { width:64px; height:64px; border-radius:50%; display:flex; align-items:center; justify-content:center; margin:0 auto 14px; font-size:24px; }
  .fm-avatar.step1   { background:linear-gradient(135deg,#e0f2fe,#bae6fd); color:#0f4c75; }
  .fm-avatar.step2   { background:linear-gradient(135deg,#fef9c3,#fde68a); color:#d97706; }
  .fm-avatar.success { background:linear-gradient(135deg,#dcfce7,#bbf7d0); color:#10b981; }

  .fm-header { text-align:center; margin-bottom:26px; }
  .fm-header h3 { font-size:26px; font-weight:700; color:#1e293b; margin:0 0 6px; }
  .fm-header p  { font-size:14px; color:#64748b; margin:0; }

  .fm-group { margin-bottom:18px; }
  .fm-label { display:block; font-size:13px; font-weight:600; color:#334155; margin-bottom:7px; }
  .fm-label svg { margin-right:5px; font-size:11px; color:#0f4c75; }
  .fm-igroup { position:relative; }
  .fm-igroup > svg:first-child { position:absolute; left:12px; top:50%; transform:translateY(-50%); color:#94a3b8; font-size:13px; }
  .fm-input {
    width:100%; padding:11px 14px 11px 40px;
    border:1.8px solid #e2e8f0; border-radius:11px;
    font-size:14px; font-family:'Times New Roman', Times, serif;
    transition:all 0.2s; background:#f8fafc;
  }
  .fm-input:focus { outline:none; border-color:#0f4c75; background:#fff; box-shadow:0 0 0 3px rgba(15,76,117,0.1); }
  .fm-input.fm-err { border-color:#ef4444; background:#fef2f2; }
  .fm-input.fm-code { text-align:center; font-size:24px; letter-spacing:8px; font-weight:700; padding-left:12px; }
  .fm-pwd-toggle {
    position:absolute; right:12px; top:50%; transform:translateY(-50%);
    background:none; border:none; cursor:pointer; color:#94a3b8; font-size:13px; transition:color 0.2s;
  }
  .fm-pwd-toggle:hover { color:#0f4c75; }
  .fm-err-msg { font-size:11px; color:#ef4444; display:flex; align-items:center; gap:4px; margin-top:5px; }
  .fm-ok-msg  { font-size:11px; color:#10b981; display:flex; align-items:center; gap:4px; margin-top:4px; }

  .fm-info-banner {
    background:rgba(15,76,117,0.08); border-radius:11px; padding:12px 14px; margin-bottom:18px;
    display:flex; align-items:flex-start; gap:10px; font-size:13px; color:#0f4c75; line-height:1.5;
  }
  .fm-info-banner svg { flex-shrink:0; margin-top:1px; }
  .fm-code-display {
    background:linear-gradient(135deg,#ecfdf5,#d1fae5); border:1.5px solid #6ee7b7;
    border-radius:12px; padding:14px 18px; margin-bottom:18px; text-align:center;
  }
  .fm-code-label { font-size:12px; font-weight:700; color:#047857; text-transform:uppercase; letter-spacing:0.08em; margin-bottom:6px; }
  .fm-code-value { font-family:monospace; font-size:38px; font-weight:800; color:#065f46; letter-spacing:16px; line-height:1; margin-bottom:6px; }
  .fm-code-hint  { font-size:12px; color:#059669; }

  .fm-submit {
    width:100%; padding:12px; background:linear-gradient(135deg,#0f4c75 0%,#0a3a5a 100%);
    color:#fff; border:none; border-radius:11px; font-size:15px; font-weight:600;
    cursor:pointer; transition:all 0.2s; display:flex; align-items:center; justify-content:center; gap:8px;
    font-family:'Times New Roman', Times, serif; margin-bottom:12px;
  }
  .fm-submit:hover:not(:disabled) { transform:translateY(-1px); box-shadow:0 5px 14px rgba(15,76,117,0.3); }
  .fm-submit:disabled { opacity:0.6; cursor:not-allowed; }
  .fm-resend {
    width:100%; padding:11px; background:#fff; border:1.5px solid #e2e8f0; border-radius:11px;
    color:#64748b; font-size:14px; font-weight:500; cursor:pointer;
    display:flex; align-items:center; justify-content:center; gap:7px; transition:all 0.2s;
    font-family:'Times New Roman', Times, serif;
  }
  .fm-resend:hover:not(:disabled) { background:#f8fafc; border-color:#cbd5e1; color:#334155; }
  .fm-resend:disabled { opacity:0.5; cursor:not-allowed; }
  .fm-spin { width:15px; height:15px; border:2px solid rgba(255,255,255,0.3); border-top-color:#fff; border-radius:50%; animation:fmSpin 0.6s linear infinite; }
  @keyframes fmSpin { to{transform:rotate(360deg)} }

  .fm-meta { text-align:center; margin-top:20px; padding-top:16px; border-top:1px solid #e2e8f0; font-size:13px; color:#64748b; }
  .fm-meta-btn { background:none; border:none; padding:0; font-family:inherit; font-size:13px; font-weight:600; color:#0f4c75; cursor:pointer; display:inline-flex; align-items:center; gap:5px; }
  .fm-meta-btn:hover { text-decoration:underline; }

  .fm-success-body { text-align:center; padding:8px 0; }
  .fm-success-body h3 { font-size:24px; font-weight:700; color:#1e293b; margin-bottom:8px; }
  .fm-success-body p  { font-size:14px; color:#475569; line-height:1.6; margin-bottom:10px; }
  .fm-success-email { font-size:15px; font-weight:600; color:#0f4c75; margin-bottom:16px; display:block; }
  .fm-go-login {
    display:inline-flex; align-items:center; gap:8px; padding:12px 28px;
    background:linear-gradient(135deg,#0f4c75,#0a3a5a); color:#fff; border:none;
    border-radius:11px; font-size:15px; font-weight:600; cursor:pointer;
    font-family:'Times New Roman', Times, serif; transition:all 0.2s;
  }
  .fm-go-login:hover { transform:translateY(-1px); box-shadow:0 5px 14px rgba(15,76,117,0.3); }
`;

const FM_FEATURES = [
  { icon: faLungs,      titleKey: 'chestXrayAnalysis',    descKey: 'chestXrayAnalysisDesc' },
  { icon: faMicroscope, titleKey: 'rapidTriage', descKey: 'rapidTriageDesc' },
  { icon: faChartLine,  titleKey: 'clinicalDashboard',      descKey: 'clinicalDashboardDesc' },
  { icon: faShieldAlt,  titleKey: 'hipaaCompliant',         descKey: 'hipaaDesc' },
];

/* ─── ForgotPasswordModal component ──────────────────────────── */
const ForgotPasswordModal = ({ onClose, onBackToLogin }) => {
  const toast = useToast();
  const { t } = useLanguage();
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
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    if (name === 'email') { setEmail(value); if (error) setError(''); }
    if (name === 'verificationCode') { setVerificationCode(value); setDisplayCode(value); }
    if (name === 'newPassword') setNewPassword(value);
    if (name === 'confirmPassword') setConfirmPassword(value);
    if (errors[name]) setErrors(p => ({ ...p, [name]: '' }));
  };

  const validateEmail = () => {
    if (!email) { setError(t('emailRequired')); return false; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setError(t('validEmailRequired')); return false; }
    return true;
  };

  const validateResetForm = () => {
    const e = {};
    if (!verificationCode || verificationCode.length !== 6) e.verificationCode = t('enter6DigitCode');
    if (!newPassword || newPassword.length < 6) e.newPassword = t('passwordMinCharsSimple');
    if (newPassword !== confirmPassword) e.confirmPassword = t('passwordsDoNotMatch');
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
        if (response.token) { setVerificationCode(response.token); setDisplayCode(response.token); toast.success(t('resetCodeGenerated'), '', { duration: 6000 }); }
        else toast.success(t('resetCodeGeneratedIfRegistered'), { duration: 6000 });
        setStep(2);
      } else {
        setError(response.error || t('failedToGenerateCode'));
        toast.error(response.error || t('failedToGenerateCode'));
      }
    } catch (err) {
      const msg = err.error || err.message || t('failedToGenerateCode');
      setError(msg); toast.error(msg);
    } finally { setLoading(false); }
  };

  const handleResetSubmit = async (e) => {
    e.preventDefault();
    if (!validateResetForm()) return;
    setLoading(true); setErrors({});
    try {
      const response = await authService.resetPassword(email, verificationCode, newPassword);
      if (response && response.success) { setSuccess(true); toast.success(t('passwordResetSuccessful')); }
      else { const msg = response?.error || t('invalidVerificationCode'); setErrors({ verificationCode: msg }); toast.error(msg); }
    } catch (err) {
      const msg = err?.error || err?.message || t('failedToResetPassword');
      setErrors({ verificationCode: msg }); toast.error(msg);
    } finally { setLoading(false); }
  };

  const resendCode = async (e) => {
    e.preventDefault();
    setLoading(true); setErrors({});
    try {
      const response = await authService.forgotPassword(email);
      if (response.success) {
        if (response.token) { setVerificationCode(response.token); setDisplayCode(response.token); toast.success(t('newResetCodeGenerated'), '', { duration: 6000 }); }
        else toast.success(t('newResetCodeGeneratedMsg'), '', { duration: 6000 });
      } else toast.error(response.error || t('failedToGenerateNewCode'));
    } catch { toast.error(t('failedToGenerateNewCode')); }
    finally { setLoading(false); }
  };

  const ErrMsg = ({ msg }) => msg ? <div className="fm-err-msg"><FontAwesomeIcon icon={faExclamationCircle} />{msg}</div> : null;

  return (
    <div className="fm-overlay" onClick={onClose}>
      <style>{forgotModalStyles}</style>
      <div className="fm-dialog" onClick={e => e.stopPropagation()}>
        <div className="fm-brand">
          <div className="fm-brand-logo">
            <div className="fm-brand-icon"><FontAwesomeIcon icon={faStethoscope} /></div>
            <div><h2>{t('appName')}</h2><p>{t('medicalImagingSystem')}</p></div>
          </div>
          <div className="fm-brand-title">
            <h1>{t('resetYourPassword')}</h1>
            <p>{t('resetPasswordSubtitle')}</p>
          </div>
          <div className="fm-features">
            {FM_FEATURES.map((f, i) => (
              <div key={i} className="fm-feature">
                <div className="fm-ficon"><FontAwesomeIcon icon={f.icon} /></div>
                <div className="fm-ftext"><h4>{t(f.titleKey)}</h4><p>{t(f.descKey)}</p></div>
              </div>
            ))}
          </div>
        </div>

        <div className="fm-form-panel">
          <button className="fm-close-btn" onClick={onClose} aria-label="Close">✕</button>

          {!success ? (
            <>
              <div className="fm-steps">
                <div className="fm-step-item">
                  <div className={`fm-step-circle ${step > 1 ? 'done' : 'active'}`}>
                    {step > 1 ? <FontAwesomeIcon icon={faCheckCircle} /> : '1'}
                  </div>
                  <span className={`fm-step-label ${step === 1 ? 'active' : 'done'}`}>{t('email')}</span>
                </div>
                <div className={`fm-step-line ${step > 1 ? 'done' : ''}`} />
                <div className="fm-step-item">
                  <div className={`fm-step-circle ${step === 2 ? 'active' : ''}`}>2</div>
                  <span className={`fm-step-label ${step === 2 ? 'active' : ''}`}>{t('reset')}</span>
                </div>
              </div>

              <div className="fm-header">
                <div className={`fm-avatar ${step === 1 ? 'step1' : 'step2'}`}>
                  <FontAwesomeIcon icon={step === 1 ? faKey : faLock} />
                </div>
                <h3>{step === 1 ? t('Forgot Password Question') : t('Enter Reset Code')}</h3>
                <p>{step === 1
                  ? t('Enter Email For Reset Code')
                  : `${t('resetCodeGeneratedFor')} ${email}. ${t('enterItToSetNewPassword')}`}
                </p>
              </div>

              {step === 1 ? (
                <form onSubmit={handleSubmit}>
                  <div className="fm-group">
                    <label className="fm-label"><FontAwesomeIcon icon={faEnvelope} /> {t('emailAddress')}</label>
                    <div className="fm-igroup">
                      <FontAwesomeIcon icon={faEnvelope} />
                      <input type="email" name="email" className={`fm-input${error ? ' fm-err' : ''}`}
                        placeholder={t('enterYourEmailAccount')} value={email}
                        onChange={handleChange} autoComplete="email" />
                    </div>
                    <ErrMsg msg={error} />
                  </div>
                  <button type="submit" className="fm-submit" disabled={loading}>
                    {loading ? <><div className="fm-spin" /><span>{t('generatingCode')}</span></>
                      : <><FontAwesomeIcon icon={faPaperPlane} /><span>{t('generateResetCode')}</span></>}
                  </button>
                  <div className="fm-meta">
                    {t('rememberYourPassword')}{' '}
                    <button type="button" className="fm-meta-btn" onClick={() => { onClose(); if (onBackToLogin) onBackToLogin(); }}>
                      <FontAwesomeIcon icon={faSignInAlt} /> {t('signInHere')}
                    </button>
                  </div>
                </form>
              ) : (
                <form onSubmit={handleResetSubmit}>
                  {displayCode ? (
                    <div className="fm-code-display">
                      <div className="fm-code-label"><FontAwesomeIcon icon={faCheckCircle} /> {t('yourResetCode')}</div>
                      <div className="fm-code-value">{displayCode}</div>
                      <div className="fm-code-hint">{t('autoFilledBelowValidFor15Minutes')}</div>
                    </div>
                  ) : (
                    <div className="fm-info-banner">
                      <FontAwesomeIcon icon={faKey} />
                      <span>{t('enterResetCodeFor')} <strong>{email}</strong> {t('andNewPasswordBelow')}</span>
                    </div>
                  )}

                  <div className="fm-group">
                    <label className="fm-label"><FontAwesomeIcon icon={faKey} /> {t('verificationCode')}</label>
                    <div className="fm-igroup">
                      <input type="text" name="verificationCode" className={`fm-input fm-code${errors.verificationCode ? ' fm-err' : ''}`}
                        placeholder="000000" value={verificationCode} onChange={handleChange} maxLength="6" />
                    </div>
                    {verificationCode.length === 6 && !errors.verificationCode && (
                      <div className="fm-ok-msg"><FontAwesomeIcon icon={faCheckCircle} /> {t('codeReady')}</div>
                    )}
                    <ErrMsg msg={errors.verificationCode} />
                  </div>

                  <div className="fm-group">
                    <label className="fm-label"><FontAwesomeIcon icon={faLock} /> {t('newPassword')}</label>
                    <div className="fm-igroup">
                      <FontAwesomeIcon icon={faLock} />
                      <input type={showNewPassword ? 'text' : 'password'} name="newPassword"
                        className={`fm-input${errors.newPassword ? ' fm-err' : ''}`}
                        placeholder={t('enterNewPassword')} value={newPassword} onChange={handleChange} />
                      <button type="button" className="fm-pwd-toggle" onClick={() => setShowNewPassword(v => !v)}>
                        <FontAwesomeIcon icon={showNewPassword ? faEyeSlash : faEye} />
                      </button>
                    </div>
                    <ErrMsg msg={errors.newPassword} />
                  </div>

                  <div className="fm-group">
                    <label className="fm-label"><FontAwesomeIcon icon={faLock} /> {t('confirmPassword')}</label>
                    <div className="fm-igroup">
                      <FontAwesomeIcon icon={faLock} />
                      <input type={showConfirmPassword ? 'text' : 'password'} name="confirmPassword"
                        className={`fm-input${errors.confirmPassword ? ' fm-err' : ''}`}
                        placeholder={t('confirmNewPassword')} value={confirmPassword} onChange={handleChange} />
                      <button type="button" className="fm-pwd-toggle" onClick={() => setShowConfirmPassword(v => !v)}>
                        <FontAwesomeIcon icon={showConfirmPassword ? faEyeSlash : faEye} />
                      </button>
                    </div>
                    {confirmPassword && newPassword === confirmPassword && (
                      <div className="fm-ok-msg"><FontAwesomeIcon icon={faCheckCircle} /> {t('passwordsMatch')}</div>
                    )}
                    <ErrMsg msg={errors.confirmPassword} />
                  </div>

                  <button type="submit" className="fm-submit" disabled={loading}>
                    {loading ? <><div className="fm-spin" /><span>{t('resettingPassword')}</span></>
                      : <><FontAwesomeIcon icon={faCheckCircle} /><span>{t('resetPassword')}</span></>}
                  </button>
                  <button type="button" className="fm-resend" onClick={resendCode} disabled={loading}>
                    <FontAwesomeIcon icon={faRotateRight} /> {t('generateNewCode')}
                  </button>
                </form>
              )}
            </>
          ) : (
            <div className="fm-success-body">
              <div className="fm-avatar success"><FontAwesomeIcon icon={faCheckCircle} /></div>
              <h3>{t('passwordReset')}</h3>
              <p>{t('yourPasswordHasBeenResetFor')}</p>
              <span className="fm-success-email">{email}</span>
              <p>{t('youCanNowSignInWithNewPassword')}</p>
              <button className="fm-go-login" onClick={() => { onClose(); if (onBackToLogin) onBackToLogin(); }}>
                <FontAwesomeIcon icon={faSignInAlt} /> {t('goToLogin')}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

/* ─── LoginModal styles ───────────────────────────────────────── */
const loginModalStyles = `
  @import url('https://fonts.googleapis.com/css2?family=Times+New+Roman&display=swap');

  .lm-input[type="password"]::-ms-reveal,
  .lm-input[type="password"]::-ms-clear,
  .lm-input[type="password"]::-webkit-password-toggle-button { display:none !important; visibility:hidden !important; pointer-events:none !important; }

  .lm-overlay {
    position:fixed; inset:0; background:rgba(0,0,0,0.65);
    backdrop-filter:blur(6px);
    display:flex; align-items:center; justify-content:center;
    z-index:9999; animation:lmFadeIn 0.25s ease; padding:16px;
  }
  @keyframes lmFadeIn { from{opacity:0} to{opacity:1} }

  .lm-dialog {
    display:grid; grid-template-columns:1fr 1fr;
    max-width:880px; width:100%;
    background:#fff; border-radius:24px; overflow:hidden;
    box-shadow:0 32px 64px -12px rgba(0,0,0,0.35);
    max-height:92vh; animation:lmSlideUp 0.3s ease;
    font-family:'Times New Roman', Times, serif;
  }
  @keyframes lmSlideUp { from{opacity:0;transform:translateY(28px)} to{opacity:1;transform:translateY(0)} }
  @media(max-width:640px){
    .lm-dialog { grid-template-columns:1fr; }
    .lm-brand { display:none !important; }
  }

  .lm-brand {
    background:linear-gradient(135deg,rgba(15,76,117,0.97) 0%,rgba(10,58,90,0.97) 50%,rgba(11,43,68,0.98) 100%);
    padding:34px 28px;
    display:flex; flex-direction:column; position:relative; overflow:hidden;
  }
  .lm-brand::before {
    content:''; position:absolute; inset:0;
    background:url('https://images.unsplash.com/photo-1516549655169-df83a0774514?w=1920&q=80') center/cover no-repeat;
    opacity:0.1; pointer-events:none;
  }
  .lm-brand-logo { display:flex; align-items:center; gap:10px; margin-bottom:28px; position:relative; z-index:2; }
  .lm-brand-icon { width:44px; height:44px; background:rgba(255,255,255,0.15); border-radius:12px;
    display:flex; align-items:center; justify-content:center; }
  .lm-brand-icon svg { font-size:20px; color:#48cae4; }
  .lm-brand-logo h2 { font-size:20px; font-weight:700; color:#fff; margin:0; }
  .lm-brand-logo p  { font-size:12px; color:rgba(255,255,255,0.8); margin:2px 0 0; }
  .lm-brand-title { margin-bottom:26px; position:relative; z-index:2; }
  .lm-brand-title h1 { font-size:32px; font-weight:800; color:#fff; line-height:1.3; margin:0 0 12px; }
  .lm-brand-title p  { font-size:14px; color:rgba(255,255,255,0.9); line-height:1.5; margin:0; }
  .lm-features { display:flex; flex-direction:column; gap:18px; position:relative; z-index:2; margin-top:20px; }
  .lm-feature  { display:flex; align-items:center; gap:12px; }
  .lm-ficon { width:38px; height:38px; background:rgba(255,255,255,0.12); border-radius:10px;
    display:flex; align-items:center; justify-content:center; }
  .lm-ficon svg { font-size:17px; color:#48cae4; }
  .lm-ftext h4 { font-size:14px; font-weight:600; color:#fff; margin:0 0 3px; }
  .lm-ftext p  { font-size:12px; color:rgba(255,255,255,0.8); margin:0; }

  .lm-form-panel { padding:34px 30px; background:#fff; overflow-y:auto; position:relative; }
  .lm-close-btn {
    position:absolute; top:14px; right:14px;
    background:#f1f5f9; border:none; width:32px; height:32px;
    border-radius:50%; cursor:pointer; display:flex; align-items:center; justify-content:center;
    color:#64748b; font-size:14px; transition:all 0.2s; z-index:10;
  }
  .lm-close-btn:hover { background:#fee2e2; color:#ef4444; }
  .lm-header { text-align:center; margin-bottom:20px; }
  .lm-header h3 { font-size:24px; font-weight:700; color:#1e293b; margin:0 0 6px; display:flex; flex-direction:column; align-items:center; gap:8px; }
  .lm-header h3 svg { font-size:44px; color:#0f4c75; margin-bottom:2px; }
  .lm-header p  { font-size:13px; color:#64748b; margin:0; }

  .lm-alert { padding:8px 12px; border-radius:10px; margin-bottom:14px; font-size:12px; display:flex; align-items:center; gap:6px; animation:lmSlideIn 0.3s ease; }
  @keyframes lmSlideIn { from{opacity:0;transform:translateY(-8px)} to{opacity:1;transform:translateY(0)} }
  .lm-alert-error   { background:#fef2f2; border:1px solid #fecaca; color:#dc2626; }
  .lm-alert-success { background:#f0fdf4; border:1px solid #bbf7d0; color:#16a34a; }

  .lm-group { margin-bottom:16px; }
  .lm-label { display:block; font-size:12px; font-weight:600; color:#334155; margin-bottom:5px; }
  .lm-label svg { margin-right:6px; font-size:11px; color:#0f4c75; }
  .lm-igroup { position:relative; }
  .lm-igroup > svg:first-child { position:absolute; left:12px; top:50%; transform:translateY(-50%); color:#94a3b8; font-size:13px; z-index:1; }
  .lm-input {
    width:100%; padding:10px 40px 10px 40px;
    border:1.5px solid #e2e8f0; border-radius:10px;
    font-size:13px; font-family:'Times New Roman', Times, serif;
    transition:all 0.2s; background:#f8fafc;
  }
  .lm-input:focus { outline:none; border-color:#0f4c75; background:#fff; box-shadow:0 0 0 3px rgba(15,76,117,0.1); }
  .lm-input.lm-err { border-color:#ef4444; background:#fef2f2; }
  .lm-pwd-toggle {
    position:absolute; right:12px; top:50%; transform:translateY(-50%);
    background:none; border:none; cursor:pointer; color:#94a3b8; font-size:13px;
    transition:color 0.2s; z-index:2; padding:0; display:flex; align-items:center; width:26px; height:26px;
  }
  .lm-pwd-toggle:hover { color:#0f4c75; }
  .lm-err-msg { font-size:11px; color:#ef4444; display:flex; align-items:center; gap:4px; margin-top:4px; }

  .lm-options { display:flex; align-items:center; justify-content:space-between; margin-bottom:18px; }
  .lm-checkbox { display:flex; align-items:center; gap:6px; cursor:pointer; font-size:12px; color:#475569; }
  .lm-checkbox input { width:14px; height:14px; cursor:pointer; accent-color:#0f4c75; }
  .lm-forgot { font-size:12px; font-weight:600; color:#0f4c75; text-decoration:none; transition:color 0.2s; background:none; border:none; cursor:pointer; }
  .lm-forgot:hover { color:#0a3a5a; text-decoration:underline; }

  .lm-submit {
    width:100%; padding:10px; background:linear-gradient(135deg,#0f4c75 0%,#0a3a5a 100%);
    color:#fff; border:none; border-radius:10px; font-size:14px; font-weight:600;
    cursor:pointer; transition:all 0.2s; display:flex; align-items:center; justify-content:center; gap:8px;
    font-family:'Times New Roman', Times, serif;
  }
  .lm-submit:hover:not(:disabled) { transform:translateY(-1px); box-shadow:0 4px 12px rgba(15,76,117,0.3); }
  .lm-submit:disabled { opacity:0.6; cursor:not-allowed; }
  .lm-spin { width:14px; height:14px; border:2px solid rgba(255,255,255,0.3); border-top-color:#fff; border-radius:50%; animation:lmSpin 0.6s linear infinite; }
  @keyframes lmSpin { to{transform:rotate(360deg)} }

  .lm-badges { display:flex; align-items:center; justify-content:center; gap:16px; margin-top:16px; padding-top:14px; border-top:1px solid #e2e8f0; }
  .lm-badge { display:flex; align-items:center; gap:5px; font-size:11px; color:#64748b; }
  .lm-badge svg { font-size:11px; color:#10b981; }

  .lm-register { text-align:center; margin-top:16px; }
  .lm-register span { font-size:12px; color:#64748b; }
  .lm-register a { color:#0f4c75; text-decoration:none; font-weight:600; font-size:12px; display:inline-flex; align-items:center; gap:5px; background:none; border:none; cursor:pointer; }
  .lm-register a:hover { text-decoration:underline; }
`;

/* ─── LoginModal component ────────────────────────────────────── */
const LoginModal = ({ onClose, onSwitchToRegister, onOpenForgot }) => {
  const navigate = useNavigate();
  const toast = useToast();
  const { login, isAuthenticated, user } = useAuth();
  const { t } = useLanguage();

  const [formData, setFormData] = useState({ email: '', password: '', rememberMe: false });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [flashMessage, setFlashMessage] = useState(null);

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const getRoleRoute = (role) => {
    switch (role) {
      case 'admin': return '/admin/dashboard';
      case 'receptionist': return '/receptionist/dashboard';
      case 'radiologist': return '/radiologist';
      case 'doctor':
      case 'nurse': return '/dashboard';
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
    if (!formData.email) e.email = t('emailRequired');
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) e.email = t('validEmailRequired');
    if (!formData.password) e.password = t('passwordRequired');
    else if (formData.password.length < 6) e.password = t('passwordMinChars');
    setErrors(e);
    return !Object.keys(e).length;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setLoading(true);
    // Clear any previous error state
    setErrors({});
    setFlashMessage(null);
    try {
      const response = await authService.login(formData.email, formData.password);
      if (response.success) {
        login(response.token, response.user);
        if (formData.rememberMe) {
          localStorage.setItem('rememberedUser', JSON.stringify({ email: formData.email, timestamp: Date.now() }));
        }
        toast.success(t('loginSuccess'));
        onClose();
        if (response.user.profile_completed === false) {
          navigate('/complete-profile');
        } else {
          navigate(getRoleRoute(response.user.role));
        }
      } else {
        // Server responded with success:false — surface the error WITHOUT closing the modal
        const showError = (field, msg) => {
          setErrors({ [field]: msg });
          setFlashMessage({ type: 'error', message: msg });
          toast.error(msg);
        };
        const msg = response.error || response.message || t('invalidCredentials');
        if (msg.toLowerCase().includes('not found') || msg.toLowerCase().includes('no account')) {
          showError('email', t('noAccountFound'));
        } else if (
          msg.toLowerCase().includes('password') ||
          msg.toLowerCase().includes('invalid email or password') ||
          msg.toLowerCase().includes('credentials')
        ) {
          showError('password', t('incorrectCredentials'));
        } else if (msg.toLowerCase().includes('inactive') || msg.toLowerCase().includes('pending') || msg.toLowerCase().includes('rejected')) {
          showError('password', msg);
        } else {
          showError('password', msg);
        }
      }
    } catch (error) {
      // Network error or authService threw
      const showError = (field, msg) => {
        setErrors({ [field]: msg });
        setFlashMessage({ type: 'error', message: msg });
        toast.error(msg);
      };
      const msg = error?.error || error?.message || t('invalidCredentials');
      if (error?.code === 'EMAIL_NOT_VERIFIED' || msg.toLowerCase().includes('not verified')) {
        showError('email', t('emailNotVerified'));
      } else if (msg.toLowerCase().includes('not found')) {
        showError('email', t('noAccountFound'));
      } else if (msg.toLowerCase().includes('password') || msg.toLowerCase().includes('invalid')) {
        showError('password', t('incorrectCredentials'));
      } else if (msg.toLowerCase().includes('inactive')) {
        showError('password', t('accountInactive'));
      } else {
        showError('password', msg);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="lm-overlay" onClick={onClose}>
      <style>{loginModalStyles}</style>
      <div className="lm-dialog" onClick={e => e.stopPropagation()}>
        <div className="lm-brand">
          <div className="lm-brand-logo">
            <div className="lm-brand-icon"><FontAwesomeIcon icon={faStethoscope} /></div>
            <div><h2>{t('appName')}</h2><p>{t('medicalImagingSystem')}</p></div>
          </div>
          <div className="lm-brand-title">
            <h1><span style={{ color: '#48cae4' }}>{t('aiPowered')}</span><br />{t('tuberculosisDetection')}</h1>
            <p>{t('advancedMedicalImageAnalysis')}</p>
          </div>
          <div className="lm-features">
            {[
              { icon: faMicroscope, titleKey: 'detectionAccuracy', descKey: 'poweredByDeepLearning' },
              { icon: faClock,      titleKey: 'resultsInSeconds',    descKey: 'fastAiInference' },
              { icon: faShieldAlt,  titleKey: 'enterpriseSecurity',      descKey: 'hipaaCompliantEncryption' },
            ].map((f, i) => (
              <div key={i} className="lm-feature">
                <div className="lm-ficon"><FontAwesomeIcon icon={f.icon} /></div>
                <div className="lm-ftext"><h4>{t(f.titleKey)}</h4><p>{t(f.descKey)}</p></div>
              </div>
            ))}
          </div>
        </div>

        <div className="lm-form-panel">
          <button className="lm-close-btn" onClick={onClose} aria-label="Close">✕</button>

          <div className="lm-header">
            <h3>
              <FontAwesomeIcon icon={faUserCircle} />
              {t('welcomeBack')}
            </h3>
            <p>{t('signInToContinue')}</p>
          </div>

          {flashMessage && (
            <div className={`lm-alert lm-alert-${flashMessage.type}`}>
              <FontAwesomeIcon icon={flashMessage.type === 'error' ? faExclamationCircle : faCheckCircle} />
              {flashMessage.message}
            </div>
          )}

          <form onSubmit={handleSubmit}>
            <div className="lm-group">
              <label className="lm-label"><FontAwesomeIcon icon={faEnvelope} /> {t('emailAddress')}</label>
              <div className="lm-igroup">
                <FontAwesomeIcon icon={faEnvelope} />
                <input type="email" name="email" className={`lm-input${errors.email ? ' lm-err' : ''}`}
                  placeholder={t('enterYourEmail')} value={formData.email}
                  onChange={handleChange} autoComplete="email" />
              </div>
              {errors.email && <div className="lm-err-msg"><FontAwesomeIcon icon={faExclamationCircle} />{errors.email}</div>}
            </div>

            <div className="lm-group">
              <label className="lm-label"><FontAwesomeIcon icon={faLock} /> {t('password')}</label>
              <div className="lm-igroup">
                <FontAwesomeIcon icon={faLock} />
                <input type={showPassword ? 'text' : 'password'} name="password"
                  className={`lm-input${errors.password ? ' lm-err' : ''}`}
                  placeholder={t('enterYourPassword')} value={formData.password}
                  onChange={handleChange} autoComplete="current-password" />
                <button type="button" className="lm-pwd-toggle" onClick={() => setShowPassword(v => !v)}
                  aria-label={showPassword ? t('hidePassword') : t('showPassword')}>
                  <FontAwesomeIcon icon={showPassword ? faEyeSlash : faEye} />
                </button>
              </div>
              {errors.password && <div className="lm-err-msg"><FontAwesomeIcon icon={faExclamationCircle} />{errors.password}</div>}
            </div>

            <div className="lm-options">
              <label className="lm-checkbox">
                <input type="checkbox" name="rememberMe" checked={formData.rememberMe} onChange={handleChange} />
                {t('rememberMe')}
              </label>
              <button type="button" className="lm-forgot" onClick={() => { onClose(); if (onOpenForgot) onOpenForgot(); }}>{t('forgotPassword')}</button>
            </div>

            <button type="submit" className="lm-submit" disabled={loading}>
              {loading
                ? <><div className="lm-spin" /><span>{t('signingIn')}</span></>
                : <><FontAwesomeIcon icon={faSignInAlt} /><span>{t('signIn')}</span></>}
            </button>

            <div className="lm-badges">
              <div className="lm-badge"><FontAwesomeIcon icon={faClock} /><span>{t('support247')}</span></div>
            </div>
          </form>

          <div className="lm-register">
            <span>{t('dontHaveAccount')} </span>
            <button type="button" onClick={() => { onClose(); if (onSwitchToRegister) onSwitchToRegister(); }}>
              {t('createAnAccount')} <FontAwesomeIcon icon={faUserPlus} style={{ fontSize: 11 }} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ─── RegisterModal component (simplified - full version from previous) ─────────── */
const RegisterModal = ({ onClose, onSwitchToLogin }) => {
  const navigate = useNavigate();
  const toast = useToast();
  const { t } = useLanguage();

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
  const [passwordStrength, setPasswordStrength] = useState({ length: false, uppercase: false, lowercase: false, number: false });

  const [approvalStatus, setApprovalStatus] = useState(null);
  const [statusMessage, setStatusMessage] = useState('');
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [submittedEmail, setSubmittedEmail] = useState('');
  const [submittedName, setSubmittedName] = useState('');
  const [submittedRole, setSubmittedRole] = useState('');

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  useEffect(() => {
    const p = formData.password;
    setPasswordStrength({
      length: p.length >= 8,
      uppercase: /[A-Z]/.test(p),
      lowercase: /[a-z]/.test(p),
      number: /[0-9]/.test(p),
    });
  }, [formData.password]);

  useEffect(() => {
    let id = null;
    if (registrationPending && submittedEmail) {
      checkApprovalStatus();
      id = setInterval(checkApprovalStatus, 10000);
    }
    return () => { if (id) clearInterval(id); };
  }, [registrationPending, submittedEmail]);

  useEffect(() => {
    const handler = (e) => { if (showCountryDropdown && !e.target.closest('.rm-country-sel')) setShowCountryDropdown(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [showCountryDropdown]);

  const checkApprovalStatus = async () => {
    if (!submittedEmail) return;
    setCheckingStatus(true);
    try {
      const response = await authService.login(submittedEmail, formData.password);
      if (response.success && response.user) {
        setApprovalStatus('approved');
        setStatusMessage(t('accountApproved'));
        toast.success(t('accountApprovedRedirecting'));
        setRegistrationPending(false);
        setTimeout(() => { onClose(); if (onSwitchToLogin) onSwitchToLogin(); }, 2000);
      }
    } catch (error) {
      const msg = error.error || error.message || '';
      if (msg.toLowerCase().includes('declined') || msg.toLowerCase().includes('rejected')) {
        setApprovalStatus('rejected');
        setStatusMessage(t('registrationDeclined'));
        toast.error(t('registrationDeclinedContactAdmin'));
      } else {
        setApprovalStatus('pending');
        setStatusMessage(t('awaitingAdminApproval'));
      }
    } finally {
      setCheckingStatus(false);
    }
  };

  const formatPhoneDisplay = (digits) => {
    const d = digits.replace(/\D/g, '');
    if (!d.length) return '';
    if (selectedCountry.code === '+250') {
      if (d.length <= 2) return d;
      if (d.length <= 5) return `${d.slice(0,2)} ${d.slice(2)}`;
      if (d.length <= 8) return `${d.slice(0,2)} ${d.slice(2,5)} ${d.slice(5)}`;
      return `${d.slice(0,2)} ${d.slice(2,5)} ${d.slice(5,8)} ${d.slice(8,9)}`;
    }
    const parts = [];
    for (let i = 0; i < d.length; i += 3) parts.push(d.slice(i, i+3));
    return parts.join(' ');
  };

  const handlePhoneChange = (e) => {
    const raw = e.target.value.replace(/\D/g, '').slice(0, selectedCountry.localLength || 15);
    setFormData(prev => ({ ...prev, phone: raw }));
    if (errors.phone) setErrors(prev => ({ ...prev, phone: '' }));
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
    if (errors[name]) setErrors(prev => ({ ...prev, [name]: '' }));
  };

  const handleCheckboxChange = (e) => {
    const { name, checked } = e.target;
    setFormData(prev => ({ ...prev, [name]: checked }));
    if (errors[name]) setErrors(prev => ({ ...prev, [name]: '' }));
  };

  const validateForm = () => {
    const e = {};
    if (!formData.name || formData.name.trim().length < 2) e.name = t('nameMinChars');
    if (!formData.email) e.email = t('emailRequired');
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) e.email = t('validEmailRequired');
    else {
      const domain = formData.email.split('@')[1]?.toLowerCase();
      const ok = ['gmail.com','googlemail.com','yahoo.com','yahoo.fr','yahoo.co.uk','yahoo.co.jp','yahoo.de','yahoo.es','yahoo.it','yahoo.ca','yahoo.com.au','ymail.com','rocketmail.com'];
      if (!ok.includes(domain)) e.email = t('onlyGmailOrYahooAllowed');
    }
    const phoneDigits = formData.phone.replace(/\D/g, '');
    if (!phoneDigits) e.phone = t('phoneNumberRequired');
    else if (phoneDigits.length !== selectedCountry.localLength) e.phone = `${t('enter')} ${selectedCountry.localLength}-${t('digitMobileNumber')} ${selectedCountry.name}`;
    else if (selectedCountry.code === '+250' && !['78','79','72','73'].includes(phoneDigits.slice(0,2))) e.phone = t('mustStartWith');
    if (!formData.department) e.department = t('selectDepartment');
    if (!formData.password) e.password = t('passwordRequired');
    else if (formData.password.length < 8) e.password = t('passwordMinChars');
    else if (!passwordStrength.uppercase || !passwordStrength.lowercase || !passwordStrength.number) e.password = t('passwordNeedsUppercaseLowercaseNumber');
    if (formData.password !== formData.confirmPassword) e.confirmPassword = t('passwordsDoNotMatch');
    if (!formData.agreeTerms) e.agreeTerms = t('acceptTermsRequired');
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
        toast.success(t('registrationSubmitted'));
        setSubmittedEmail(formData.email);
        setSubmittedName(formData.name);
        setSubmittedRole(formData.role);
        setApprovalStatus('pending');
        setStatusMessage(t('awaitingAdminApproval'));
        setRegistrationPending(true);
      }
    } catch (error) {
      const msg = error.error || t('registrationFailed');
      if (error.code === 'EMAIL_NOT_VERIFIED' || msg.toLowerCase().includes('gmail or yahoo')) {
        setErrors({ email: t('onlyGmailOrYahooAllowed') });
        toast.error(t('unverifiedEmailProvider'), '', { duration: 5000 });
      } else if (msg.includes('already exists')) {
        setErrors({ email: t('emailAlreadyExists') });
        toast.error(t('emailAlreadyExists'));
      } else {
        setErrors({ password: msg });
        toast.error(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  const Err = ({ msg }) => msg ? <div className="rm-err"><FontAwesomeIcon icon={faExclamationCircle} />{msg}</div> : null;

  // Pending approval screen
  if (registrationPending) {
    const isApproved = approvalStatus === 'approved';
    const isRejected = approvalStatus === 'rejected';
    const isPending = approvalStatus === 'pending';

    return (
      <div className="rm-overlay" onClick={onClose}>
        <style>{registerStyles}</style>
        <div onClick={e => e.stopPropagation()} style={{
          maxWidth: 520,
          width: '100%',
          maxHeight: '90vh',
          background: '#fff',
          borderRadius: 28,
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.2)',
          animation: 'rmSlideUp 0.3s ease',
          fontFamily: "'Times New Roman', Times, serif",
          position: 'relative',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden'
        }}>
          <div style={{ position: 'sticky', top: 0, background: '#fff', zIndex: 10, padding: '24px 24px 0 24px', borderBottom: '1px solid #e2e8f0' }}>
            <button onClick={onClose} style={{
              position: 'absolute', top: 16, right: 16, background: '#f1f5f9', border: 'none',
              width: 32, height: 32, borderRadius: '50%', cursor: 'pointer', display: 'flex',
              alignItems: 'center', justifyContent: 'center', color: '#64748b', zIndex: 20
            }}>
              <FontAwesomeIcon icon={faTimes} />
            </button>
            <div style={{
              width: 80, height: 80, background: 'linear-gradient(135deg, #0f4c75, #0a3a5a)',
              borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center',
              margin: '0 auto 16px'
            }}>
              <FontAwesomeIcon icon={isApproved ? faCheckCircle : isRejected ? faTimesCircle : faClock} style={{ fontSize: 36, color: '#fff' }} />
            </div>
            <h2 style={{ fontSize: 24, fontWeight: 700, color: '#1e293b', marginBottom: 8, textAlign: 'center' }}>
              {isApproved ? t('accountApproved') : isRejected ? t('registrationDeclined') : t('registrationSubmitted')}
            </h2>
            <p style={{ fontSize: 13, color: '#64748b', marginBottom: 20, textAlign: 'center' }}>
              {isApproved ? t('accountApprovedRedirecting') :
               isRejected ? t('registrationDeclinedContactAdmin') :
               t('awaitingAdminApprovalMessage')}
            </p>
          </div>
          <div style={{ flex: 1, overflowY: 'auto', padding: '20px 24px', scrollbarWidth: 'thin', scrollbarColor: '#0f4c75 #f1f1f1' }}>
            <div style={{
              background: isApproved ? 'linear-gradient(135deg, #d1fae5, #a7f3d0)' : isRejected ? 'linear-gradient(135deg, #fee2e2, #fecaca)' : 'linear-gradient(135deg, #fef3c7, #fde68a)',
              borderRadius: 16, padding: '14px 18px', marginBottom: 20, textAlign: 'left',
              borderLeft: `4px solid ${isApproved ? '#10b981' : isRejected ? '#ef4444' : '#f59e0b'}`
            }}>
              <div style={{ fontSize: 13, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4, color: isApproved ? '#065f46' : isRejected ? '#991b1b' : '#92400e' }}>
                {isApproved ? <><FontAwesomeIcon icon={faCheckCircle} /> {t('accountApproved')}</> :
                 isRejected ? <><FontAwesomeIcon icon={faTimesCircle} /> {t('registrationDeclined')}</> :
                 <><FontAwesomeIcon icon={faSpinner} style={{ animation: 'rmSpin 0.6s linear infinite' }} /> {t('pendingReview')}</>}
              </div>
              <div style={{ fontSize: 12, color: '#475569' }}>{statusMessage}</div>
              {isPending && (
                <button onClick={checkApprovalStatus} style={{
                  background: '#fff', border: '1px solid #e2e8f0', padding: '6px 14px',
                  borderRadius: 40, fontSize: 11, fontWeight: 500, color: '#0f4c75',
                  cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6, marginTop: 10
                }}>
                  <FontAwesomeIcon icon={faSync} /> {t('checkStatus')}
                </button>
              )}
            </div>
            <div style={{
              background: '#f8fafc', borderRadius: 14, padding: 16, marginBottom: 20,
              textAlign: 'left', border: '1px solid #e2e8f0'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '8px 0', borderBottom: '1px solid #e2e8f0' }}>
                <div style={{ width: 34, height: 34, background: '#e2e8f0', borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <FontAwesomeIcon icon={faUser} style={{ color: '#0f4c75', fontSize: 15 }} />
                </div>
                <div><div style={{ fontSize: 10, color: '#94a3b8', fontWeight: 600, textTransform: 'uppercase' }}>{t('name')}</div><div style={{ fontSize: 13, fontWeight: 600, color: '#1e293b' }}>{submittedName}</div></div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '8px 0', borderBottom: '1px solid #e2e8f0' }}>
                <div style={{ width: 34, height: 34, background: '#e2e8f0', borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <FontAwesomeIcon icon={faEnvelope} style={{ color: '#0f4c75', fontSize: 15 }} />
                </div>
                <div><div style={{ fontSize: 10, color: '#94a3b8', fontWeight: 600, textTransform: 'uppercase' }}>{t('email')}</div><div style={{ fontSize: 13, fontWeight: 600, color: '#1e293b' }}>{submittedEmail}</div></div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '8px 0' }}>
                <div style={{ width: 34, height: 34, background: '#e2e8f0', borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <FontAwesomeIcon icon={faUserMd} style={{ color: '#0f4c75', fontSize: 15 }} />
                </div>
                <div><div style={{ fontSize: 10, color: '#94a3b8', fontWeight: 600, textTransform: 'uppercase' }}>{t('role')}</div><div style={{ fontSize: 13, fontWeight: 600, color: '#1e293b', textTransform: 'capitalize' }}>{submittedRole}</div></div>
              </div>
            </div>
            <div style={{ textAlign: 'left', marginBottom: 20, background: '#f8fafc', borderRadius: 14, padding: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 0', position: 'relative' }}>
                <div style={{ width: 30, height: 30, borderRadius: '50%', background: 'linear-gradient(135deg, #10b981, #059669)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1 }}>
                  <FontAwesomeIcon icon={faCheck} style={{ fontSize: 13, color: '#fff' }} />
                </div>
                <div><h4 style={{ fontSize: 13, fontWeight: 600, color: '#10b981', marginBottom: 2 }}>{t('registrationReceived')}</h4><p style={{ fontSize: 11, color: '#94a3b8' }}>{t('detailsSubmitted')}</p></div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 0', position: 'relative' }}>
                <div style={{ width: 30, height: 30, borderRadius: '50%', background: isApproved ? 'linear-gradient(135deg, #10b981, #059669)' : isRejected ? 'linear-gradient(135deg, #ef4444, #dc2626)' : 'linear-gradient(135deg, #0f4c75, #0a3a5a)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1, animation: isPending ? 'rmStepPulse 1.5s infinite' : 'none' }}>
                  {isApproved ? <FontAwesomeIcon icon={faCheck} style={{ fontSize: 13, color: '#fff' }} /> :
                   isRejected ? <FontAwesomeIcon icon={faTimes} style={{ fontSize: 13, color: '#fff' }} /> :
                   <div style={{ width: 12, height: 12, border: '2px solid rgba(255,255,255,0.3)', borderTopColor: '#fff', borderRadius: '50%', animation: 'rmSpin 0.6s linear infinite' }} />}
                </div>
                <div>
                  <h4 style={{ fontSize: 13, fontWeight: 600, color: isRejected ? '#dc2626' : isApproved ? '#10b981' : '#0f4c75', marginBottom: 2 }}>{t('adminReview')}</h4>
                  <p style={{ fontSize: 11, color: '#94a3b8' }}>{isApproved ? t('adminApproved') : isRejected ? t('registrationWasDeclined') : t('adminReviewing')}</p>
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 0', position: 'relative' }}>
                <div style={{ width: 30, height: 30, borderRadius: '50%', background: isApproved ? 'linear-gradient(135deg, #10b981, #059669)' : '#e2e8f0', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1 }}>
                  {isApproved ? <FontAwesomeIcon icon={faCheck} style={{ fontSize: 13, color: '#fff' }} /> : <span style={{ fontSize: 11, color: '#64748b' }}>3</span>}
                </div>
                <div>
                  <h4 style={{ fontSize: 13, fontWeight: 600, color: isApproved ? '#10b981' : '#64748b', marginBottom: 2 }}>{t('accountActivation')}</h4>
                  <p style={{ fontSize: 11, color: '#94a3b8' }}>{isApproved ? t('accountActivated') : isRejected ? t('registrationDeclined') : t('notifiedOnceApproved')}</p>
                </div>
              </div>
            </div>
            {!isApproved && !isRejected && (
              <p style={{ fontSize: 11, color: '#94a3b8', marginTop: 12, textAlign: 'center' }}>
                <FontAwesomeIcon icon={faClock} /> {t('autoCheckingApproval')}
              </p>
            )}
          </div>
          <div style={{ position: 'sticky', bottom: 0, background: '#fff', padding: '16px 24px', borderTop: '1px solid #e2e8f0' }}>
            <button onClick={() => { onClose(); if (onSwitchToLogin) onSwitchToLogin(); }} style={{
              width: '100%', padding: 11, background: 'linear-gradient(135deg, #0f4c75, #0a3a5a)',
              color: '#fff', border: 'none', borderRadius: 12, fontSize: 14, fontWeight: 600,
              cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8
            }}>
              <FontAwesomeIcon icon={faSignInAlt} /> {t('goToLogin')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Main registration form
  return (
    <>
      <style>{registerStyles}</style>
      <div className="rm-overlay" onClick={onClose}>
        <div className="rm-dialog" onClick={e => e.stopPropagation()}>
          <div className="rm-brand">
            <div className="rm-brand-logo">
              <div className="rm-brand-icon"><FontAwesomeIcon icon={faStethoscope} /></div>
              <div><h2>{t('appName')}</h2><p>{t('medicalImagingSystem')}</p></div>
            </div>
            <div className="rm-brand-title">
              <h1><span style={{color:'#48cae4'}}>{t('joinAiPowered')}</span><br />{t('tbDetectionPlatform')}</h1>
              <p>{t('advancedMedicalImageAnalysis')}</p>
            </div>
            <div className="rm-features">
              {REG_FEATURES.map((f, i) => (
                <div className="rm-feature" key={i}>
                  <div className="rm-ficon"><FontAwesomeIcon icon={f.icon} /></div>
                  <div className="rm-ftext"><h4>{t(f.titleKey)}</h4><p>{t(f.descKey)}</p></div>
                </div>
              ))}
            </div>
          </div>
          <div className="rm-form-panel">
            <button className="rm-close-btn" onClick={onClose}><FontAwesomeIcon icon={faTimes} /></button>
            <div className="rm-header">
              <h3>{t('createAnAccount')}</h3>
              <p>{t('joinTbDetectionPlatform')}</p>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="rm-divider"><FontAwesomeIcon icon={faUser} /> {t('personalInformation')}</div>
              <div className="rm-group">
                <label className="rm-label"><FontAwesomeIcon icon={faUser} /> {t('fullName')}</label>
                <div className="rm-igroup">
                  <FontAwesomeIcon icon={faUser} />
                  <input type="text" name="name" className={`rm-input${errors.name?' err':''}`} placeholder={t('fullNamePlaceholder')} value={formData.name} onChange={handleChange} />
                </div>
                <Err msg={errors.name} />
              </div>
              <div className="rm-group">
                <label className="rm-label"><FontAwesomeIcon icon={faEnvelope} /> {t('emailAddress')}</label>
                <div className="rm-igroup">
                  <FontAwesomeIcon icon={faEnvelope} />
                  <input type="email" name="email" className={`rm-input${errors.email?' err':''}`} placeholder={t('enterYourEmailAccount')} value={formData.email} onChange={handleChange} />
                </div>
                <Err msg={errors.email} />
              </div>
              <div className="rm-group">
                <label className="rm-label"><FontAwesomeIcon icon={faPhone} /> {t('phoneNumber')} *</label>
                <div className="rm-phone-wrap">
                  <div className="rm-country-sel">
                    <button type="button" className="rm-country-btn" onClick={() => setShowCountryDropdown(v => !v)}>
                      <FlagImg iso2={selectedCountry.iso2} size={22} />
                      <span className="rm-ccode">{selectedCountry.code}</span>
                      <FontAwesomeIcon icon={faChevronDown} style={{fontSize:'10px',color:'#94a3b8'}} />
                    </button>
                    {showCountryDropdown && (
                      <div className="rm-cdrop">
                        {COUNTRIES.map(c => (
                          <div key={c.code} className={`rm-copt${selectedCountry.code===c.code?' sel':''}`} onClick={() => { setSelectedCountry(c); setFormData(p=>({...p,phone:''})); setShowCountryDropdown(false); }}>
                            <FlagImg iso2={c.iso2} size={20} /><span className="cn">{c.name}</span><span className="cc">{c.code}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                  <input type="tel" className={`rm-phone-input${errors.phone?' err':''}`}
                    value={formatPhoneDisplay(formData.phone)} onChange={handlePhoneChange}
                    placeholder={`${selectedCountry.localLength}-${t('digitNumber')}`} autoComplete="tel" />
                </div>
                <div className="rm-hint">{selectedCountry.code==='+250' ? t('rwandaMobileHint') : `${t('enter')} ${selectedCountry.localLength} ${t('digitsFor')} ${selectedCountry.name}`}</div>
                <Err msg={errors.phone} />
              </div>
              <div className="rm-divider"><FontAwesomeIcon icon={faBriefcaseMedical} /> {t('roleAndDepartment')}</div>
              <div className="rm-two">
                <div className="rm-group">
                  <label className="rm-label"><FontAwesomeIcon icon={faUserMd} /> {t('role')}</label>
                  <div className="rm-igroup">
                    <FontAwesomeIcon icon={faUserMd} />
                    <select name="role" className="rm-input" value={formData.role} onChange={handleChange}>
                      <option value="doctor">{t('doctor')}</option>
                      <option value="radiologist">{t('radiologist')}</option>
                      <option value="nurse">{t('nurse')}</option>
                      <option value="receptionist">{t('receptionist')}</option>
                    </select>
                    <span className="rm-arrow">▼</span>
                  </div>
                </div>
                <div className="rm-group">
                  <label className="rm-label"><FontAwesomeIcon icon={faBriefcaseMedical} /> {t('department')}</label>
                  <div className="rm-igroup">
                    <FontAwesomeIcon icon={faBriefcaseMedical} />
                    <select name="department" className={`rm-input${errors.department?' err':''}`} value={formData.department} onChange={handleChange}>
                      <option value="">{t('selectDepartment')}</option>
                      {DEPARTMENTS.map(d => <option key={d.value} value={d.value}>{t(d.labelKey)}</option>)}
                    </select>
                    <span className="rm-arrow">▼</span>
                  </div>
                  <Err msg={errors.department} />
                </div>
              </div>
              <div className="rm-divider"><FontAwesomeIcon icon={faShieldAlt} /> {t('security')}</div>
              <div className="rm-group">
                <label className="rm-label"><FontAwesomeIcon icon={faLock} /> {t('password')}</label>
                <div className="rm-igroup">
                  <FontAwesomeIcon icon={faLock} />
                  <input type={showPassword?'text':'password'} name="password" className={`rm-input${errors.password?' err':''}`} placeholder={t('createStrongPassword')} value={formData.password} onChange={handleChange} />
                  <button type="button" className="rm-pwd-toggle" onClick={() => setShowPassword(v=>!v)}>
                    <FontAwesomeIcon icon={showPassword?faEyeSlash:faEye} />
                  </button>
                </div>
                {formData.password && (
                  <div className="rm-strength">
                    {[['length',t('characters8')],['uppercase',t('uppercase')],['lowercase',t('lowercase')],['number',t('number')]].map(([k,l]) => (
                      <div key={k} className={`rm-req${passwordStrength[k]?' met':''}`}>
                        <FontAwesomeIcon icon={passwordStrength[k]?faCheckCircle:faCircle} /> {l}
                      </div>
                    ))}
                  </div>
                )}
                <Err msg={errors.password} />
              </div>
              <div className="rm-group">
                <label className="rm-label"><FontAwesomeIcon icon={faLock} /> {t('confirmPassword')}</label>
                <div className="rm-igroup">
                  <FontAwesomeIcon icon={faLock} />
                  <input type={showConfirmPassword?'text':'password'} name="confirmPassword" className={`rm-input${errors.confirmPassword?' err':''}`} placeholder={t('confirmYourPassword')} value={formData.confirmPassword} onChange={handleChange} />
                  <button type="button" className="rm-pwd-toggle" onClick={() => setShowConfirmPassword(v=>!v)}>
                    <FontAwesomeIcon icon={showConfirmPassword?faEyeSlash:faEye} />
                  </button>
                </div>
                {formData.confirmPassword && formData.password===formData.confirmPassword && <div className="rm-ok"><FontAwesomeIcon icon={faCheckCircle} /> {t('passwordsMatch')}</div>}
                <Err msg={errors.confirmPassword} />
              </div>
              <div className={`rm-terms${formData.agreeTerms?' chk':''}${errors.agreeTerms?' err2':''}`}>
                <input type="checkbox" name="agreeTerms" checked={formData.agreeTerms} onChange={handleCheckboxChange} />
                <span>
                  {t('iAgreeToThe')}{' '}
                  <button type="button" className="rm-tlink" onClick={e => { e.preventDefault(); setShowTerms(true); }}>{t('termsAndConditions')}</button>
                  {' '}{t('and')}{' '}
                  <button type="button" className="rm-tlink" onClick={e => { e.preventDefault(); setShowPrivacy(true); }}>{t('privacyPolicy')}</button>
                </span>
              </div>
              <Err msg={errors.agreeTerms} />
              <button type="submit" className="rm-submit" disabled={loading}>
                {loading ? <><div className="rm-spin" /><span>{t('creatingAccount')}</span></> : <><FontAwesomeIcon icon={faUserPlus} /><span>{t('createAccount')}</span></>}
              </button>
            </form>
            <div className="rm-signin">
              {t('alreadyHaveAccount')}{' '} <button type="button" onClick={() => { onClose(); if (onSwitchToLogin) onSwitchToLogin(); }}><FontAwesomeIcon icon={faSignInAlt} /> {t('signInHere')}</button>
            </div>
          </div>
        </div>
      </div>
      {showTerms && (
        <div className="rm-mini-overlay" onClick={() => setShowTerms(false)}>
          <div className="rm-mini" onClick={e => e.stopPropagation()}>
            <div className="rm-mini-head">
              <h3><FontAwesomeIcon icon={faFileContract} /> {t('termsAndConditions')}</h3>
              <button className="rm-close-btn" style={{position:'static'}} onClick={() => setShowTerms(false)}><FontAwesomeIcon icon={faTimes} /></button>
            </div>
            <div className="rm-mini-body">
              <h4>1. {t('acceptanceOfTerms')}</h4>
              <p>{t('acceptanceOfTermsDesc')}</p>
              <h4>2. {t('medicalDisclaimer')}</h4>
              <p>{t('medicalDisclaimerDesc')}</p>
              <h4>3. {t('userResponsibilities')}</h4>
              <ul><li>{t('maintainConfidentiality')}</li><li>{t('useForAuthorisedPurposes')}</li><li>{t('complyWithRegulations')}</li></ul>
              <h4>4. {t('limitationOfLiability')}</h4>
              <p>{t('limitationOfLiabilityDesc')}</p>
            </div>
            <div className="rm-mini-foot"><button onClick={() => setShowTerms(false)}><FontAwesomeIcon icon={faCheck} /> {t('close')}</button></div>
          </div>
        </div>
      )}
      {showPrivacy && (
        <div className="rm-mini-overlay" onClick={() => setShowPrivacy(false)}>
          <div className="rm-mini" onClick={e => e.stopPropagation()}>
            <div className="rm-mini-head">
              <h3><FontAwesomeIcon icon={faShieldAlt} /> {t('privacyPolicy')}</h3>
              <button className="rm-close-btn" style={{position:'static'}} onClick={() => setShowPrivacy(false)}><FontAwesomeIcon icon={faTimes} /></button>
            </div>
            <div className="rm-mini-body">
              <h4>1. {t('informationWeCollect')}</h4>
              <ul><li>{t('dataAccountInfo')}</li><li>{t('dataMedicalImages')}</li><li>{t('dataAnalysisResults')}</li></ul>
              <h4>2. {t('howWeUseYourInformation')}</h4>
              <ul><li>{t('provideTbDetection')}</li><li>{t('improveAiModel')}</li><li>{t('maintainSystemSecurity')}</li></ul>
              <h4>3. {t('dataSecurity')}</h4>
              <p>{t('securityNote')}</p>
              <h4>4. {t('contact')}</h4>
              <p>{t('privacyContact')}</p>
            </div>
            <div className="rm-mini-foot"><button onClick={() => setShowPrivacy(false)}><FontAwesomeIcon icon={faCheck} /> {t('close')}</button></div>
          </div>
        </div>
      )}
    </>
  );
};

/* ─── HomePage ────────────────────────────────────────────────── */
const HomePage = () => {
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isAuthenticated } = useAuth();
  const { t } = useLanguage();
  const [currentSlide, setCurrentSlide] = useState(0);
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [winW, setWinW] = useState(typeof window !== 'undefined' ? window.innerWidth : 1200);
  const [showRegisterModal, setShowRegisterModal] = useState(false);
  const [showLoginModal, setShowLoginModal] = useState(
    () => new URLSearchParams(window.location.search).get('openLogin') === 'true'
  );
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [showCompleteProfileModal, setShowCompleteProfileModal] = useState(false);
  
  const logoutToastShown = useRef(false);

  const openRegister = () => { setShowRegisterModal(true); setShowLoginModal(false); setShowForgotModal(false); setShowCompleteProfileModal(false); setMobileMenu(false); };
  const closeRegister = () => setShowRegisterModal(false);
  const openLogin = () => { setShowLoginModal(true); setShowRegisterModal(false); setShowForgotModal(false); setShowCompleteProfileModal(false); setMobileMenu(false); };
  const closeLogin = () => setShowLoginModal(false);
  const openForgot = () => { setShowForgotModal(true); setShowLoginModal(false); setShowRegisterModal(false); setShowCompleteProfileModal(false); };
  const closeForgot = () => setShowForgotModal(false);
  const openCompleteProfile = () => { setShowCompleteProfileModal(true); setShowLoginModal(false); setShowRegisterModal(false); setShowForgotModal(false); };
  const closeCompleteProfile = () => setShowCompleteProfileModal(false);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const login = params.get('openLogin') === 'true';
    const forgot = params.get('openForgot') === 'true';
    const register = params.get('openRegister') === 'true';

    if (login) {
      navigate('/', { replace: true });
      setTimeout(() => { openLogin(); }, 50);
    } else if (forgot) {
      navigate('/', { replace: true });
      setTimeout(() => { openForgot(); }, 50);
    } else if (register) {
      navigate('/', { replace: true });
      setTimeout(() => { openRegister(); }, 50);
    }
  }, [location.search, navigate]);

  useEffect(() => {
    if (isAuthenticated() && user && user.profile_completed === false) {
      openCompleteProfile();
    }
  }, [isAuthenticated, user]);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const logoutSuccess = params.get('logoutSuccess') === 'true';
    
    if (logoutSuccess && !logoutToastShown.current) {
      logoutToastShown.current = true;
      toast.success(t('logoutSuccess'));
      
      const newParams = new URLSearchParams(location.search);
      newParams.delete('logoutSuccess');
      const newUrl = window.location.pathname + (newParams.toString() ? `?${newParams.toString()}` : '');
      window.history.replaceState({}, '', newUrl);

      // Open login modal immediately after logout
      setTimeout(() => { openLogin(); }, 50);
      
      setTimeout(() => { logoutToastShown.current = false; }, 500);
    }
  }, [location.search, toast, t]);

  const isMobile = winW < 640;
  const isTablet = winW >= 640 && winW < 1024;

  const slides = [
    'https://images.unsplash.com/photo-1516549655169-df83a0774514?w=1920&q=80',
    'https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?w=1920&q=80',
    'https://images.unsplash.com/photo-1631217868264-e5b90bb7e133?w=1920&q=80',
    'https://images.unsplash.com/photo-1516549655169-df83a0774514?w=1920&q=80',
  ];

  const features = [
    { icon: Activity,  titleKey: 'aiPoweredTbDetection',   accent: '#0ea5e9', descriptionKey: 'aiPoweredTbDetectionDesc' },
    { icon: Zap,       titleKey: 'lightningFastResults',     accent: '#f59e0b', descriptionKey: 'lightningFastResultsDesc' },
    { icon: Shield,    titleKey: 'enterpriseGradeSecurity',  accent: '#10b981', descriptionKey: 'enterpriseGradeSecurityDesc' },
    { icon: BarChart3, titleKey: 'comprehensiveReports',      accent: '#8b5cf6', descriptionKey: 'comprehensiveReportsDesc' },
  ];

  const benefits = [
    { num: '01', titleKey: 'savesLives',         descriptionKey: 'savesLivesDesc' },
    { num: '02', titleKey: 'optimizesResources', descriptionKey: 'optimizesResourcesDesc' },
    { num: '03', titleKey: 'reducesDelays',      descriptionKey: 'reducesDelaysDesc' },
    { num: '04', titleKey: 'improvesOutcomes',   descriptionKey: 'improvesOutcomesDesc' },
    { num: '05', titleKey: 'scalesHealthcare',   descriptionKey: 'scalesHealthcareDesc' },
  ];

  useEffect(() => {
    const timer = setInterval(() => setCurrentSlide(p => (p + 1) % slides.length), 5000);
    return () => clearInterval(timer);
  }, [slides.length]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    const onResize = () => setWinW(window.innerWidth);
    window.addEventListener('scroll', onScroll);
    window.addEventListener('resize', onResize);
    return () => { window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onResize); };
  }, []);

  const px = isMobile ? '1.25rem' : isTablet ? '2rem' : '3rem';

  return (
    <div style={{ fontFamily: "'Times New Roman', Times, serif", background: '#ffffff', overflowX: 'hidden' }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Times+New+Roman&display=swap');
        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
        body { overflow-x: hidden; font-family: 'Times New Roman', Times, serif; }

        .hp-btn-primary {
          background: linear-gradient(135deg,#0ea5e9,#2563eb);
          color:#fff; font-family:'Times New Roman', Times, serif; font-weight:700;
          border:none; cursor:pointer;
          box-shadow:0 4px 16px rgba(37,99,235,0.38);
          transition:all 0.25s ease;
        }
        .hp-btn-primary:hover {
          background:linear-gradient(135deg,#0284c7,#1d4ed8);
          transform:translateY(-2px);
          box-shadow:0 8px 24px rgba(37,99,235,0.5);
        }

        .hp-btn-ghost {
          background:rgba(255,255,255,0.1); backdrop-filter:blur(8px);
          color:#fff; border:1.5px solid rgba(255,255,255,0.35);
          font-family:'Times New Roman', Times, serif; font-weight:500;
          cursor:pointer; transition:all 0.25s ease;
        }
        .hp-btn-ghost:hover { background:rgba(255,255,255,0.22); transform:translateY(-2px); }

        .hp-feature-card {
          background:#fff; border:1px solid #f1f5f9;
          transition:all 0.3s ease; position:relative; overflow:hidden;
          font-family:'Times New Roman', Times, serif;
        }
        .hp-feature-card::before {
          content:''; position:absolute; top:0; left:0; right:0; height:3px;
          background:var(--accent); transform:scaleX(0); transform-origin:left;
          transition:transform 0.35s ease;
        }
        .hp-feature-card:hover::before { transform:scaleX(1); }
        .hp-feature-card:hover {
          border-color:transparent;
          box-shadow:0 20px 60px rgba(0,0,0,0.1);
          transform:translateY(-6px);
        }

        .hp-benefit-card { border:1px solid #f1f5f9; transition:all 0.3s ease; font-family:'Times New Roman', Times, serif; }
        .hp-benefit-card:hover {
          border-color:#0ea5e9;
          box-shadow:0 8px 32px rgba(14,165,233,0.12);
          transform:translateY(-3px);
        }

        .hp-footer-link {
          color:rgba(255,255,255,0.45); background:none; border:none;
          font-family:'Times New Roman', Times, serif; font-size:0.875rem;
          cursor:pointer; transition:color 0.2s; padding:0;
        }
        .hp-footer-link:hover { color:#38bdf8; }

        .hp-slide-dot {
          height:6px; border-radius:3px;
          background:rgba(255,255,255,0.4);
          transition:all 0.4s ease; cursor:pointer; border:none;
        }
        .hp-slide-dot.active { background:#fff; }

        @keyframes pulse-ring {
          0%   { box-shadow:0 0 0 0 rgba(14,165,233,0.55); }
          70%  { box-shadow:0 0 0 10px rgba(14,165,233,0); }
          100% { box-shadow:0 0 0 0 rgba(14,165,233,0); }
        }
        .hp-pulse { animation:pulse-ring 2.5s ease-out infinite; }

        .hp-stats-grid {
          display:grid;
          grid-template-columns:repeat(4,1fr);
        }
        @media(max-width:639px) {
          .hp-stats-grid { grid-template-columns:repeat(2,1fr); }
          .hp-stat-item { border-right:none; border-bottom:1px solid rgba(255,255,255,0.08); }
          .hp-stat-item:nth-child(odd) { border-right:1px solid rgba(255,255,255,0.08) !important; }
          .hp-stat-item:last-child,
          .hp-stat-item:nth-last-child(2):nth-child(odd) { border-bottom:none; }
        }

        .hp-features-grid {
          display:grid;
          grid-template-columns:repeat(4,1fr);
          gap:20px;
        }
        @media(max-width:639px)  { .hp-features-grid { grid-template-columns:1fr; gap:16px; } }
        @media(min-width:640px) and (max-width:1023px) { .hp-features-grid { grid-template-columns:repeat(2,1fr); } }

        .hp-benefits-layout {
          display:grid;
          grid-template-columns:1fr 1fr;
          gap:64px;
          align-items:center;
        }
        @media(max-width:1023px) {
          .hp-benefits-layout { grid-template-columns:1fr; gap:36px; }
        }

        .hp-footer-inner {
          display:flex;
          align-items:center;
          justify-content:space-between;
          gap:16px;
          flex-wrap:wrap;
        }
        @media(max-width:767px) {
          .hp-footer-inner { flex-direction:column; align-items:center; text-align:center; gap:12px; }
          .hp-footer-links { justify-content:center !important; }
        }

        .hp-cta-btns { display:flex; gap:12px; justify-content:center; flex-wrap:wrap; }

        .hp-nav-desktop { display:flex; align-items:center; gap:10px; }
        .hp-nav-mobile-btn { display:none; }
        @media(max-width:639px) {
          .hp-nav-desktop { display:none !important; }
          .hp-nav-mobile-btn { display:block !important; }
        }

        .hp-mobile-menu {
          position:fixed; top:68px; left:0; right:0;
          background:rgba(2,6,23,0.97); backdrop-filter:blur(16px);
          border-bottom:1px solid rgba(56,189,248,0.12);
          padding:20px 1.5rem; z-index:49;
          display:flex; flex-direction:column; gap:0;
        }
        .hp-mobile-link {
          font-family:'Times New Roman', Times, serif; font-size:1rem; font-weight:500;
          color:rgba(255,255,255,0.75); background:none; border:none;
          cursor:pointer; text-align:left; padding:14px 0;
          border-bottom:1px solid rgba(255,255,255,0.07);
          transition:color 0.2s;
        }
        .hp-mobile-link:last-child { border-bottom:none; }
        .hp-mobile-link:hover { color:#38bdf8; }
      `}</style>

      {showForgotModal && <ForgotPasswordModal onClose={closeForgot} onBackToLogin={openLogin} />}
      {showLoginModal && <LoginModal onClose={closeLogin} onSwitchToRegister={openRegister} onOpenForgot={openForgot} />}
      {showRegisterModal && <RegisterModal onClose={closeRegister} onSwitchToLogin={openLogin} />}
      {showCompleteProfileModal && <CompleteProfileModal onClose={closeCompleteProfile} />}

      <nav style={{
        position: 'fixed', top: 0, width: '100%', zIndex: 50,
        background: scrolled ? 'rgba(255,255,255,0.97)' : 'rgba(2,6,23,0.92)',
        borderBottom: scrolled ? 'none' : '1px solid rgba(56,189,248,0.12)',
        boxShadow: scrolled ? '0 2px 24px rgba(0,0,0,0.08)' : '0 2px 32px rgba(0,0,0,0.4)',
        backdropFilter: 'blur(12px)',
        transition: 'all 0.3s ease',
      }}>
        <div style={{ maxWidth: '1280px', margin: '0 auto', padding: `0 ${px}` }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: '68px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer' }} onClick={() => navigate('/')}>
              <div className="hp-pulse" style={{ width: 36, height: 36, borderRadius: '9px', flexShrink: 0, background: 'linear-gradient(135deg,#0ea5e9,#2563eb)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Activity size={18} color="#fff" />
              </div>
              <span style={{ fontFamily: "'Times New Roman', Times, serif", fontWeight: 700, fontSize: isMobile ? '1rem' : '1.1rem', color: scrolled ? '#0f172a' : '#ffffff', transition: 'color 0.3s', letterSpacing: '-0.02em', whiteSpace: 'nowrap' }}>
                {t('tbDetection')} <span style={{ color: scrolled ? '#0ea5e9' : '#7dd3fc' }}>{t('ai')}</span>
              </span>
            </div>

            <div className="hp-nav-desktop">
              <LanguageSwitcher theme={scrolled ? 'light' : 'dark'} />
              <button onClick={openLogin} style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 14px', borderRadius: '8px', background: 'none', border: 'none', cursor: 'pointer', fontFamily: "'Times New Roman', Times, serif", fontWeight: 500, fontSize: '1rem', color: scrolled ? '#374151' : 'rgba(255,255,255,0.85)', transition: 'all 0.2s' }}
                onMouseOver={e => e.currentTarget.style.color = scrolled ? '#2563eb' : '#fff'}
                onMouseOut={e => e.currentTarget.style.color = scrolled ? '#374151' : 'rgba(255,255,255,0.85)'}>
                <LogIn size={14} /> {t('login')}
              </button>
              <button onClick={openRegister} className="hp-btn-primary"
                style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 15px', borderRadius: '9px', fontSize: '0.95rem' }}>
                <UserPlus size={14} /> {t('register')}
              </button>
            </div>

            <button className="hp-nav-mobile-btn" onClick={() => setMobileMenu(v => !v)} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '8px', color: scrolled ? '#0f172a' : '#fff' }}>
              {mobileMenu ? <X size={24} /> : <Menu size={24} />}
            </button>
          </div>
        </div>

        {mobileMenu && (
          <div className="hp-mobile-menu">
            <button className="hp-mobile-link" onClick={() => { openLogin(); setMobileMenu(false); }}>{t('login')}</button>
            <button className="hp-mobile-link" onClick={openRegister}>{t('register')}</button>
            <button className="hp-mobile-link" onClick={() => { navigate('/about'); setMobileMenu(false); }}>{t('about')}</button>
          </div>
        )}
      </nav>

      <div style={{ position: 'relative', marginTop: '68px', height: 'calc(100vh - 68px)', display: 'flex', alignItems: 'center', overflow: 'hidden' }}>
        {slides.map((slide, i) => (
          <div key={i} style={{ position: 'absolute', inset: 0, backgroundImage: `url(${slide})`, backgroundSize: 'cover', backgroundPosition: 'center', backgroundRepeat: 'no-repeat', opacity: i === currentSlide ? 1 : 0, transition: 'opacity 1.2s ease' }}>
            <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(110deg,rgba(2,6,23,0.93) 0%,rgba(7,26,60,0.86) 50%,rgba(15,76,117,0.68) 100%)' }} />
          </div>
        ))}
        <div style={{ position: 'absolute', inset: 0, opacity: 0.04, pointerEvents: 'none', backgroundImage: 'linear-gradient(rgba(56,189,248,1) 1px,transparent 1px),linear-gradient(90deg,rgba(56,189,248,1) 1px,transparent 1px)', backgroundSize: '60px 60px' }} />

        <div style={{ position: 'relative', maxWidth: '1280px', margin: '0 auto', padding: `${isMobile ? '60px' : '70px'} ${px} ${isMobile ? '80px' : '70px'}`, width: '100%' }}>
          <div style={{ maxWidth: isMobile ? '100%' : '680px' }}>
            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.55 }} style={{ marginBottom: '20px' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', background: 'rgba(14,165,233,0.15)', border: '1px solid rgba(14,165,233,0.35)', color: '#7dd3fc', padding: '5px 14px', borderRadius: '100px', fontFamily: "'Times New Roman', Times, serif", fontSize: '0.8rem', fontWeight: 600, letterSpacing: '0.09em', textTransform: 'uppercase' }}>
                <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#38bdf8', flexShrink: 0 }} />
                {t('southernProvinceRwanda')}
              </span>
            </motion.div>

            <motion.h1 initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.1 }}
              style={{ fontFamily: "'Times New Roman', Times, serif", fontWeight: 600, fontSize: isMobile ? '2.2rem' : isTablet ? '3rem' : '3.6rem', color: '#ffffff', lineHeight: 1.08, letterSpacing: '-0.03em', marginBottom: '14px' }}>
              {t('aiPoweredTbDetection')}<br /><span style={{ color: '#38bdf8' }}>{t('tuberculosisDetection')}</span>
            </motion.h1>

            <motion.p initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.2 }}
              style={{ fontFamily: "'Times New Roman', Times, serif", fontWeight: 300, fontSize: isMobile ? '0.95rem' : '1.1rem', color: 'rgba(255,255,255,0.7)', lineHeight: 1.8, marginBottom: '24px', maxWidth: '520px' }}>
              {t('heroDescription')}
            </motion.p>

            <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.35 }}
              style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
              <button onClick={openRegister} className="hp-btn-primary"
                style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: isMobile ? '11px 22px' : '13px 28px', borderRadius: '10px', fontSize: isMobile ? '1rem' : '1.1rem' }}>
                {t('getStarted')} <ArrowRight size={16} />
              </button>
              <button onClick={openLogin} className="hp-btn-ghost"
                style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: isMobile ? '10px 20px' : '12px 24px', borderRadius: '10px', fontSize: isMobile ? '1rem' : '1.1rem' }}>
                <LogIn size={15} /> {t('signIn')}
              </button>
            </motion.div>
          </div>
        </div>

        <div style={{ position: 'absolute', bottom: isMobile ? '55px' : '45px', left: '50%', transform: 'translateX(-50%)', display: 'flex', gap: '8px', alignItems: 'center' }}>
          {slides.map((_, i) => (
            <button key={i} onClick={() => setCurrentSlide(i)} className={`hp-slide-dot ${i === currentSlide ? 'active' : ''}`} style={{ width: i === currentSlide ? 28 : 7 }} />
          ))}
        </div>
      </div>

      <div style={{ padding: isMobile ? '64px 0 80px' : '100px 0 120px', background: '#f8fafc' }}>
        <div style={{ maxWidth: '1280px', margin: '0 auto', padding: `0 ${px}` }}>
          <div style={{ textAlign: 'center', marginBottom: isMobile ? '40px' : '60px' }}>
            <motion.div initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} viewport={{ once: true }}>
              <p style={{ fontFamily: "'Times New Roman', Times, serif", fontSize: '0.85rem', fontWeight: 600, letterSpacing: '0.15em', textTransform: 'uppercase', color: '#0ea5e9', marginBottom: '10px' }}>{t('whatWeOffer')}</p>
              <h2 style={{ fontFamily: "'Times New Roman', Times, serif", fontWeight: 600, fontSize: isMobile ? '2.2rem' : isTablet ? '2.8rem' : '3.2rem', color: '#0f172a', letterSpacing: '-0.03em', lineHeight: 1.15, marginBottom: '14px' }}>
                {t('powerfulFeaturesForModernHealthcare')}
              </h2>
              <p style={{ fontFamily: "'Times New Roman', Times, serif", fontSize: '1.1rem', color: '#64748b', maxWidth: '460px', margin: '0 auto', lineHeight: 1.75 }}>
                {t('featuresSubtitle')}
              </p>
            </motion.div>
          </div>

          <div className="hp-features-grid">
            {features.map((f, i) => (
              <motion.div key={i} className="hp-feature-card"
                style={{ padding: isMobile ? '26px 20px' : '36px 28px', borderRadius: '16px', '--accent': f.accent }}
                initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: isMobile ? 0 : i * 0.09 }} viewport={{ once: true }}>
                <div style={{ width: 48, height: 48, borderRadius: '12px', background: `${f.accent}18`, border: `1px solid ${f.accent}30`, display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '20px' }}>
                  <f.icon size={21} color={f.accent} />
                </div>
                <h3 style={{ fontFamily: "'Times New Roman', Times, serif", fontWeight: 700, fontSize: '1.2rem', color: '#0f172a', marginBottom: '10px', letterSpacing: '-0.01em' }}>{t(f.titleKey)}</h3>
                <p style={{ fontFamily: "'Times New Roman', Times, serif", fontSize: '1rem', color: '#64748b', lineHeight: 1.75 }}>{t(f.descriptionKey)}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </div>

      <div style={{ padding: isMobile ? '64px 0' : '100px 0', background: '#ffffff' }}>
        <div style={{ maxWidth: '1280px', margin: '0 auto', padding: `0 ${px}` }}>
          <div className="hp-benefits-layout">
            <motion.div initial={{ opacity: 0, x: -28 }} whileInView={{ opacity: 1, x: 0 }} transition={{ duration: 0.6 }} viewport={{ once: true }}>
              <p style={{ fontFamily: "'Times New Roman', Times, serif", fontSize: '0.85rem', fontWeight: 600, letterSpacing: '0.15em', textTransform: 'uppercase', color: '#0ea5e9', marginBottom: '12px' }}>{t('whyItMatters')}</p>
              <h2 style={{ fontFamily: "'Times New Roman', Times, serif", fontWeight: 600, fontSize: isMobile ? '2.2rem' : '2.8rem', color: '#0f172a', letterSpacing: '-0.03em', lineHeight: 1.18, marginBottom: '16px' }}>
                {t('whyAiBasedTriageMatters')}
              </h2>
              <p style={{ fontFamily: "'Times New Roman', Times, serif", fontSize: '1.1rem', color: '#64748b', lineHeight: 1.8, marginBottom: '28px' }}>
                {t('benefitsDesc')}
              </p>
              <button onClick={openRegister} className="hp-btn-primary"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '12px 26px', borderRadius: '9px', fontSize: '1rem' }}>
                {t('startToday')} <ArrowRight size={15} />
              </button>
            </motion.div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {benefits.map((b, i) => (
                <motion.div key={i} className="hp-benefit-card"
                  style={{ display: 'flex', alignItems: 'center', gap: '16px', padding: '16px 20px', borderRadius: '12px', background: '#fff' }}
                  initial={{ opacity: 0, x: 28 }} whileInView={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.45, delay: isMobile ? 0 : i * 0.07 }} viewport={{ once: true }}>
                  <span style={{ fontFamily: "'Times New Roman', Times, serif", fontWeight: 800, fontSize: '0.9rem', color: '#0ea5e9', letterSpacing: '0.05em', flexShrink: 0, width: 30 }}>{b.num}</span>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontFamily: "'Times New Roman', Times, serif", fontWeight: 700, fontSize: '1rem', color: '#0f172a', marginBottom: '2px' }}>{t(b.titleKey)}</div>
                    <div style={{ fontFamily: "'Times New Roman', Times, serif", fontSize: '0.9rem', color: '#64748b' }}>{t(b.descriptionKey)}</div>
                  </div>
                  <CheckCircle size={15} color="#0ea5e9" style={{ flexShrink: 0, opacity: 0.5 }} />
                </motion.div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <footer style={{ width: '100%', background: '#0a0e14', borderTop: '1px solid rgba(56,189,248,0.1)', padding: isMobile ? '20px 1.5rem' : '15px 48px', flexShrink: 0 }}>
        <div className="hp-footer-inner">
          <div style={{ display: 'flex', alignItems: 'center', gap: '9px', flexShrink: 0 }}>
            <div style={{ width: 28, height: 30, borderRadius: '7px', background: 'linear-gradient(135deg,#0ea5e9,#2563eb)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Activity size={14} color="#fff" />
            </div>
            <span style={{ fontFamily: "'Times New Roman', Times, serif", fontWeight: 700, fontSize: '1rem', color: '#ffffff' }}>
              {t('tbDetection')} <span style={{ color: '#38bdf8' }}>{t('ai')}</span>
            </span>
          </div>

          <div className="hp-footer-links" style={{ display: 'flex', alignItems: 'center', gap: '20px', flexWrap: 'wrap' }}>
            <button onClick={() => navigate('/about')} className="hp-footer-link">{t('about')}</button>
            <button onClick={openLogin} className="hp-footer-link">{t('login')}</button>
            <button onClick={openRegister} className="hp-footer-link">{t('register')}</button>
            {!isMobile && (
              <span style={{ color: 'rgba(255, 255, 255, 0.28)', fontSize: '0.9rem', fontFamily: "'Times New Roman', Times, serif" }}>
                info@hospital.rw · +250 788 882 690
              </span>
            )}
          </div>

          <p style={{ fontFamily: "'Times New Roman', Times, serif", fontSize: '0.85rem', color: 'rgba(56, 173, 223, 0.72)', margin: 0, whiteSpace: isMobile ? 'normal' : 'nowrap', textAlign: isMobile ? 'center' : 'right' }}>
            © {new Date().getFullYear()} · {t('southernProvinceRwanda')}
          </p>
        </div>
      </footer>
    </div>
  );
};

export default HomePage;