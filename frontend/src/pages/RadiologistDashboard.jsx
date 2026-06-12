import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import LanguageSwitcher from '../components/LanguageSwitcher';
import { useDropzone } from 'react-dropzone';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faSignOutAlt, faUser, faSearch,
  faTimes, faCheck, faTrash, faEye, faUserMd,
  faClock, faCheckCircle, faExclamationCircle,
  faSpinner, faRedo, faFilter, faListAlt,
  faFileMedicalAlt, faChevronDown,
  faChevronUp, faCloudUploadAlt, faUserCheck, faHistory,
  faInfoCircle, faHospitalAlt, faEnvelope, faPhone,
  faUserInjured, faSync,
  faMicroscope, faLungs,
} from '@fortawesome/free-solid-svg-icons';
import { useToast } from '../hooks/useToast';

const styles = `
  *,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
  ::-webkit-scrollbar{width:5px;height:5px}
  ::-webkit-scrollbar-track{background:#f1f5f9;border-radius:8px}
  ::-webkit-scrollbar-thumb{background:#0d9488;border-radius:8px}
  .rd-root{font-family:var(--font-sans);min-height:100vh;background:var(--c-surface-2);color:var(--c-ink);display:flex;flex-direction:column}
  .rd-stats-row{display:grid;grid-template-columns:repeat(4,1fr);gap:16px;padding:20px 28px 0}
  .rd-stat-card{background:var(--c-surface);border-radius:16px;padding:14px 16px;display:flex;align-items:center;justify-content:space-between;box-shadow:0 1px 2px rgba(0,0,0,0.04);transition:all 0.2s;border:1px solid #eef2f6;cursor:pointer}
  .rd-stat-card:hover{transform:translateY(-2px);box-shadow:0 4px 12px rgba(0,0,0,0.08)}
  .rd-stat-num{font-size:26px;font-weight:800;color:var(--c-ink);line-height:1.2}
  .rd-stat-label{font-size:10px;color:#64748b;margin-top:4px;font-weight:600;text-transform:uppercase;letter-spacing:0.3px}
  .rd-stat-icon{width:40px;height:40px;border-radius:12px;display:flex;align-items:center;justify-content:center;font-size:16px;background:rgba(13,148,136,0.1)}
  .rd-body{display:grid;grid-template-columns:340px 1fr;gap:20px;padding:20px 28px;flex:1}
  .rd-panel{background:var(--c-surface);border-radius:16px;overflow:hidden;box-shadow:0 1px 2px rgba(0,0,0,0.04);border:1px solid #eef2f6}
  .rd-panel-hd{display:flex;align-items:center;justify-content:space-between;padding:12px 16px;background:var(--c-surface);border-bottom:1px solid #eef2f6}
  .rd-panel-hd h3{font-size:12px;font-weight:700;color:var(--c-ink);display:flex;align-items:center;gap:6px}
  .rd-panel-hd h3 .hd-icon{color:#0d9488;font-size:13px}
  .rd-search-box{padding:12px 16px;border-bottom:1px solid #eef2f6}
  .rd-search-wrap{display:flex;align-items:center;gap:8px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:6px 12px}
  .rd-search-wrap:focus-within{border-color:#0d9488;box-shadow:0 0 0 2px rgba(13,148,136,0.1);background:var(--c-surface)}
  .rd-search-wrap input{flex:1;background:none;border:none;outline:none;font-size:12px;color:var(--c-ink)}
  .rd-search-wrap input::placeholder{color:#94a3b8}
  .rd-patient-list{max-height:440px;overflow-y:auto}
  .rd-patient-item{display:flex;align-items:center;gap:10px;padding:10px 16px;cursor:pointer;border-bottom:1px solid #f1f5f9}
  .rd-patient-item:hover{background:#f8fafc}
  .rd-patient-item.selected{background:#f0f4fe;border-left:3px solid #0d9488}
  .rd-pt-avatar{width:36px;height:36px;border-radius:10px;background:linear-gradient(135deg,#0d9488,#764ba2);display:flex;align-items:center;justify-content:center;color:#fff;font-size:13px;flex-shrink:0}
  .rd-pt-info{flex:1;min-width:0}
  .rd-pt-name{font-size:12px;font-weight:700;color:var(--c-ink);margin-bottom:2px}
  .rd-pt-id{font-size:9px;color:#94a3b8;font-family:monospace}
  .rd-xray-count{font-size:9px;padding:2px 6px;background:rgba(13,148,136,0.1);border-radius:12px;color:#0d9488;font-weight:700;white-space:nowrap;flex-shrink:0}
  .rd-status-dot{width:7px;height:7px;border-radius:50%;flex-shrink:0}
  .sd-pending{background:#f59e0b}
  .sd-uploaded{background:#3b82f6}
  .sd-analyzed{background:#10b981}
  .rd-needs-xray-badge{display:inline-flex;align-items:center;gap:3px;font-size:8px;padding:2px 6px;background:#fef3c7;border:1px solid #fde68a;border-radius:12px;color:#d97706;font-weight:700;white-space:nowrap;flex-shrink:0}
  .rd-upload-zone{border:2px dashed #e2e8f0;border-radius:14px;padding:20px;display:flex;flex-direction:column;align-items:center;gap:8px;cursor:pointer;background:#fafbfc}
  .rd-upload-zone:hover,.rd-upload-zone.drag-active{border-color:#0d9488;background:rgba(13,148,136,0.02)}
  .rd-upload-zone .uz-icon{width:44px;height:44px;border-radius:22px;background:linear-gradient(135deg,#0d9488,#764ba2);display:flex;align-items:center;justify-content:center;font-size:18px;color:#fff}
  .rd-upload-zone h4{font-size:12px;font-weight:700;margin:0}
  .rd-upload-zone p{font-size:10px;color:#64748b;margin:0}
  .file-types{display:flex;gap:4px;margin-top:2px;flex-wrap:wrap;justify-content:center}
  .file-type-chip{padding:2px 6px;border-radius:10px;background:#f1f5f9;font-size:9px;color:#475569;font-weight:500}
  .rd-form-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}
  .rd-fld{display:flex;flex-direction:column;gap:4px}
  .rd-fld.full{grid-column:1/-1}
  .rd-fld label{font-size:10px;font-weight:700;color:#475569;display:flex;align-items:center;gap:4px;text-transform:uppercase}
  .rd-fld label svg{color:#0d9488;font-size:10px}
  .rd-input{background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:7px 10px;font-size:12px;color:var(--c-ink);outline:none}
  .rd-input:focus{border-color:#0d9488;box-shadow:0 0 0 2px rgba(13,148,136,0.1);background:var(--c-surface)}
  .rd-submit-btn{display:flex;align-items:center;justify-content:center;gap:6px;width:100%;padding:9px;background:linear-gradient(135deg,#0d9488,#764ba2);border:none;border-radius:10px;font-size:12px;font-weight:700;color:#fff;cursor:pointer}
  .rd-submit-btn:hover:not(:disabled){transform:translateY(-1px);box-shadow:0 2px 8px rgba(13,148,136,0.4)}
  .rd-submit-btn:disabled{opacity:0.6;cursor:not-allowed}
  .rd-file-preview{display:flex;align-items:center;gap:10px;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:10px;padding:8px 12px}
  .rd-file-preview img{width:40px;height:40px;border-radius:8px;object-fit:cover}
  .rd-file-preview .fp-name{font-size:11px;font-weight:700}
  .rd-file-preview .fp-size{font-size:9px;color:#64748b}
  .rd-file-preview .fp-remove{background:rgba(220,38,38,0.1);border:none;border-radius:8px;padding:4px 10px;color:#dc2626;cursor:pointer;font-size:10px;font-weight:600}
  .rd-progress-bar{height:3px;border-radius:3px;background:#e2e8f0;overflow:hidden;margin-top:4px}
  .rd-progress-fill{height:100%;border-radius:3px;background:linear-gradient(90deg,#0d9488,#764ba2)}
  .rd-tab-bar{display:flex;gap:2px;padding:10px 16px 0;border-bottom:1px solid #eef2f6}
  .rd-tab{padding:6px 14px;border-radius:8px 8px 0 0;font-size:11px;font-weight:600;cursor:pointer;border:none;background:none;color:#94a3b8}
  .rd-tab:hover{color:#0d9488}
  .rd-tab.active{color:#0d9488;background:rgba(13,148,136,0.08)}
  .rd-filter-row{display:flex;align-items:center;gap:8px;padding:10px 16px;background:#f8fafc;border-bottom:1px solid #eef2f6}
  .rd-filter-label{font-size:10px;color:#64748b;display:flex;align-items:center;gap:4px;font-weight:700}
  .rd-filter-row select{background:var(--c-surface);border:1px solid #e2e8f0;border-radius:6px;padding:4px 8px;font-size:10px;color:var(--c-ink)}
  .rd-table-wrap{overflow-x:auto}
  table.rd-table{width:100%;border-collapse:collapse}
  .rd-table th{padding:10px 12px;text-align:left;font-size:10px;font-weight:700;color:#64748b;text-transform:uppercase;background:#f8fafc;border-bottom:1px solid #e2e8f0}
  .rd-table td{padding:10px 12px;font-size:11px;color:#334155;border-bottom:1px solid #f1f5f9}
  .rd-table tbody tr:hover{background:#f8fafc}
  .rd-thumb{width:32px;height:32px;border-radius:6px;object-fit:cover;border:1px solid #e2e8f0;cursor:pointer}
  .rd-badge{display:inline-flex;align-items:center;gap:4px;padding:3px 8px;border-radius:16px;font-size:9px;font-weight:700}
  .rb-pending{background:#fef3c7;color:#d97706}
  .rb-uploaded{background:#dbeafe;color:#3b82f6}
  .rb-analyzed{background:#d1fae5;color:#059669}
  .rd-action-btn{display:inline-flex;align-items:center;gap:4px;padding:4px 8px;border-radius:6px;font-size:9px;font-weight:700;cursor:pointer;border:none}
  .rdb-view{background:rgba(13,148,136,0.1);color:#0d9488}
  .rdb-view:hover{background:rgba(13,148,136,0.2)}
  .rdb-delete{background:rgba(239,68,68,0.08);color:#ef4444}
  .rdb-delete:hover{background:rgba(239,68,68,0.15)}
  .rd-filter-toggle{display:flex;align-items:center;gap:4px;padding:3px 8px;border-radius:12px;font-size:9px;font-weight:700;cursor:pointer;border:1px solid;background:none}
  .rd-filter-toggle.active{background:#fef3c7;border-color:#fde68a;color:#d97706}
  .rd-filter-toggle.inactive{background:#f1f5f9;border-color:#e2e8f0;color:#64748b}
  .rd-needs-xray-banner{display:flex;align-items:center;gap:6px;padding:8px 12px;margin-bottom:12px;background:#fef3c7;border:1px solid #fde68a;border-radius:10px;font-size:10px;color:#b45309;font-weight:600}
  .rd-empty-list{display:flex;flex-direction:column;align-items:center;padding:30px 16px;gap:8px}
  .rd-empty-list .empty-icon{font-size:32px;color:#cbd5e1}
  .rd-empty-list p{font-size:11px;color:#94a3b8}
  .rd-network-error{background:#fef2f2;border:1px solid #fecaca;border-radius:10px;padding:10px 14px;margin:12px;display:flex;align-items:center;gap:10px}
  .rd-retry-btn{background:#dc2626;color:#fff;border:none;padding:5px 12px;border-radius:8px;font-weight:700;cursor:pointer;font-size:10px}
  .rd-xray-overlay{position:fixed;inset:0;z-index:999;background:rgba(0,0,0,0.7);backdrop-filter:blur(4px);display:flex;align-items:center;justify-content:center}
  .rd-xray-modal{background:var(--c-surface);border-radius:20px;padding:20px;max-width:600px;width:90%;position:relative}
  .rd-xray-modal img{width:100%;border-radius:10px}
  .rd-spin{animation:spin 0.6s linear infinite}
  @keyframes spin{to{transform:rotate(360deg)}}
  .rd-topbar{position:sticky;top:0;z-index:100;display:flex;align-items:center;justify-content:space-between;padding:0 28px;height:56px;background:linear-gradient(135deg,#134e4a,#0f766e,#0d9488);box-shadow:0 2px 6px rgba(0,0,0,0.1)}
  .rd-brand{display:flex;align-items:center;gap:8px}
  .rd-brand-icon{width:32px;height:32px;border-radius:8px;background:rgba(255,255,255,0.15);display:flex;align-items:center;justify-content:center;color:#fff;font-size:16px}
  .rd-brand-text h1{font-size:14px;font-weight:700;color:#fff}
  .rd-brand-text span{font-size:9px;color:rgba(255,255,255,0.7)}
  .rd-topbar-actions{display:flex;align-items:center;gap:8px}
  .rd-badge-pill{display:flex;align-items:center;gap:4px;background:none;border:none;padding:3px 6px;font-size:10px;color:rgba(255,255,255,0.8)}
  .rd-badge-pill .dot{width:5px;height:5px;border-radius:50%;background:#10b981;animation:pulse-green 2s infinite}
  @keyframes pulse-green{0%,100%{opacity:1}50%{opacity:0.4}}
  .rd-user-chip{display:flex;align-items:center;gap:6px;background:none;border:none;padding:3px 6px}
  .rd-user-chip .avatar{width:28px;height:28px;border-radius:8px;background:rgba(255,255,255,0.2);display:flex;align-items:center;justify-content:center;font-size:11px;color:#fff}
  .rd-user-chip .uc-name{font-size:11px;color:#fff;font-weight:700}
  .rd-user-chip .uc-role{font-size:8px;color:rgba(255,255,255,0.6)}
  .rd-logout-btn{display:flex;align-items:center;gap:5px;background:rgba(220,38,38,0.8);border:none;border-radius:8px;padding:5px 12px;color:#fff;font-size:10px;font-weight:700;cursor:pointer}
  .rd-logout-btn:hover{background:#dc2626}
  /* Priority badge styles */
  .priority-critical{background:#fef2f2;color:#dc2626;border:1px solid #fecaca}
  .priority-urgent{background:var(--c-surface)beb;color:#f59e0b;border:1px solid #fde68a}
  .priority-normal{background:#f0fdf4;color:#10b981;border:1px solid #bbf7d0}
  .priority-badge{display:inline-flex;align-items:center;gap:4px;padding:2px 8px;border-radius:12px;font-size:9px;font-weight:700}
  @media(max-width:1200px){.rd-body{grid-template-columns:1fr}.rd-stats-row{grid-template-columns:repeat(2,1fr)}}
  @media(max-width:768px){.rd-stats-row{grid-template-columns:1fr}.rd-body{padding:16px}.rd-topbar{padding:0 16px}}
  /* Today-Pending Modal */
  .tp-overlay{position:fixed;inset:0;z-index:200;background:rgba(0,0,0,0.55);backdrop-filter:blur(3px);display:flex;align-items:center;justify-content:center;padding:16px}
  .tp-modal{background:var(--c-surface);border-radius:20px;width:100%;max-width:560px;max-height:82vh;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 20px 60px rgba(0,0,0,0.2)}
  .tp-header{display:flex;align-items:center;justify-content:space-between;padding:16px 20px;background:var(--c-surface)beb;border-bottom:1px solid #fde68a}
  .tp-header-left{display:flex;align-items:center;gap:12px}
  .tp-header-icon{width:42px;height:42px;border-radius:14px;background:#fef3c7;display:flex;align-items:center;justify-content:center;font-size:18px;color:#d97706}
  .tp-header h2{font-size:15px;font-weight:800;color:var(--c-ink);margin:0}
  .tp-header p{font-size:10px;color:#78350f;margin:2px 0 0;font-weight:600}
  .tp-count-badge{background:#f59e0b;color:#fff;border-radius:20px;padding:3px 12px;font-size:13px;font-weight:800}
  .tp-close{background:rgba(245,158,11,0.12);border:none;border-radius:8px;padding:6px 10px;cursor:pointer;color:#92400e;font-size:11px;font-weight:700;display:flex;align-items:center;gap:4px}
  .tp-close:hover{background:rgba(245,158,11,0.22)}
  .tp-search{padding:12px 20px;border-bottom:1px solid #f1f5f9}
  .tp-search-wrap{display:flex;align-items:center;gap:8px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:7px 12px}
  .tp-search-wrap:focus-within{border-color:#f59e0b;background:var(--c-surface);box-shadow:0 0 0 2px rgba(245,158,11,0.12)}
  .tp-search-wrap input{flex:1;background:none;border:none;outline:none;font-size:12px;color:var(--c-ink)}
  .tp-list{flex:1;overflow-y:auto}
  .tp-item{display:flex;align-items:center;gap:12px;padding:12px 20px;border-bottom:1px solid #f1f5f9;cursor:pointer;transition:background 0.15s}
  .tp-item:hover{background:var(--c-surface)beb}
  .tp-avatar{width:38px;height:38px;border-radius:12px;background:linear-gradient(135deg,#f59e0b,#d97706);display:flex;align-items:center;justify-content:center;color:#fff;font-size:14px;flex-shrink:0}
  .tp-info{flex:1;min-width:0}
  .tp-name{font-size:13px;font-weight:700;color:var(--c-ink);margin-bottom:1px}
  .tp-pid{font-size:10px;color:#94a3b8;font-family:monospace}
  .tp-meta{font-size:9px;color:#d97706;font-weight:600;margin-top:2px}
  .tp-select-btn{background:linear-gradient(135deg,#0d9488,#764ba2);color:#fff;border:none;border-radius:8px;padding:6px 14px;font-size:11px;font-weight:700;cursor:pointer;white-space:nowrap}
  .tp-select-btn:hover{opacity:0.88}
  .tp-empty{display:flex;flex-direction:column;align-items:center;padding:40px 20px;gap:8px;color:#94a3b8}
  .tp-empty svg{font-size:36px;color:#fed7aa}
  .tp-empty p{font-size:12px;font-weight:600}
  .tp-xray-pill{display:inline-flex;align-items:center;gap:3px;font-size:9px;padding:2px 7px;border-radius:12px;font-weight:700;white-space:nowrap;margin-top:2px}
  .tp-xray-none{background:#fef3c7;border:1px solid #fde68a;color:#d97706}
  .tp-xray-has{background:#dbeafe;border:1px solid #bfdbfe;color:#3b82f6}
  .tp-footer{padding:10px 20px;background:#fafafa;border-top:1px solid #f1f5f9;display:flex;align-items:center;gap:6px;font-size:10px;color:#64748b;font-weight:600}
`;

const API = import.meta?.env?.VITE_API_URL || 'http://localhost:5000/api';

const getToken = () => localStorage.getItem('authToken') || localStorage.getItem('token') || localStorage.getItem('access_token') || localStorage.getItem('jwt') || '';

const apiFetch = async (path, opts = {}, tok = '', retries = 2) => {
  let lastError;
  for (let i = 0; i <= retries; i++) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 30000);
      const isFormData = opts.body instanceof FormData;
      const headers = {
        ...(!isFormData && { 'Content-Type': 'application/json' }),
        Authorization: `Bearer ${tok || getToken()}`,
        ...(opts.headers || {}),
      };
      const res = await fetch(`${API}${path}`, { ...opts, signal: controller.signal, headers });
      clearTimeout(timeoutId);
      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.error || `HTTP ${res.status}`);
      }
      return await res.json().catch(() => ({}));
    } catch (err) {
      lastError = err;
      if (i === retries) break;
      await new Promise(resolve => setTimeout(resolve, 1000 * Math.pow(2, i)));
    }
  }
  throw lastError;
};

const fmtBytes = (b) => b < 1024 ? `${b} B` : b < 1048576 ? `${(b / 1024).toFixed(1)} KB` : `${(b / 1048576).toFixed(1)} MB`;
const fmtDate = (d) => d ? new Date(d).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';
const maskName = (name) => name?.trim() || '—';

const XrayPreviewModal = ({ src, onClose, t }) => (
  <div className="rd-xray-overlay" onClick={onClose}>
    <div className="rd-xray-modal" onClick={e => e.stopPropagation()}>
      <button onClick={onClose} style={{ position: 'absolute', top: 12, right: 12, background: '#f1f5f9', border: 'none', borderRadius: '6px', padding: '4px 10px', cursor: 'pointer', fontSize: 10, fontWeight: 600 }}><FontAwesomeIcon icon={faTimes} /> {t('close')}</button>
      <h4 style={{ fontSize: 16, fontWeight: 700, marginBottom: 14 }}>{t('xrayImagePreview')}</h4>
      <img src={src} alt="X-Ray Preview" />
    </div>
  </div>
);

const StatCard = ({ icon, color, num, label, t, onClick, tooltip }) => (
  <div className="rd-stat-card" onClick={onClick} title={tooltip}>
    <div className="rd-stat-info">
      <div className="rd-stat-num">{num}</div>
      <div className="rd-stat-label">{label}{onClick ? ' →' : ''}</div>
    </div>
    <div className="rd-stat-icon" style={{ color }}><FontAwesomeIcon icon={icon} /></div>
  </div>
);

// Priority badge component with different colors
const PriorityBadge = ({ priority }) => {
  const getPriorityClass = () => {
    const p = (priority || '').toLowerCase();
    if (p === 'critical') return 'priority-critical';
    if (p === 'urgent') return 'priority-urgent';
    return 'priority-normal';
  };
  
  const getPriorityIcon = () => {
    const p = (priority || '').toLowerCase();
    if (p === 'critical') return faExclamationCircle;
    if (p === 'urgent') return faClock;
    return faCheckCircle;
  };
  
  const getPriorityLabel = () => {
    const p = (priority || '').toLowerCase();
    if (p === 'critical') return 'Critical';
    if (p === 'urgent') return 'Urgent';
    return 'Normal';
  };
  
  return (
    <span className={`priority-badge ${getPriorityClass()}`}>
      <FontAwesomeIcon icon={getPriorityIcon()} style={{ fontSize: 8 }} />
      {getPriorityLabel()}
    </span>
  );
};

// ─── Today-Pending Modal ─────────────────────────────────────────────────────
// Mirrors DashboardPage PendingPatientsModal — shows count + full list of
// patients assigned to this radiologist who still need an X-ray.
const TodayPendingModal = ({ patients, loading, onClose, onSelectPatient, t }) => {
  const [search, setSearch] = useState('');

  const filtered = patients.filter(p =>
    !search ||
    p.name?.toLowerCase().includes(search.toLowerCase()) ||
    p.patient_id?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="tp-overlay" onClick={onClose}>
      <div className="tp-modal" onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div className="tp-header">
          <div className="tp-header-left">
            <div className="tp-header-icon"><FontAwesomeIcon icon={faClock} /></div>
            <div>
              <h2>Pending X-Ray Upload</h2>
              <p>Patients assigned to you who still need a chest X-ray</p>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="tp-count-badge">{loading ? '…' : patients.length}</span>
            <button className="tp-close" onClick={onClose}><FontAwesomeIcon icon={faTimes} /> Close</button>
          </div>
        </div>

        {/* Search */}
        <div className="tp-search">
          <div className="tp-search-wrap">
            <FontAwesomeIcon icon={faSearch} style={{ color: '#94a3b8' }} />
            <input
              placeholder="Search by name or patient ID…"
              value={search}
              onChange={e => setSearch(e.target.value)}
              autoFocus
            />
            {search && <button onClick={() => setSearch('')} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8' }}><FontAwesomeIcon icon={faTimes} /></button>}
          </div>
        </div>

        {/* List */}
        <div className="tp-list">
          {loading ? (
            <div className="tp-empty"><FontAwesomeIcon icon={faSpinner} className="rd-spin" /><p>Loading patients…</p></div>
          ) : filtered.length === 0 ? (
            <div className="tp-empty">
              <FontAwesomeIcon icon={faUserInjured} />
              <p>{search ? 'No patients match your search' : 'No pending X-ray patients'}</p>
              {!search && <span style={{ fontSize: 10, color: '#10b981' }}>All caught up!</span>}
            </div>
          ) : (
            filtered.map((p, i) => {
              const assignedDate = p.assigned_radiologist_at || p.updated_at;
              return (
                <div key={p.patient_id || i} className="tp-item">
                  <div className="tp-avatar"><FontAwesomeIcon icon={faUser} /></div>
                  <div className="tp-info">
                    <div className="tp-name">{p.name || '—'}</div>
                    <div className="tp-pid">{p.patient_id}</div>
                    {assignedDate && (
                      <div className="tp-meta">
                        <FontAwesomeIcon icon={faClock} style={{ marginRight: 3 }} />
                        Assigned {new Date(assignedDate).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                      </div>
                    )}
                    {/* Show existing X-ray count so radiologist knows this is a follow-up */}
                    {p.xray_count > 0
                      ? <span className="tp-xray-pill tp-xray-has">
                          <FontAwesomeIcon icon={faLungs} /> {p.xray_count} existing X-ray{p.xray_count !== 1 ? 's' : ''} new needed
                        </span>
                      : <span className="tp-xray-pill tp-xray-none">
                          <FontAwesomeIcon icon={faClock} /> No X-ray yet
                        </span>
                    }
                  </div>
                  {(p.gender || p.age) && (
                    <div style={{ fontSize: 10, color: '#64748b', textAlign: 'center', marginRight: 8 }}>
                      {p.age && <div style={{ fontWeight: 700 }}>{p.age} yrs</div>}
                      {p.gender && <div>{p.gender}</div>}
                    </div>
                  )}
                  <button
                    className="tp-select-btn"
                    onClick={() => { onSelectPatient(p); onClose(); }}
                  >
                    <FontAwesomeIcon icon={faCloudUploadAlt} style={{ marginRight: 4 }} />
                    Upload X-Ray
                  </button>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        {!loading && patients.length > 0 && (
          <div className="tp-footer">
            <FontAwesomeIcon icon={faExclamationCircle} style={{ color: '#f59e0b' }} />
            {(() => {
              const noXray  = patients.filter(p => !p.xray_count || p.xray_count === 0).length;
              const hasXray = patients.length - noXray;
              const prefix  = filtered.length < patients.length
                ? `Showing ${filtered.length} of ${patients.length}`
                : `${patients.length}`;
              const parts   = [
                noXray  > 0 && `${noXray} need first X-ray`,
                hasXray > 0 && `${hasXray} need follow-up`,
              ].filter(Boolean).join(', ');
              return `${prefix} patient${patients.length !== 1 ? 's' : ''} — ${parts}`;
            })()}
          </div>
        )}
      </div>
    </div>
  );
};

const RadiologistDashboard = () => {
  const toast = useToast();
  const { user, logout, token: ctxToken, updateUser } = useAuth();
  const { t, language: currentLang, setLanguage } = useLanguage();
  const navigate = useNavigate();

  const toastRef = useRef(toast);
  const tRef = useRef(t);
  toastRef.current = toast;
  tRef.current = t;

  const authFetch = useCallback(async (path, opts = {}) => {
    const tok = ctxToken || getToken();
    if (!tok) throw new Error('No authentication token available');
    try {
      return await apiFetch(path, opts, tok);
    } catch (err) {
      if (err.message.includes('401')) {
        toastRef.current.error(tRef.current('sessionExpiredPleaseLoginAgain'));
        logout();
        navigate('/login');
      }
      throw err;
    }
  }, [ctxToken, logout, navigate]);

  const [patients, setPatients] = useState([]);
  const [patientsLoading, setPatientsLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [viewOnlyPatient, setViewOnlyPatient] = useState(false); // true = My Patients (no upload)
  const [networkError, setNetworkError] = useState(false);
  const [queue, setQueue] = useState([]);
  const [queueLoading, setQueueLoading] = useState(false);
  const [queueFilter, setQueueFilter] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  const [activeTab, setActiveTab] = useState('all');
  const [queueVisible, setQueueVisible] = useState(true);
  const [previewSrc, setPreviewSrc] = useState(null);
  const [uploadFile, setUploadFile] = useState(null);
  const [uploadPreview, setUploadPreview] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [form, setForm] = useState({ patient_id: '', xray_type: 'PA Chest' });
  const [stats, setStats] = useState({ total_patients: 0, pending_xrays: 0, uploaded_today: 0, completed_total: 0 });
  const [showNeedsXray, setShowNeedsXray] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [showTodayPendingModal, setShowTodayPendingModal] = useState(false);
  const [modalSearch, setModalSearch] = useState('');
  const autoRefreshIntervalRef = useRef(null);

  // Today-pending: mirrors DashboardPage myStats.pending / PendingPatientsModal pattern
  // Source: /api/radiologist/today-pending  (patients assigned TODAY with no X-ray yet)
  const [todayPendingPatients, setTodayPendingPatients] = useState([]);
  const [todayPendingLoading, setTodayPendingLoading] = useState(false);

  const loadPatients = useCallback(async (silent = false) => {
    if (!silent) setPatientsLoading(true);
    setNetworkError(false);
    try {
      const data = await authFetch('/radiologist/patients');
      setPatients(data.patients || []);
    } catch (err) {
      setNetworkError(true);
      if (!silent) toastRef.current.error(tRef.current('failedToLoadPatients'));
    } finally {
      if (!silent) setPatientsLoading(false);
    }
  }, [authFetch]);

  // Mirror of DashboardPage loadMyStats() — fetches today's pending X-ray patients
  const loadTodayPending = useCallback(async (silent = false) => {
    if (!silent) setTodayPendingLoading(true);
    try {
      const data = await authFetch('/radiologist/today-pending');
      setTodayPendingPatients(data.patients || []);
    } catch (err) {
      if (!silent) toastRef.current.error('Failed to load today\'s pending patients');
    } finally {
      if (!silent) setTodayPendingLoading(false);
    }
  }, [authFetch]);

  const loadQueue = useCallback(async (silent = false) => {
    if (!silent) setQueueLoading(true);
    try {
      const data = await authFetch('/radiologist/queue');
      setQueue(data.queue || []);
      if (data.stats) setStats(data.stats);
    } catch (err) {
      if (!silent) toastRef.current.error(tRef.current('failedToLoadQueue'));
    } finally {
      if (!silent) setQueueLoading(false);
    }
  }, [authFetch]);

  const refreshData = useCallback(async () => {
    await Promise.all([loadPatients(true), loadQueue(true), loadTodayPending(true)]);
  }, [loadPatients, loadQueue, loadTodayPending]);

  useEffect(() => {
    if (autoRefresh) {
      autoRefreshIntervalRef.current = setInterval(() => {
        if (document.visibilityState !== 'hidden') refreshData();
      }, 1000);
    }
    return () => { if (autoRefreshIntervalRef.current) clearInterval(autoRefreshIntervalRef.current); };
  }, [autoRefresh, refreshData]);

  useEffect(() => { loadPatients(); loadQueue(); loadTodayPending(); }, [loadPatients, loadQueue, loadTodayPending]);
  useEffect(() => { if (selectedPatient && !viewOnlyPatient) setForm(f => ({ ...f, patient_id: selectedPatient.patient_id })); }, [selectedPatient, viewOnlyPatient]);

  const onDrop = useCallback((accepted) => {
    const file = accepted[0];
    if (file) { setUploadFile(file); setUploadPreview(URL.createObjectURL(file)); }
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop, accept: { 'image/*': ['.png', '.jpg', '.jpeg', '.bmp'] },
    maxFiles: 1, maxSize: 16 * 1024 * 1024,
    onDropRejected: () => toast.error(t('invalidFile')),
  });

  const patientExists = (patientId) => patients.some(p => p.patient_id === patientId);

  const handleUpload = async () => {
    if (!uploadFile) return toast.error(t('pleaseSelectXray'));
    if (!form.patient_id.trim()) return toast.error(t('pleaseEnterPatientId'));
    if (!patientExists(form.patient_id.trim())) return toast.error(t('patientNotFoundPleaseCheckId'));

    setUploading(true);
    setUploadProgress(0);
    const fd = new FormData();
    fd.append('xray_image', uploadFile);
    fd.append('patient_id', form.patient_id.trim());
    fd.append('xray_type', form.xray_type);
    if (selectedPatient?.assigned_to_id) fd.append('assigned_doctor_id', selectedPatient.assigned_to_id);

    const tick = setInterval(() => setUploadProgress(p => (p < 85 ? p + 12 : p)), 300);
    try {
      await authFetch('/radiologist/upload-xray', { method: 'POST', body: fd });
      clearInterval(tick);
      setUploadProgress(100);
      toast.success(t('xrayUploadedAndAssigned'));
      setUploadFile(null);
      setUploadPreview(null);
      setForm({ patient_id: '', xray_type: 'PA Chest' });
      setSelectedPatient(null);
      await refreshData();
    } catch (err) {
      clearInterval(tick);
      setUploadProgress(0);
      toast.error(t('uploadFailed'));
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await authFetch(`/radiologist/xray/${id}`, { method: 'DELETE' });
      toast.success(t('xrayRecordRemoved'));
      setConfirmDeleteId(null);
      await loadQueue();
    } catch (err) {
      toast.error(t('deleteFailed'));
    }
  };

  const handleLogout = () => { logout(); navigate('/login'); };
  const handleManualRefresh = async () => { await refreshData(); toast.success(t('dataRefreshed'), { duration: 1500 }); };

  // pendingUploadCount = all-time patients with no xray (for context)
  // todayPendingCount  = TODAY's patients needing X-ray (from API, matches DashboardPage pattern)
  const pendingUploadCount = todayPendingPatients.length;  // stat card shows today's count

  // When "Needs X-ray — Today" is active, show the API-sourced todayPendingPatients list
  // (same source as the "PENDING X-RAY UPLOAD" stat card) — mirrors DashboardPage PendingPatientsModal
  // When inactive, show the full radiologist patient list filtered by search
  const filteredPatients = showNeedsXray
    ? todayPendingPatients.filter(p =>
        !searchQuery ||
        p.patient_id?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.name?.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : patients.filter(p =>
        !searchQuery ||
        p.patient_id?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.name?.toLowerCase().includes(searchQuery.toLowerCase())
      );

  const filteredQueue = queue.filter(q => {
    if (activeTab === 'pending') return q.status === 'pending';
    if (activeTab === 'uploaded') return q.status === 'uploaded';
    if (activeTab === 'analyzed') return q.status === 'analyzed' || q.status === 'completed';
    return true;
  }).filter(q => {
    if (!queueFilter) return true;
    const triage = (q.triage_level || '').toLowerCase();
    const priority = (q.priority || '').toLowerCase();
    return triage === queueFilter || priority === queueFilter;
  });

  const getStatusClass = (s) => {
    if (!s || s === 'pending') return 'rb-pending';
    if (s === 'uploaded') return 'rb-uploaded';
    return 'rb-analyzed';
  };

  return (
    <>
      <style>{styles}</style>
      <div className="rd-root">
        <div className="rd-topbar">
          <div className="rd-brand">
            <div className="rd-brand-icon"><FontAwesomeIcon icon={faMicroscope} /></div>
            <div className="rd-brand-text"><h1>{t('RadioLogic')} {t('workstation')}</h1><span>{t('TB Detection Xray Intelligence')}</span></div>
          </div>
          <div className="rd-topbar-actions">
            <button onClick={() => setAutoRefresh(v => !v)} className="rd-badge-pill"><FontAwesomeIcon icon={faSync} className={autoRefresh ? 'rd-spin' : ''} /><span>Auto {autoRefresh ? 'ON' : 'OFF'}</span></button>
            <button onClick={handleManualRefresh} className="rd-badge-pill"><FontAwesomeIcon icon={faRedo} /><span>{t('refresh')}</span></button>
            <div className="rd-badge-pill"><div className="dot" /><span>{t('radiologistPortal')}</span></div>
            <LanguageSwitcher theme="dark" />
            <div className="rd-user-chip">
              <div className="avatar" style={{ overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                {user?.avatar ? <img src={user.avatar} alt="avatar" style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '50%' }} /> : <FontAwesomeIcon icon={faUserMd} />}
              </div>
              <div><div className="uc-name">{user?.name || user?.username || t('radiologist')}</div><div className="uc-role">{user?.role || t('radiologist')}</div></div>
            </div>
            <button className="rd-logout-btn" onClick={handleLogout}><FontAwesomeIcon icon={faSignOutAlt} /> {t('logout')}</button>
          </div>
        </div>

        <div className="rd-stats-row">
          <StatCard icon={faUserInjured} color="#0d9488" num={stats.total_patients} label={t('totalPatients')} t={t} />
          <StatCard
            icon={faClock} color="#f59e0b"
            num={todayPendingLoading ? '…' : pendingUploadCount}
            label="PENDING X-RAY UPLOAD"
            t={t}
            tooltip={`${pendingUploadCount} patient(s) need X-ray — click to view list`}
            onClick={() => { setShowTodayPendingModal(true); setModalSearch(''); }}
          />
          <StatCard icon={faCloudUploadAlt} color="#8b5cf6" num={stats.uploaded_today} label={t('uploadedToday')} t={t} />
          <StatCard icon={faCheckCircle} color="#10b981" num={stats.completed_total} label={t('analysesCompleted')} t={t} />
        </div>

        <div className="rd-body">
          <div className="rd-left">
            <div className="rd-panel">
              <div className="rd-panel-hd">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', flexWrap: 'wrap', gap: 8 }}>
                  <span style={{ fontSize: 12, fontWeight: 700, color: '#334155', display: 'flex', alignItems: 'center', gap: 6 }}>
                    <FontAwesomeIcon icon={faListAlt} style={{ color: '#0d9488' }} /> My Patients
                  </span>
                  <button
                    className={`rd-filter-toggle ${showNeedsXray ? 'active' : 'inactive'}`}
                    onClick={() => { setShowNeedsXray(v => !v); setSearchQuery(''); }}
                  >
                    <FontAwesomeIcon icon={faClock} /> Needs X-ray — Today
                    {pendingUploadCount > 0 && <span style={{ marginLeft: 3 }}>({pendingUploadCount})</span>}
                  </button>
                </div>
              </div>
              {showNeedsXray && (
                <div style={{ padding: '6px 12px', background: '#fef3c7', borderBottom: '1px solid #fde68a', display: 'flex', alignItems: 'center', gap: 6, fontSize: 10, color: '#b45309', fontWeight: 600 }}>
                  <FontAwesomeIcon icon={faExclamationCircle} />
                  Showing {pendingUploadCount} patient{pendingUploadCount !== 1 ? 's' : ''} assigned today needing chest X-ray
                </div>
              )}
              {/* ── My Patients list ── */}
              <div className="rd-search-box">
                <div className="rd-search-wrap"><FontAwesomeIcon icon={faSearch} /><input placeholder={t('searchByPatientIdOrName')} value={searchQuery} onChange={e => setSearchQuery(e.target.value)} />{searchQuery && <button onClick={() => setSearchQuery('')}><FontAwesomeIcon icon={faTimes} /></button>}</div>
              </div>
              {networkError && <div className="rd-network-error"><FontAwesomeIcon icon={faExclamationCircle} /><div style={{ flex: 1 }}><strong>{t('connectionError')}</strong><p style={{ fontSize: 10 }}>{t('cannotConnectToBackendServer')}</p></div><button onClick={() => { loadPatients(); loadQueue(); loadTodayPending(); }} className="rd-retry-btn"><FontAwesomeIcon icon={faRedo} /> {t('retry')}</button></div>}
              <div className="rd-patient-list">
                {(showNeedsXray ? todayPendingLoading : patientsLoading)
                  ? <div className="rd-empty-list"><FontAwesomeIcon icon={faSpinner} className="rd-spin" style={{ fontSize: 24 }} /><p>{t('loadingPatients')}</p></div>
                  : filteredPatients.length === 0
                    ? <div className="rd-empty-list"><FontAwesomeIcon icon={faUserInjured} className="empty-icon" /><p>{searchQuery ? t('noData') : showNeedsXray ? 'No patients assigned today need an X-ray' : 'No patients assigned'}</p></div>
                : filteredPatients.map(p => {
                  const needsXray = !p.xray_count || p.xray_count === 0;
                  return (
                    <div key={p.patient_id} className={`rd-patient-item${selectedPatient?.patient_id === p.patient_id ? ' selected' : ''}`} onClick={() => { setSelectedPatient(p); setViewOnlyPatient(true); setUploadFile(null); setUploadPreview(null); setForm({ patient_id: '', xray_type: 'PA Chest' }); }}>
                      <div className="rd-pt-avatar"><FontAwesomeIcon icon={faUser} /></div>
                      <div className="rd-pt-info"><div className="rd-pt-name">{maskName(p.name)}</div><div className="rd-pt-id">{p.patient_id}</div></div>
                      {needsXray ? <span className="rd-needs-xray-badge"><FontAwesomeIcon icon={faClock} /> {t('needsXray')}</span> : <span className="rd-xray-count">{p.xray_count} {p.xray_count !== 1 ? t('xrays') : t('xray')}</span>}
                      <div className={`rd-status-dot sd-${p.xray_status === 'uploaded' ? 'uploaded' : p.xray_status === 'analyzed' ? 'analyzed' : 'pending'}`} />
                    </div>
                  );
                })}
              </div>
            </div>

            {selectedPatient && (() => {
              const patientXrays = queue.filter(q => q.patient_id === selectedPatient.patient_id);
              // Mirror DashboardPage: check if this patient is in today's pending list
              const isFromTodayPending = todayPendingPatients.some(p => p.patient_id === selectedPatient.patient_id);
              const assignedDate = selectedPatient.updated_at || selectedPatient.registered_at;
              const assignedToday = assignedDate && new Date(assignedDate).toDateString() === new Date().toDateString();
              return (
                <div className="rd-panel" style={{ padding: '16px' }}>
                  {/* Banner: mirrors DashboardPage "verified" / pending indicator */}
                  {(
                    <div className="rd-needs-xray-banner" style={{ justifyContent: 'space-between' }}>
                      <span><FontAwesomeIcon icon={faExclamationCircle} /> {selectedPatient.xray_count > 0 ? `Follow-up X-ray needed (has ${selectedPatient.xray_count} existing)` : 'Chest X-ray required — none yet'}</span>
                      {(isFromTodayPending || assignedToday) && (
                        <span style={{ fontSize: 8, background: '#fbbf24', color: '#78350f', padding: '2px 6px', borderRadius: 8, fontWeight: 700 }}>ASSIGNED TODAY</span>
                      )}
                    </div>
                  )}

                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12, marginTop: 8 }}>
                    <div style={{ width: 40, height: 40, borderRadius: 12, background: 'linear-gradient(135deg,#0d9488,#764ba2)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: 16 }}>
                      <FontAwesomeIcon icon={faUser} />
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 13, fontWeight: 700 }}>{maskName(selectedPatient.name)}</div>
                      <div style={{ fontSize: 10, color: '#0d9488', fontFamily: 'monospace' }}>{selectedPatient.patient_id}</div>
                    </div>
                    <button onClick={() => setSelectedPatient(null)} style={{ background: '#f1f5f9', border: 'none', borderRadius: 8, padding: '5px 8px', cursor: 'pointer' }}>
                      <FontAwesomeIcon icon={faTimes} />
                    </button>
                  </div>

                  {/* Patient info grid — mirrors DashboardPage patient info section */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    {[
                      { label: t('gender'), value: selectedPatient.gender || '—' },
                      { label: t('age'), value: selectedPatient.age ? `${selectedPatient.age} ${t('yrs')}` : '—' },
                      { label: t('xrays'), value: selectedPatient.xray_count || 0 },
                      { label: 'Assigned', value: assignedDate ? fmtDate(assignedDate) : '—' },
                    ].map(({ label, value }) => (
                      <div key={label} style={{ background: '#f8fafc', borderRadius: 10, padding: '6px 10px' }}>
                        <div style={{ fontSize: 8, color: '#64748b', fontWeight: 700, textTransform: 'uppercase' }}>{label}</div>
                        <div style={{ fontSize: 12, fontWeight: 700 }}>{value}</div>
                      </div>
                    ))}
                  </div>

                  {/* Assignment context — Doctor/Nurse by Receptionist, Radiologist by Doctor/Nurse */}
                  {(selectedPatient.assigned_to_name || selectedPatient.assigned_radiologist_name) && (
                    <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>

                      {/* Doctor / Nurse — assigned by Receptionist */}
                      {selectedPatient.assigned_to_name && (
                        <div style={{ background: '#f0f4fe', border: '1px solid #c7d2fe', borderRadius: 10, padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 6 }}>
                          <div style={{ fontSize: 9, fontWeight: 700, color: '#0d9488', textTransform: 'uppercase', letterSpacing: '0.6px', display: 'flex', alignItems: 'center', gap: 5 }}>
                            <FontAwesomeIcon icon={faUserCheck} /> Assigned by Receptionist
                          </div>
                          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8, background: '#fff', borderRadius: 8, padding: '8px 10px', border: '1px solid #e0e7ff' }}>
                            <div style={{ width: 30, height: 30, borderRadius: 8, background: 'linear-gradient(135deg,#0d9488,#5a67d8)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: 12, flexShrink: 0 }}>
                              <FontAwesomeIcon icon={faUserMd} />
                            </div>
                            <div>
                              <div style={{ fontSize: 9, color: '#0d9488', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.4px', marginBottom: 2 }}>
                                {selectedPatient.assigned_to_role
                                  ? selectedPatient.assigned_to_role.charAt(0).toUpperCase() + selectedPatient.assigned_to_role.slice(1).toLowerCase()
                                  : 'Doctor'}
                              </div>
                              <div style={{ fontSize: 13, fontWeight: 700, color: '#1e293b', lineHeight: 1.3, wordBreak: 'break-word' }}>{selectedPatient.assigned_to_name}</div>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Radiologist — assigned by Doctor / Nurse */}
                      {selectedPatient.assigned_radiologist_name && (
                        <div style={{ background: '#f5f3ff', border: '1px solid #ddd6fe', borderRadius: 10, padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 6 }}>
                          <div style={{ fontSize: 9, fontWeight: 700, color: '#7c3aed', textTransform: 'uppercase', letterSpacing: '0.6px', display: 'flex', alignItems: 'center', gap: 5 }}>
                            <FontAwesomeIcon icon={faUserMd} /> Assigned by Doctor
                          </div>
                          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8, background: '#fff', borderRadius: 8, padding: '8px 10px', border: '1px solid #ede9fe' }}>
                            <div style={{ width: 30, height: 30, borderRadius: 8, background: 'linear-gradient(135deg,#764ba2,#0d9488)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: 12, flexShrink: 0 }}>
                              <FontAwesomeIcon icon={faMicroscope} />
                            </div>
                            <div>
                              <div style={{ fontSize: 9, color: '#7c3aed', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.4px', marginBottom: 2 }}>Radiologist</div>
                              <div style={{ fontSize: 13, fontWeight: 700, color: '#1e293b', lineHeight: 1.3, wordBreak: 'break-word' }}>{selectedPatient.assigned_radiologist_name}</div>
                            </div>
                          </div>
                        </div>
                      )}

                    </div>
                  )}

                  {/* X-ray gallery — mirrors DashboardPage radiologyXrays section */}
                  {patientXrays.length > 0 && (
                    <div style={{ marginTop: 12 }}>
                      <div style={{ fontSize: 9, fontWeight: 700, color: '#64748b', textTransform: 'uppercase', marginBottom: 6, display: 'flex', alignItems: 'center', gap: 4 }}>
                        <FontAwesomeIcon icon={faLungs} style={{ color: '#0d9488' }} /> Chest X-ray Images ({patientXrays.length})
                      </div>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        {patientXrays.map((xray, i) => {
                          const isAnalyzed = xray.status === 'analyzed' || xray.status === 'completed';
                          return (
                            <div
                              key={xray.id || i}
                              style={{ position: 'relative', cursor: 'pointer' }}
                              onClick={() => xray.xray_url && setPreviewSrc(xray.xray_url)}
                            >
                              {xray.xray_url
                                ? <img src={xray.xray_url} alt={`X-ray ${i + 1}`} style={{ width: 68, height: 68, borderRadius: 8, objectFit: 'cover', border: `2px solid ${isAnalyzed ? '#10b981' : '#0d9488'}` }} />
                                : <div style={{ width: 68, height: 68, borderRadius: 8, background: '#f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><FontAwesomeIcon icon={faLungs} style={{ color: '#94a3b8' }} /></div>
                              }
                              <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, textAlign: 'center', fontSize: 7, fontWeight: 700, color: '#fff', background: isAnalyzed ? 'rgba(16,185,129,0.85)' : 'rgba(13,148,136,0.85)', borderRadius: '0 0 6px 6px', padding: '2px 0' }}>
                                {isAnalyzed ? '✓ Done' : (xray.xray_type || 'PA Chest')}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}
          </div>

          <div className="rd-right">
            <div className="rd-panel">
              <div className="rd-panel-hd">
                <h3><FontAwesomeIcon icon={viewOnlyPatient ? faEye : faCloudUploadAlt} className="hd-icon" /> {viewOnlyPatient ? 'Patient Info' : t('uploadAndAssignXray')}</h3>
                {selectedPatient && <span style={{ fontSize: 10, fontWeight: 700, background: 'rgba(13,148,136,0.1)', padding: '3px 8px', borderRadius: 16 }}>{selectedPatient.patient_id}</span>}
              </div>
              {viewOnlyPatient && selectedPatient ? (
                <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {/* View-only info panel */}
                  <div style={{ background: '#fef9f0', border: '1px solid #fde68a', borderRadius: 10, padding: '10px 12px', display: 'flex', alignItems: 'center', gap: 8, fontSize: 11, color: '#92400e' }}>
                    <FontAwesomeIcon icon={faInfoCircle} />
                    <span>This patient is in your <strong>My Patients</strong> list. Upload is not allowed here, please use the <strong>Needs X-ray / Today Pending</strong> workflow.</span>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    {[
                      { label: 'Full Name',   value: selectedPatient.name || '—' },
                      { label: 'Patient ID',  value: selectedPatient.patient_id || '—' },
                      { label: 'Age',         value: selectedPatient.age ? `${selectedPatient.age} yrs` : '—' },
                      { label: 'Gender',      value: selectedPatient.gender || '—' },
                      { label: 'Status',      value: selectedPatient.status || '—' },
                      { label: 'X-rays',      value: selectedPatient.xray_count ?? 0 },
                    ].map(({ label, value }) => (
                      <div key={label} style={{ background: '#f8fafc', borderRadius: 10, padding: '8px 12px' }}>
                        <div style={{ fontSize: 8, color: '#64748b', fontWeight: 700, textTransform: 'uppercase', marginBottom: 2 }}>{label}</div>
                        <div style={{ fontSize: 13, fontWeight: 700, color: '#1e293b' }}>{value}</div>
                      </div>
                    ))}
                  </div>
                  {selectedPatient.assigned_to_name && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: '#f0f4fe', borderRadius: 10, padding: '8px 12px' }}>
                      <div style={{ width: 28, height: 28, borderRadius: 8, background: '#0d9488', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: 12 }}>
                        <FontAwesomeIcon icon={faUserCheck} />
                      </div>
                      <div>
                        <div style={{ fontSize: 12, fontWeight: 700 }}>{selectedPatient.assigned_to_name}</div>
                        <div style={{ fontSize: 9, color: '#0d9488' }}>Assigned Doctor</div>
                      </div>
                      <FontAwesomeIcon icon={faCheckCircle} style={{ color: '#10b981', marginLeft: 'auto' }} />
                    </div>
                  )}
                  {selectedPatient.medical_history && (
                    <div style={{ background: '#f8fafc', borderRadius: 10, padding: '10px 12px' }}>
                      <div style={{ fontSize: 8, color: '#64748b', fontWeight: 700, textTransform: 'uppercase', marginBottom: 6 }}>Clinical Notes</div>
                      {(() => {
                        let parsed = null;
                        try { parsed = JSON.parse(selectedPatient.medical_history); } catch { parsed = null; }
                        if (parsed && typeof parsed === 'object') {
                          const symptoms = Array.isArray(parsed.tb_symptoms) ? parsed.tb_symptoms.map(s => s.replace(/_/g, ' ')).join(', ') : null;
                          const vitals = parsed.vitals || {};
                          const vitalParts = [vitals.temp && `Temp: ${vitals.temp}°C`, vitals.bp && `BP: ${vitals.bp}`, vitals.spo2 && `SpO₂: ${vitals.spo2}%`, vitals.rr && `RR: ${vitals.rr}`, vitals.weight && `Weight: ${vitals.weight} kg`].filter(Boolean);
                          const rows = [symptoms && { label: 'Symptoms', value: symptoms }, parsed.symptom_duration && { label: 'Duration', value: parsed.symptom_duration }, parsed.tb_risk_level && { label: 'TB Risk', value: parsed.tb_risk_level }, vitalParts.length && { label: 'Vitals', value: vitalParts.join(' · ') }].filter(Boolean);
                          return <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>{rows.map(({ label, value }) => (<div key={label} style={{ display: 'flex', gap: 8, fontSize: 11 }}><span style={{ color: '#64748b', fontWeight: 600, minWidth: 72, flexShrink: 0 }}>{label}:</span><span style={{ color: '#1e293b', textTransform: 'capitalize' }}>{value}</span></div>))}</div>;
                        }
                        return <div style={{ fontSize: 11, color: '#334155', lineHeight: 1.6 }}>{selectedPatient.medical_history}</div>;
                      })()}
                    </div>
                  )}
                </div>
              ) : (
              <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: 12 }}>
                {!uploadFile ? (
                  <div className={`rd-upload-zone${isDragActive ? ' drag-active' : ''}`} {...getRootProps()}>
                    <input {...getInputProps()} />
                    <div className="uz-icon"><FontAwesomeIcon icon={faLungs} /></div>
                    <h4>{isDragActive ? t('releaseToUpload') : t('dropXrayImageHere')}</h4>
                    <p>{t('orClickToBrowse')}</p>
                    <div className="file-types">{['PNG', 'JPG', 'JPEG', 'BMP'].map(fmt => <span key={fmt} className="file-type-chip">{fmt}</span>)}<span className="file-type-chip">Max 16 MB</span></div>
                  </div>
                ) : (
                  <div className="rd-file-preview">
                    <img src={uploadPreview} alt="preview" />
                    <div className="fp-info"><div className="fp-name">{uploadFile.name}</div><div className="fp-size">{fmtBytes(uploadFile.size)} · ready</div>{uploadProgress > 0 && <div className="rd-progress-bar"><div className="rd-progress-fill" style={{ width: `${uploadProgress}%` }} /></div>}</div>
                    <button className="fp-remove" onClick={() => { setUploadFile(null); setUploadPreview(null); setUploadProgress(0); }}><FontAwesomeIcon icon={faTimes} /> Remove</button>
                  </div>
                )}
                <div className="rd-form-grid">
                  <div className="rd-fld"><label><FontAwesomeIcon icon={faUser} /> {t('patientId')} *</label><input className="rd-input" placeholder="Enter Patient ID" value={form.patient_id} onChange={e => setForm(f => ({ ...f, patient_id: e.target.value }))} /></div>
                  <div className="rd-fld"><label><FontAwesomeIcon icon={faFileMedicalAlt} /> {t('xrayType')}</label><select className="rd-input" value={form.xray_type} onChange={e => setForm(f => ({ ...f, xray_type: e.target.value }))}>{['PA Chest', 'AP Chest', 'Lateral Chest', 'Oblique', 'Lordotic'].map(opt => <option key={opt}>{opt}</option>)}</select></div>
                  <div className="rd-fld full"><label><FontAwesomeIcon icon={faUserMd} /> View Assigned Doctor to Patient..</label>
                    {selectedPatient ? (selectedPatient.assigned_to_name ? <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: '#f0f4fe', borderRadius: 10, padding: '8px 12px' }}><div style={{ width: 28, height: 28, borderRadius: 8, background: '#0d9488', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: 12 }}><FontAwesomeIcon icon={faUserCheck} /></div><div><div style={{ fontSize: 12, fontWeight: 700 }}>{selectedPatient.assigned_to_name}</div><div style={{ fontSize: 9, color: '#0d9488' }}>Assigned by Receptionist</div></div><FontAwesomeIcon icon={faCheckCircle} style={{ color: '#10b981', marginLeft: 'auto' }} /></div> : <div style={{ background: '#fef3c7', borderRadius: 10, padding: '8px', fontSize: 11, color: '#d97706' }}><FontAwesomeIcon icon={faExclamationCircle} /> No doctor assigned</div>) : <div style={{ background: '#f8fafc', borderRadius: 10, padding: '10px', fontSize: 11, color: '#64748b', textAlign: 'center' }}>Select a patient to see assigned doctor</div>}
                  </div>
                </div>
                <button className="rd-submit-btn" onClick={handleUpload} disabled={uploading || !uploadFile || !form.patient_id.trim()}>{uploading ? <><FontAwesomeIcon icon={faSpinner} className="rd-spin" /> Uploading...</> : <><FontAwesomeIcon icon={faCloudUploadAlt} /> Upload & Assign</>}</button>
              </div>
              )}
            </div>

            <div className="rd-panel">
              <div className="rd-panel-hd"><h3><FontAwesomeIcon icon={faHistory} className="hd-icon" /> {t('xrayQueue')}</h3><div style={{ display: 'flex', gap: 4 }}><button onClick={handleManualRefresh} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b' }}><FontAwesomeIcon icon={faRedo} /></button><button onClick={() => setQueueVisible(v => !v)} style={{ display: 'flex', alignItems: 'center', gap: 4, background: queueVisible ? '#eef2ff' : '#f1f5f9', border: 'none', borderRadius: 6, padding: '3px 8px', fontSize: 10, cursor: 'pointer' }}><FontAwesomeIcon icon={queueVisible ? faChevronUp : faChevronDown} /> {queueVisible ? 'Hide' : `Show (${queue.length})`}</button></div></div>
              {queueVisible && (
                <>
                  <div className="rd-tab-bar">{['all', 'uploaded', 'analyzed'].map(tab => (<button key={tab} className={`rd-tab${activeTab === tab ? ' active' : ''}`} onClick={() => setActiveTab(tab)}>{tab === 'all' ? 'All' : tab.charAt(0).toUpperCase() + tab.slice(1)}</button>))}</div>
                  <div className="rd-filter-row"><span className="rd-filter-label"><FontAwesomeIcon icon={faFilter} /> Priority:</span><select value={queueFilter} onChange={e => setQueueFilter(e.target.value)}><option value="">All</option><option value="normal">Normal</option><option value="urgent">Urgent</option><option value="critical">Critical</option></select>{queueFilter && <button onClick={() => setQueueFilter('')}>Clear</button>}<span style={{ marginLeft: 'auto', fontSize: 10, color: '#64748b' }}>{filteredQueue.length} records</span></div>
                  {queueLoading ? <div className="rd-empty-list"><FontAwesomeIcon icon={faSpinner} className="rd-spin" style={{ fontSize: 24 }} /></div> : filteredQueue.length === 0 ? <div className="rd-empty-list"><FontAwesomeIcon icon={faFileMedicalAlt} className="empty-icon" /><p>{t('noXrayRecordsFound')}</p></div> : (
                    <div className="rd-table-wrap"><table className="rd-table"><thead><tr><th>Image</th><th>Patient</th><th>Type</th><th>Priority</th><th>Assigned To</th><th>Status</th><th>Uploaded</th><th>Actions</th></tr></thead><tbody>{filteredQueue.map((item, i) => (
                      <tr key={item.id || i}>
                        <td>{item.xray_url ? <img className="rd-thumb" src={item.xray_url} onClick={() => setPreviewSrc(item.xray_url)} alt="xray" /> : <div style={{ width: 32, height: 32, background: '#f1f5f9', borderRadius: 6 }} />}</td>
                        <td><div style={{ fontWeight: 700 }}>{maskName(item.patient_name)}</div><div style={{ fontSize: 9, color: '#0d9488' }}>{item.patient_id}</div></td>
                        <td>{item.xray_type || 'PA Chest'}</td>
                        <td>
                          {(item.status === 'analyzed' || item.status === 'completed') ? (
                            <PriorityBadge priority={item.triage_level || item.priority || 'normal'} />
                          ) : (
                            <span style={{ fontSize: 10, color: '#94a3b8', fontStyle: 'italic' }}>After analysis</span>
                          )}
                        </td>
                        <td>{item.assigned_doctor_name || '—'}</td>
                        <td><span className={`rd-badge ${getStatusClass(item.status)}`}>{item.status === 'analyzed' || item.status === 'completed' ? <><FontAwesomeIcon icon={faCheckCircle} /> Completed</> : item.status === 'uploaded' ? <><FontAwesomeIcon icon={faClock} /> Awaiting</> : <><FontAwesomeIcon icon={faClock} /> Pending</>}</span></td>
                        <td style={{ fontSize: 9 }}>{fmtDate(item.uploaded_at)}</td>
                        <td><div style={{ display: 'flex', gap: 4 }}>{item.xray_url && <button className="rd-action-btn rdb-view" onClick={() => setPreviewSrc(item.xray_url)}><FontAwesomeIcon icon={faEye} /> View</button>}{confirmDeleteId === item.id ? <div style={{ display: 'flex', gap: 3 }}><button style={{ background: '#fee2e2', color: '#dc2626', padding: '3px 6px', borderRadius: 5, fontSize: 9, fontWeight: 700, border: 'none', cursor: 'pointer' }} onClick={() => handleDelete(item.id)}><FontAwesomeIcon icon={faCheck} />Confirm</button><button style={{ background: '#f1f5f9', color: '#64748b', padding: '3px 6px', borderRadius: 5, fontSize: 9, border: 'none', cursor: 'pointer' }} onClick={() => setConfirmDeleteId(null)}><FontAwesomeIcon icon={faTimes} /></button></div> : <button className="rd-action-btn rdb-delete" onClick={() => setConfirmDeleteId(item.id)}><FontAwesomeIcon icon={faTrash} /></button>}</div></td>
                      </tr>
                    ))}</tbody></table></div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </div>
      {previewSrc && <XrayPreviewModal src={previewSrc} onClose={() => setPreviewSrc(null)} t={t} />}
      {showTodayPendingModal && (
        <TodayPendingModal
          patients={todayPendingPatients}
          loading={todayPendingLoading}
          onClose={() => setShowTodayPendingModal(false)}
          onSelectPatient={(p) => { setSelectedPatient(p); setViewOnlyPatient(false); setForm(f => ({ ...f, patient_id: p.patient_id })); }}
          t={t}
        />
      )}
    </>
  );
};

export default RadiologistDashboard;