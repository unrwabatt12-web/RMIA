import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import LanguageSwitcher from '../components/LanguageSwitcher';
import { motion, AnimatePresence } from 'framer-motion';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faHospitalAlt,
  faUserPlus,
  faIdCard,
  faUser,
  faBirthdayCake,
  faVenusMars,
  faPhone,
  faEnvelope,
  faMapMarkerAlt,
  faFileMedical,
  faExclamationTriangle,
  faCheckCircle,
  faTimes,
  faArrowLeft,
  faArrowRight,
  faSignOutAlt,
  faSync,
  faList,
  faClock,
  faCalendar,
  faChevronRight,
  faSave,
  faRedo,
  faInfoCircle,
  faStethoscope,
  faUserMd,
  faSearch,
  faSpinner,
  faExclamationCircle,
  faChartBar,
  faUsers,
  faChevronLeft,
  faHeartbeat,
  faShieldVirus,
  faNotesMedical,
  faMicroscope,
  faLungs,
  faCalendarAlt,
  faMobileAlt,
  faMapPin,
  faClipboardList,
  faCheckDouble,
  faUserCheck,
  faHourglassHalf,
  faHistory,
  faUserCircle,
  faChartLine,
  faExchangeAlt,
  faUserSlash,
  faPhoneAlt,
  faEnvelope as faEnvelopeOpen,
  faCalendarDay,
  faCircleCheck,
  faUserClock,
  faShieldHeart,
  faClipboardUser,
  faBell,
  faXRay,
  faInfoCircle as faInfoCircleSolid,
} from '@fortawesome/free-solid-svg-icons';
import { useToast } from '../hooks/useToast';

// ─── API Service ───────────────────────────────────────────────────────────
const _API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const patientService = {
  _token: () =>
    localStorage.getItem('authToken') ||
    localStorage.getItem('token') ||
    sessionStorage.getItem('authToken') ||
    sessionStorage.getItem('token') ||
    '',

  _parseJSON: async (response) => {
    const text = await response.text();
    if (!text || !text.trim()) {
      if (response.ok) return { success: true };
      throw { error: `Server returned HTTP ${response.status} with empty body`, status: response.status };
    }
    let data;
    try {
      data = JSON.parse(text);
    } catch (_) {
      const preview = text.slice(0, 120).replace(/\s+/g, ' ');
      throw { error: `Non-JSON response (HTTP ${response.status}): ${preview}`, status: response.status };
    }
    if (!response.ok) throw data;
    return data;
  },

  lookupPatient: async (query) => {
    const response = await fetch(
      `${_API_BASE}/patients/lookup?q=${encodeURIComponent(query.trim())}`,
      { headers: { Authorization: `Bearer ${patientService._token()}` } }
    );
    return patientService._parseJSON(response);
  },

  registerPatient: async (patientData) => {
    const response = await fetch(`${_API_BASE}/patients/register`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${patientService._token()}`,
      },
      body: JSON.stringify(patientData),
    });
    return patientService._parseJSON(response);
  },

  getRecentPatients: async (limit = 10) => {
    const response = await fetch(`${_API_BASE}/patients/recent?limit=${limit}`, {
      headers: { Authorization: `Bearer ${patientService._token()}` },
    });
    return patientService._parseJSON(response);
  },

  getTodayStats: async () => {
    const response = await fetch(`${_API_BASE}/patients/today-stats`, {
      headers: { Authorization: `Bearer ${patientService._token()}` },
    });
    return patientService._parseJSON(response);
  },

  generatePatientId: async () => {
    const response = await fetch(`${_API_BASE}/patients/generate-id`, {
      headers: { Authorization: `Bearer ${patientService._token()}` },
    });
    return patientService._parseJSON(response);
  },

  getStaff: async () => {
    const response = await fetch(`${_API_BASE}/patients/staff`, {
      headers: { Authorization: `Bearer ${patientService._token()}` },
    });
    return patientService._parseJSON(response);
  },

  assignPatient: async (patientId, staffId, staffName, staffRole) => {
    const response = await fetch(`${_API_BASE}/patients/assign`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${patientService._token()}`,
      },
      body: JSON.stringify({
        patient_id: patientId,
        assigned_to_id: staffId,
        assigned_to_name: staffName,
        assigned_to_role: staffRole || '',
      }),
    });
    return patientService._parseJSON(response);
  },

  unassignPatient: async (patientId) => {
    const response = await fetch(`${_API_BASE}/patients/unassign/${encodeURIComponent(patientId)}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${patientService._token()}`,
      },
      body: JSON.stringify({ assigned_to_id: null, assigned_to_name: null }),
    });
    if (response.status === 404) {
      return { success: true, localOnly: true };
    }
    return patientService._parseJSON(response);
  },

  updatePatient: async (patientId, data) => {
    const response = await fetch(`${_API_BASE}/patients/update/${encodeURIComponent(patientId)}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${patientService._token()}`,
      },
      body: JSON.stringify(data),
    });
    return patientService._parseJSON(response);
  },

  completePatient: async (patientId) => {
    const response = await fetch(
      `${_API_BASE}/patients/complete/${encodeURIComponent(patientId)}`,
      {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${patientService._token()}`,
        },
        body: JSON.stringify({ status: 'completed' }),
      }
    );

    if (response.status === 404) {
      console.warn('complete endpoint not found — local-only');
      return { success: true, localOnly: true };
    }

    return patientService._parseJSON(response);
  },
};

// ─── Constants ─────────────────────────────────────────────────────────────
const GENDER_OPTIONS = ['Male', 'Female', 'Other'];
const HIV_OPTIONS = ['Negative', 'Positive', 'Unknown', 'Prefer not to say'];
const RISK_FACTOR_LIST = [
  'Smoking', 'Diabetes', 'HIV/AIDS', 'Malnutrition',
  'Close TB Contact', 'Previous TB', 'Immunosuppression',
  'Alcohol Use', 'Overcrowded Living', 'Elderly (65+)',
  'Healthcare Worker', 'Incarceration',
];
const INSURANCE_OPTIONS = [
  { id: 'mutuelle', label: 'Mutuelle de Santé', color: 'green',  hint: 'Exactly 16-digit NID (e.g. 1199180012345678)', placeholder: '16-digit National ID number' },
  { id: 'rama',     label: 'RAMA',              color: 'blue',   hint: 'Auto-prefix RAMA/ (e.g. RAMA/2024/12345)',     placeholder: 'RAMA membership code' },
  { id: 'mmi',      label: 'MMI',               color: 'purple', hint: 'Auto-prefix MMI- (e.g. MMI-XXXXXXXX)',         placeholder: 'MMI policy number' },
  { id: 'rssb',     label: 'RSSB',              color: 'orange', hint: 'Auto-prefix RSSB/ (e.g. RSSB/XXXXXX)',         placeholder: 'RSSB beneficiary number' },
  { id: 'private',  label: 'Private Insurance', color: 'teal',   hint: 'e.g. Policy / Member No.',                    placeholder: 'Private insurance policy number' },
  { id: 'none',     label: 'No Insurance',      color: 'gray',   hint: 'Patient pays out of pocket',                  placeholder: '' },
];

// ─── Insurance number prefix map ───────────────────────────────────────────
const INSURANCE_PREFIX = { rama: 'RAMA/', mmi: 'MMI-', rssb: 'RSSB/' };

// ─── Helpers ───────────────────────────────────────────────────────────────
const calcAge = (dob) => {
  if (!dob) return '';
  const today = new Date();
  const birth = new Date(dob);
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--;
  return age >= 0 ? String(age) : '';
};

const clientFallbackId = () => {
  const y = new Date().getFullYear();
  const hex = Math.floor(Math.random() * 0xffffff).toString(16).toUpperCase().padStart(6, '0');
  return `PT-${y}${hex}`;
};

const emptyForm = () => ({
  patient_id: '',
  name: '',
  date_of_birth: '',
  age: '',
  gender: '',
  phone: '+250 ',
  email: '',
  address: '',
  national_id: '',
  medical_history: '',
  risk_factors: [],
  hiv_status: '',
  insurance_type: '',
  insurance_number: '',
});

// ─── Reusable UI Components ────────────────────────────────────────────────
const GlassCard = ({ children, className = "", onClick }) => (
  <div
    onClick={onClick}
    className={`backdrop-blur-xl bg-white/80 rounded-2xl shadow-xl border border-white/40 transition-all duration-300 hover:shadow-2xl hover:bg-white/90 ${className}`}
  >
    {children}
  </div>
);

const GradientButton = ({ children, onClick, disabled, loading, icon, className = "", variant = "primary" }) => {
  const gradients = {
    primary: "from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 shadow-teal-200",
    secondary: "from-gray-600 to-gray-700 hover:from-gray-700 hover:to-gray-800 shadow-gray-200",
    danger: "from-rose-500 to-red-600 hover:from-rose-600 hover:to-red-700 shadow-rose-200",
    success: "from-emerald-500 to-green-600 hover:from-emerald-600 hover:to-green-700 shadow-emerald-200",
    warning: "from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 shadow-amber-200",
    info: "from-blue-500 to-cyan-600 hover:from-blue-600 hover:to-cyan-700 shadow-blue-200",
    outline: "bg-white text-teal-600 border-2 border-teal-500 hover:bg-teal-50 shadow-none",
  };
  const gradientClass = gradients[variant] || gradients.primary;
  const isOutline = variant === "outline";
  return (
    <button
      onClick={onClick}
      disabled={disabled || loading}
      className={`${isOutline ? '' : `bg-gradient-to-r ${gradientClass}`} text-white font-semibold py-2.5 px-5 rounded-xl transition-all duration-200 flex items-center justify-center gap-2 shadow-lg disabled:opacity-50 disabled:cursor-not-allowed hover:scale-[1.02] active:scale-[0.98] ${className}`}
      style={isOutline ? { background: 'white', color: '#0d9488', border: '2px solid #14b8a6' } : {}}
    >
      {loading && <FontAwesomeIcon icon={faSpinner} className="animate-spin" />}
      {!loading && icon && <FontAwesomeIcon icon={icon} />}
      {children}
    </button>
  );
};

const InputField = ({ label, icon, error, required, hint, children, className = "" }) => (
  <div className={`flex flex-col gap-1.5 ${className}`}>
    <label className="flex items-center gap-1.5 text-xs font-semibold text-gray-700 uppercase tracking-wider">
      {icon && <FontAwesomeIcon icon={icon} className="text-teal-500 text-xs" />}
      {label}
      {required && <span className="text-rose-500 ml-0.5">*</span>}
    </label>
    {children}
    {hint && <p className="text-[10px] text-gray-400 mt-0.5">{hint}</p>}
    {error && (
      <span className="flex items-center gap-1 text-xs text-rose-500 mt-1">
        <FontAwesomeIcon icon={faExclamationTriangle} className="text-xs" />
        {error}
      </span>
    )}
  </div>
);

const StatusBadge = ({ status }) => {
  const config = {
    completed: { bg: "bg-emerald-100", text: "text-emerald-700", icon: faCheckDouble, label: "Completed" },
    pending: { bg: "bg-amber-100", text: "text-amber-700", icon: faHourglassHalf, label: "Pending" },
    registered: { bg: "bg-blue-100", text: "text-blue-700", icon: faUserPlus, label: "Registered" },
  };
  const { bg, text, icon, label } = config[status?.toLowerCase()] || config.registered;
  return (
    <span className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs rounded-full font-bold ${bg} ${text}`}>
      <FontAwesomeIcon icon={icon} /> {label}
    </span>
  );
};

const StaffAvatar = ({ role, name, size = "md" }) => {
  const getIcon = () => {
    if (role === 'doctor') return faStethoscope;
    if (role === 'nurse') return faHeartbeat;
    if (role === 'radiologist') return faMicroscope;
    return faUserMd;
  };
  const getColor = () => {
    if (role === 'doctor') return 'from-purple-500 to-purple-700';
    if (role === 'nurse') return 'from-emerald-500 to-emerald-700';
    if (role === 'radiologist') return 'from-amber-500 to-amber-700';
    return 'from-gray-500 to-gray-700';
  };
  const sizeClasses = size === "lg" ? "w-12 h-12 text-lg" : size === "sm" ? "w-8 h-8 text-sm" : "w-10 h-10 text-base";
  return (
    <div className={`rounded-xl bg-gradient-to-br ${getColor()} flex items-center justify-center shadow-md flex-shrink-0 ${sizeClasses}`}>
      <FontAwesomeIcon icon={getIcon()} className="text-white" />
    </div>
  );
};

// ─── X-Ray Notification Bell ───────────────────────────────────────────────
// Receptionist-specific: they see the same X-ray ready notifications so they
// can update patients and keep the front desk informed.
const XRayNotificationBell = ({ token, userRole }) => {
  const [notifications, setNotifications]  = useState([]);
  const [unreadCount, setUnreadCount]      = useState(0);
  const [open, setOpen]                    = useState(false);
  const [lastChecked, setLastChecked]      = useState(null);
  const [loading, setLoading]              = useState(false);
  const dropdownRef                        = useRef(null);
  const prevCountRef                       = useRef(-1);

  const RELEVANT_ROLES = ['doctor', 'nurse', 'receptionist'];
  const isRelevantRole = RELEVANT_ROLES.includes((userRole || '').toLowerCase());

  const fetchNotifications = useCallback(async (silent = false) => {
    if (!isRelevantRole || !token) return;
    if (!silent) setLoading(true);
    try {
      const base   = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
      const params = lastChecked ? `?since=${encodeURIComponent(lastChecked)}` : '';
      const res    = await fetch(`${base}/notifications/xray-ready${params}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (data.success) {
        setNotifications(prev => {
          const existingIds = new Set(prev.map(n => n.xray_id));
          const incoming    = (data.notifications || []).filter(n => !existingIds.has(n.xray_id));
          return [...incoming, ...prev].slice(0, 50);
        });
        const newCount = data.count || 0;
        if (prevCountRef.current === -1) {
          setUnreadCount(newCount);
        } else if (newCount > prevCountRef.current) {
          setUnreadCount(c => c + (newCount - prevCountRef.current));
        }
        prevCountRef.current = newCount;
      }
    } catch { /* silent */ }
    finally { if (!silent) setLoading(false); }
  }, [token, isRelevantRole, lastChecked]);

  useEffect(() => {
    if (!isRelevantRole) return;
    fetchNotifications(false);
  }, [isRelevantRole]);

  useEffect(() => {
    if (!isRelevantRole) return;
    const interval = setInterval(() => fetchNotifications(true), 20000);
    return () => clearInterval(interval);
  }, [fetchNotifications, isRelevantRole]);

  useEffect(() => {
    const handler = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) setOpen(false);
    };
    if (open) document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  const handleOpen = () => {
    setOpen(v => !v);
    if (!open) { setUnreadCount(0); setLastChecked(new Date().toISOString()); }
  };

  const clearAll = () => { setNotifications([]); setUnreadCount(0); setOpen(false); };

  if (!isRelevantRole) return null;

  const formatTime = (iso) => {
    if (!iso) return '';
    try {
      const d = new Date(iso); const now = new Date();
      const diff = Math.floor((now - d) / 1000);
      if (diff < 60) return 'just now';
      if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
      if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
      return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
    } catch { return ''; }
  };

  const getPriorityStyle = (p) => {
    if (!p) return 'bg-gray-100 text-gray-600';
    const lp = p.toLowerCase();
    if (lp === 'critical' || lp === 'urgent') return 'bg-red-100 text-red-700';
    if (lp === 'high') return 'bg-amber-100 text-amber-700';
    return 'bg-teal-100 text-teal-700';
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={handleOpen}
        className={`relative flex items-center justify-center w-8 h-8 rounded-lg transition-all duration-200 border ${
          open ? 'bg-teal-50 border-teal-200 text-teal-600' : 'bg-white/80 border-gray-200 text-gray-500 hover:bg-teal-50 hover:border-teal-200 hover:text-teal-600'
        } shadow-sm`}
        title="X-Ray Ready Notifications"
      >
        <FontAwesomeIcon icon={faBell} className={`text-xs ${unreadCount > 0 ? 'animate-bounce' : ''}`} style={{ animationIterationCount: 2 }} />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[16px] h-4 flex items-center justify-center bg-red-500 text-white text-[8px] font-black rounded-full px-1 shadow border border-white animate-pulse">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <AnimatePresence>
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.97 }}
            transition={{ duration: 0.14 }}
            className="absolute right-0 top-full mt-2 w-76 bg-white rounded-2xl shadow-2xl border border-gray-100 z-[200] overflow-hidden"
            style={{ width: 300, maxHeight: 400, display: 'flex', flexDirection: 'column' }}
          >
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-3 bg-gradient-to-r from-[#0d9488] to-[#0f766e] flex-shrink-0">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-md bg-white/20 flex items-center justify-center">
                  <FontAwesomeIcon icon={faXRay} className="text-white text-xs" />
                </div>
                <div>
                  <p className="text-white font-bold text-xs">X-Ray Ready</p>
                  <p className="text-white/70 text-[9px]">
                    {notifications.length === 0 ? 'No pending uploads' : `${notifications.length} awaiting review`}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {loading && <FontAwesomeIcon icon={faSpinner} className="animate-spin text-white/60 text-xs" />}
                {notifications.length > 0 && (
                  <button onClick={clearAll} className="text-white/70 hover:text-white text-[9px] font-semibold transition-colors">Clear</button>
                )}
              </div>
            </div>

            {/* List */}
            <div className="flex-1 overflow-y-auto">
              {notifications.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-8 text-center px-4">
                  <div className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center mb-2">
                    <FontAwesomeIcon icon={faBell} className="text-gray-300 text-lg" />
                  </div>
                  <p className="text-xs font-semibold text-gray-500">No pending X-rays</p>
                  <p className="text-[10px] text-gray-400 mt-1 leading-relaxed">
                    Doctors will be notified when radiologists upload X-rays for their patients.
                  </p>
                </div>
              ) : (
                notifications.map((notif, idx) => (
                  <motion.div
                    key={notif.xray_id || idx}
                    initial={{ opacity: 0, x: 8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: idx * 0.03 }}
                    className="flex items-start gap-3 px-4 py-2.5 border-b border-gray-50 hover:bg-teal-50/40 transition-colors"
                  >
                    <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-teal-500 to-cyan-600 flex items-center justify-center flex-shrink-0 mt-0.5 shadow-sm">
                      <FontAwesomeIcon icon={faXRay} className="text-white text-xs" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1 mb-0.5">
                        <p className="text-xs font-bold text-gray-800 truncate">{notif.patient_name}</p>
                        <span className={`px-1 py-px rounded text-[7px] font-bold flex-shrink-0 ${getPriorityStyle(notif.priority)}`}>
                          {(notif.priority || 'normal').toUpperCase()}
                        </span>
                      </div>
                      <p className="text-[9px] text-gray-400 font-mono">{notif.patient_id}</p>
                      <p className="text-[9px] text-teal-600 font-medium mt-0.5 flex items-center gap-1">
                        <FontAwesomeIcon icon={faMicroscope} className="text-[7px]" />
                        {notif.radiologist_name}
                        <span className="text-gray-300">·</span>
                        <span className="text-gray-400">{notif.xray_type || 'PA Chest'}</span>
                      </p>
                    </div>
                    <span className="text-[8px] text-gray-400 flex-shrink-0 whitespace-nowrap mt-0.5">{formatTime(notif.uploaded_at)}</span>
                  </motion.div>
                ))
              )}
            </div>
          </motion.div>
        </AnimatePresence>
      )}
    </div>
  );
};

// ─── Sidebar Component ─────────────────────────────────────────────────────
const ReceptionistSidebar = ({ activeMenu, onMenuChange, onLogout, user, isCollapsed, onToggleCollapse }) => {
  const menuItems = [
    { id: 'register', label: 'Register Patient',  icon: faUserPlus  },
    { id: 'list',     label: 'Patient Directory', icon: faList      },
    { id: 'stats',    label: 'Analytics Hub',     icon: faChartBar  },
    { id: 'recent',   label: 'Activity Log',      icon: faHistory   },
  ];

  return (
    <div
      className={`fixed left-0 top-0 h-full flex flex-col transition-all duration-300 z-40 shadow-2xl ${isCollapsed ? 'w-20' : 'w-64'}`}
      style={{ background: 'linear-gradient(145deg, var(--c-ink) 0%, #0f172a 100%)' }}
    >
      <div className={`flex items-center ${isCollapsed ? 'justify-center' : 'justify-between'} p-4 border-b border-white/10`}>
        {!isCollapsed && (
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-teal-400 to-emerald-500 flex items-center justify-center shadow-lg">
              <FontAwesomeIcon icon={faHospitalAlt} className="text-white text-lg" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-white tracking-wide">MediDesk</h1>
              <p className="text-[12px] text-white/50">Reception Portal</p>
            </div>
          </div>
        )}
        {isCollapsed && (
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-teal-400 to-emerald-500 flex items-center justify-center shadow-lg">
            <FontAwesomeIcon icon={faHospitalAlt} className="text-white text-lg" />
          </div>
        )}
        <button
          onClick={onToggleCollapse}
          className="w-7 h-7 rounded-lg flex items-center justify-center bg-white/5 hover:bg-white/10 transition-all"
        >
          <FontAwesomeIcon icon={isCollapsed ? faChevronRight : faChevronLeft} className="text-white/60 text-xs" />
        </button>
      </div>

      <nav className="flex-1 py-6 px-3 space-y-2">
        {menuItems.map(item => (
          <button
            key={item.id}
            onClick={() => onMenuChange(item.id)}
            className={`w-full flex items-center ${isCollapsed ? 'justify-center' : 'justify-start'} gap-3 px-3 py-3 rounded-xl transition-all duration-200 group relative ${
              activeMenu === item.id ? 'bg-white/10 shadow-lg' : 'hover:bg-white/5'
            }`}
          >
            <div className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all ${
              activeMenu === item.id ? 'bg-gradient-to-br from-teal-400 to-emerald-500 text-white' : 'text-white/60 group-hover:text-white'
            }`}>
              <FontAwesomeIcon icon={item.icon} className="text-sm" />
            </div>
            {!isCollapsed && (
              <span className={`text-sm font-medium ${activeMenu === item.id ? 'text-white' : 'text-white/70'}`}>
                {item.label}
              </span>
            )}
            {isCollapsed && (
              <div className="absolute left-full ml-2 px-3 py-1.5 rounded-lg bg-[#134e4a] text-white text-xs whitespace-nowrap opacity-0 group-hover:opacity-100 transition-all duration-200 pointer-events-none z-50 shadow-xl">
                {item.label}
              </div>
            )}
          </button>
        ))}
        {!isCollapsed && (
          <div className="px-3 pt-3 pb-1">
            <LanguageSwitcher variant="dropdown" theme="dark" />
          </div>
        )}
      </nav>

      <div className="p-4 border-t border-white/10">
        {!isCollapsed && (
          <>
            <div className="flex items-center gap-3 mb-4 p-2">
              <div className="w-8 h-8 rounded-lg overflow-hidden flex items-center justify-center" style={{ background: 'linear-gradient(135deg,#14b8a6,#06b6d4)' }}>
                {user?.avatar
                  ? <img src={user.avatar} alt="avatar" className="w-full h-full object-cover" />
                  : <FontAwesomeIcon icon={faUserCircle} className="text-white/80 text-sm" />}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-white truncate">{user?.name || 'Receptionist'}</p>
                <p className="text-xs text-white/50">{user?.role || 'Front Desk'}</p>
              </div>
            </div>
            <button
              onClick={onLogout}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 text-sm font-medium transition-all"
            >
              <FontAwesomeIcon icon={faSignOutAlt} /> Logout
            </button>
          </>
        )}
        {isCollapsed && (
          <button
            onClick={onLogout}
            className="w-full flex justify-center py-2 rounded-lg hover:bg-white/10 transition-all text-white/60 hover:text-white"
          >
            <FontAwesomeIcon icon={faSignOutAlt} />
          </button>
        )}
      </div>
    </div>
  );
};

// ─── Main Dashboard ────────────────────────────────────────────────────────
const ReceptionistDashboard = () => {
  const toast = useToast();
  const { user, logout, token, updateUser } = useAuth();
  const { t, language: currentLang, setLanguage } = useLanguage();

  // UI State
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => localStorage.getItem('receptionist_sidebar_collapsed') === 'true');
  const [activeMenu, setActiveMenu] = useState('register');

  const toggleSidebar = () => {
    setSidebarCollapsed(prev => {
      localStorage.setItem('receptionist_sidebar_collapsed', String(!prev));
      return !prev;
    });
  };

  // Form State
  const [step, setStep] = useState(1);
  const [form, setForm] = useState(emptyForm());
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [generatingId, setGeneratingId] = useState(false);

  // Data State
  const [recentPatients, setRecentPatients] = useState([]);
  const [todayStats, setTodayStats] = useState({ registered: 0, completed: 0, pending: 0, total: 0 });
  const [loadingStats, setLoadingStats] = useState(true);
  const [loadingRecent, setLoadingRecent] = useState(true);
  const [staffList, setStaffList] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [staffSearchQuery, setStaffSearchQuery] = useState('');
  const [modalStaffSearch, setModalStaffSearch] = useState('');
  const [completing, setCompleting] = useState(null);
  const [unassigning, setUnassigning] = useState(null);
  const [selectedAssignPatient, setSelectedAssignPatient] = useState(null);
  const [pendingStaff, setPendingStaff] = useState(null);         // { id, name, role } or null
  const [isAssigning, setIsAssigning] = useState(false);          // prevents double-submit on confirm
  const [selectedUpdatePatient, setSelectedUpdatePatient] = useState(null);
  const [updateForm, setUpdateForm] = useState({});
  const [updateErrors, setUpdateErrors] = useState({});
  const [updating, setUpdating] = useState(false);

  // Track previous patient statuses to detect pending → completed transitions
  const prevPatientsRef = useRef({});
  const [newlyCompletedIds, setNewlyCompletedIds] = useState(new Set());

  // Data Loading
  const loadData = useCallback(async (silent = false) => {
    if (!silent) setLoadingRecent(true);
    try {
      const recentRes = await patientService.getRecentPatients(20);
      if (recentRes.success) {
        const incoming = recentRes.patients || [];

        // ── Detect pending → completed transitions (doctor finished analysis) ──
        const justCompleted = incoming.filter(p => {
          const prev = prevPatientsRef.current[p.patient_id];
          return (
            p.status?.toLowerCase() === 'completed' &&
            prev &&
            prev.toLowerCase() !== 'completed'
          );
        });

        if (justCompleted.length > 0) {
          justCompleted.forEach(p => {
            toast.success(
              `✅ Analysis complete — ${p.name} (${p.patient_id}) status updated to Completed`,
              { duration: 5000 }
            );
          });
          setNewlyCompletedIds(prev => {
            const next = new Set(prev);
            justCompleted.forEach(p => next.add(p.patient_id));
            return next;
          });
          // Clear highlight after 8 seconds
          setTimeout(() => {
            setNewlyCompletedIds(prev => {
              const next = new Set(prev);
              justCompleted.forEach(p => next.delete(p.patient_id));
              return next;
            });
          }, 8000);
        }

        // Update the ref snapshot with latest statuses
        const snapshot = {};
        incoming.forEach(p => { snapshot[p.patient_id] = p.status; });
        prevPatientsRef.current = snapshot;

        setRecentPatients(incoming);
      }
    } catch { /* ignore */ }
    finally { if (!silent) setLoadingRecent(false); }

    if (!silent) setLoadingStats(true);
    try {
      const statsRes = await patientService.getTodayStats();
      if (statsRes.success) setTodayStats(statsRes.stats);
    } catch { /* ignore */ }
    finally { if (!silent) setLoadingStats(false); }

    try {
      const staffRes = await patientService.getStaff();
      if (staffRes.success) setStaffList(staffRes.staff || []);
    } catch { /* ignore */ }
  }, []);

  const fetchNewPatientId = useCallback(async () => {
    setGeneratingId(true);
    try {
      const res = await patientService.generatePatientId();
      setForm(prev => ({ ...prev, patient_id: res.success ? res.patient_id : clientFallbackId() }));
    } catch {
      setForm(prev => ({ ...prev, patient_id: clientFallbackId() }));
    } finally {
      setGeneratingId(false);
    }
  }, []);

  useEffect(() => {
    loadData();
    fetchNewPatientId();
    const interval = setInterval(() => loadData(true), 5000);
    return () => clearInterval(interval);
  }, [loadData, fetchNewPatientId]);

  // Form Helpers
  const setField = (field, value) => {
    setForm(prev => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors(prev => ({ ...prev, [field]: '' }));
  };

  const toggleRisk = (factor) => {
    setForm(prev => ({
      ...prev,
      risk_factors: prev.risk_factors.includes(factor)
        ? prev.risk_factors.filter(r => r !== factor)
        : [...prev.risk_factors, factor],
    }));
  };

  const validateStep1 = () => {
    const e = {};
    if (!form.name.trim()) e.name = 'Full name is required';
    if (!form.date_of_birth) e.date_of_birth = 'Date of birth is required';
    if (!form.gender) e.gender = 'Gender is required';
    if (!form.national_id.trim()) e.national_id = 'National ID is required';
    else if (!/^\d{16}$/.test(form.national_id.trim())) e.national_id = 'National ID must be exactly 16 digits';
    if (form.phone && form.phone.trim() !== '+250 ' && !/^\+250 \d{9}$/.test(form.phone.trim()))
      e.phone = 'Format: +250 7XXXXXXXX';
    if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email))
      e.email = 'Invalid email address';
    // Insurance number validation
    if (form.insurance_type === 'mutuelle' && form.insurance_number) {
      if (!/^\d{16}$/.test(form.insurance_number.trim()))
        e.insurance_number = 'Mutuelle de Santé requires exactly 16 digits (NID-based)';
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleNext = () => { if (validateStep1()) setStep(2); };
  const handleReset = async () => {
    setForm(emptyForm());
    setErrors({});
    setStep(1);
    await fetchNewPatientId();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateStep1()) { setStep(1); return; }
    setSubmitting(true);
    try {
      const payload = {
        ...form,
        age: form.age ? parseInt(form.age, 10) : null,
        risk_factors: JSON.stringify(form.risk_factors),
        hiv_status: ['Positive', 'Negative', 'Unknown'].includes(form.hiv_status) ? form.hiv_status : 'Unknown',
        insurance_type: form.insurance_type || null,
        insurance_number: form.insurance_number || null,
      };
      const response = await patientService.registerPatient(payload);
      if (response.success) {
        toast.success(`${form.name} registered successfully!`);
        await loadData();
        await handleReset();
      } else {
        toast.error(response.error || 'Registration failed');
      }
    } catch (err) {
      toast.error(err?.error || err?.message || 'Registration failed');
    } finally {
      setSubmitting(false);
    }
  };

  // Search Handler
  const handleSearch = async () => {
    if (!searchQuery.trim()) {
      toast.warning('Please enter a search term');
      return;
    }
    setSearchLoading(true);
    setSearchResults([]);
    try {
      const [res, staffRes] = await Promise.all([
        patientService.lookupPatient(searchQuery),
        patientService.getStaff(),
      ]);
      if (staffRes.success) setStaffList(staffRes.staff || []);
      if (res.success) {
        const patients = res.patients || (res.patient ? [res.patient] : []);
        setSearchResults(patients);
        if (patients.length === 0) toast.info('No patients found');
      } else {
        toast.error(res.error || 'Search failed');
      }
    } catch {
      toast.error('Network error');
    } finally {
      setSearchLoading(false);
    }
  };

  // Confirm dual assignment (staff + optional radiologist)
  // Confirm staff assignment (doctor / nurse only).
  // Radiologist self-assign is handled from RadiologistDashboard.
  const handleConfirmAssign = async (patient, staff) => {
    if (!staff) {
      toast.warning('Please select a doctor or nurse to assign');
      return;
    }

    // Guard: prevent double-click / React StrictMode double-fire
    if (isAssigning) return;

    // Safety check: ensure patient has a valid patient_id before sending
    if (!patient?.patient_id) {
      toast.error('Patient ID is missing — cannot assign. Please refresh and try again.');
      return;
    }

    const staffId = staff ? (Number.isFinite(Number(staff.id)) ? Number(staff.id) : null) : null;

    if (!staffId) {
      toast.error('Selected staff has no valid ID — please refresh the staff list and try again.');
      return;
    }

    setIsAssigning(true);

    const updateFunction = (prev) =>
      prev.map(p =>
        p.patient_id === patient.patient_id
          ? {
              ...p,
              status: 'pending',
              ...(staff ? { assigned_to_name: staff.name, assigned_to_role: staff.role, assigned_to_id: staffId } : {}),
            }
          : p
      );

    setRecentPatients(updateFunction);
    setSearchResults(updateFunction);

    try {
      await patientService.assignPatient(
        patient.patient_id,
        staffId,
        staff?.name ?? null,
        staff?.role ?? null,
      );
      toast.success(`${patient.name} assigned to: ${staff.name} (${staff.role})`);
      clearSearchResults();
      await loadData();
    } catch (err) {
      toast.error(err?.error || 'Assignment failed — please try again');
      await loadData();
    } finally {
      setIsAssigning(false);
    }
    closeAssignModal();
  };

  // Legacy single-assign helper (used by inline staff cards in search results)
  const handleAssign = async (patient, staff) => {
    // Safety: validate before sending
    if (!patient?.patient_id) {
      toast.error('Patient ID is missing — please refresh and try again.');
      return;
    }
    const staffId = Number.isFinite(Number(staff?.id)) ? Number(staff.id) : null;
    if (!staffId) {
      toast.error('Staff ID is invalid — please refresh the staff list.');
      return;
    }

    const updateFunction = (prev) =>
      prev.map(p =>
        p.patient_id === patient.patient_id
          ? { ...p, status: 'pending', assigned_to_name: staff.name, assigned_to_role: staff.role, assigned_to_id: staffId }
          : p
      );

    setRecentPatients(updateFunction);
    setSearchResults(updateFunction);

    try {
      await patientService.assignPatient(patient.patient_id, staffId, staff.name, staff.role);
      toast.success(`${patient.name} assigned to ${staff.name}`);
      clearSearchResults();
      await loadData();
    } catch (err) {
      toast.error(err?.error || 'Assignment failed');
      await loadData();
    }
    setSelectedAssignPatient(null);
    setStaffSearchQuery('');
  };

  // Unassign Handler
  const handleUnassign = async (patient) => {
    setUnassigning(patient.patient_id);
    
    const updateFunction = (prev) =>
      prev.map(p =>
        p.patient_id === patient.patient_id
          ? { ...p, assigned_to_name: null, assigned_to_role: null, assigned_to_id: null,
              assigned_radiologist_id: null, assigned_radiologist_name: null, status: 'registered' }
          : p
      );
    
    setRecentPatients(updateFunction);
    setSearchResults(updateFunction);
    
    try {
      await patientService.unassignPatient(patient.patient_id);
      toast.info(`${patient.name} unassigned from staff`);
      await loadData();
    } catch {
      toast.error('Failed to unassign');
      await loadData();
    } finally {
      setUnassigning(null);
    }
  };

  const handleComplete = async (patient) => {
    setCompleting(patient.patient_id);
    
    const updateFunction = (prev) =>
      prev.map(p =>
        p.patient_id === patient.patient_id
          ? { ...p, status: 'completed', _optimistic: true }
          : p
      );
    
    setRecentPatients(updateFunction);
    setSearchResults(updateFunction);
    
    try {
      const result = await patientService.completePatient(patient.patient_id);
      if (result.success) {
        toast.success(`${patient.name} marked as completed`);
        await loadData();
      } else {
        throw new Error(result.error);
      }
    } catch {
      setRecentPatients(prev =>
        prev.map(p =>
          p.patient_id === patient.patient_id
            ? { ...p, status: 'pending', _optimistic: false }
            : p
        )
      );
      setSearchResults(prev =>
        prev.map(p =>
          p.patient_id === patient.patient_id
            ? { ...p, status: 'pending', _optimistic: false }
            : p
        )
      );
      toast.error('Failed to complete patient');
    } finally {
      setCompleting(null);
    }
  };

  // Update Patient handlers
  const [updateStep, setUpdateStep] = useState(1);

  const openUpdateModal = (patient) => {
    setSelectedUpdatePatient(patient);
    setUpdateStep(1);
    const rawRisk = patient.risk_factors;
    let parsedRisk = [];
    if (Array.isArray(rawRisk)) parsedRisk = rawRisk;
    else if (typeof rawRisk === 'string') { try { parsedRisk = JSON.parse(rawRisk); } catch { parsedRisk = []; } }
    setUpdateForm({
      name: patient.name || '',
      date_of_birth: patient.date_of_birth || '',
      age: patient.age ? String(patient.age) : '',
      gender: patient.gender || '',
      phone: patient.phone || '+250 ',
      email: patient.email || '',
      address: patient.address || '',
      national_id: patient.national_id || '',
      medical_history: patient.medical_history || '',
      hiv_status: patient.hiv_status || '',
      risk_factors: parsedRisk,
      insurance_type: patient.insurance_type || '',
      insurance_number: patient.insurance_number || '',
    });
    setUpdateErrors({});
  };

  const closeUpdateModal = () => {
    setSelectedUpdatePatient(null);
    setUpdateForm({});
    setUpdateErrors({});
    setUpdateStep(1);
  };

  const validateUpdateForm = () => {
    const e = {};
    if (!updateForm.name?.trim()) e.name = 'Full name is required';
    if (!updateForm.national_id?.trim()) e.national_id = 'National ID is required';
    else if (!/^\d{16}$/.test(updateForm.national_id.trim())) e.national_id = 'National ID must be exactly 16 digits';
    if (updateForm.phone && updateForm.phone.trim() !== '+250 ' && !/^\+250 \d{9}$/.test(updateForm.phone.trim()))
      e.phone = 'Format: +250 7XXXXXXXX';
    if (updateForm.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(updateForm.email))
      e.email = 'Invalid email address';
    if (updateForm.insurance_type === 'mutuelle' && updateForm.insurance_number)
      if (!/^\d{16}$/.test(updateForm.insurance_number.trim()))
        e.insurance_number = 'Mutuelle de Santé requires exactly 16 digits (NID-based)';
    setUpdateErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleUpdate = async () => {
    if (!validateUpdateForm()) return;
    setUpdating(true);
    try {
      const payload = {
        ...updateForm,
        age: updateForm.date_of_birth ? parseInt(calcAge(updateForm.date_of_birth), 10) || null : null,
        risk_factors: JSON.stringify(updateForm.risk_factors || []),
        hiv_status: ['Positive', 'Negative', 'Unknown'].includes(updateForm.hiv_status) ? updateForm.hiv_status : 'Unknown',
        insurance_type: updateForm.insurance_type || null,
        insurance_number: updateForm.insurance_number || null,
      };
      const res = await patientService.updatePatient(selectedUpdatePatient.patient_id, payload);
      if (res.success) {
        toast.success(`${updateForm.name} updated successfully!`);
        const updatedPatient = { ...selectedUpdatePatient, ...payload, age: payload.age };
        const mergeFn = (prev) => prev.map(p => p.patient_id === selectedUpdatePatient.patient_id ? { ...p, ...updatedPatient } : p);
        setRecentPatients(mergeFn);
        setSearchResults(mergeFn);
        closeUpdateModal();
        await loadData();
      } else {
        toast.error(res.error || 'Update failed');
      }
    } catch (err) {
      toast.error(err?.error || err?.message || 'Update failed');
    } finally {
      setUpdating(false);
    }
  };

  // Clear search results helper
  const clearSearchResults = () => {
    setSearchResults([]);
    setSearchQuery('');
  };

  // Remove single patient from results
  const removePatientFromResults = (patientId) => {
    setSearchResults(prev => {
      const newResults = prev.filter(p => p.patient_id !== patientId);
      if (newResults.length === 0) {
        setSearchQuery('');
      }
      return newResults;
    });
  };

  // Open assign modal for a patient
  const openAssignModal = (patient) => {
    setSelectedAssignPatient(patient);
    setModalStaffSearch('');
    setPendingStaff(null);
  };

  const closeAssignModal = () => {
    setSelectedAssignPatient(null);
    setModalStaffSearch('');
    setPendingStaff(null);
    setIsAssigning(false);
  };

  // Registration Form
  const renderRegisterForm = () => (
    <GlassCard className="overflow-hidden">
      <div className="px-6 py-5 bg-gradient-to-r from-teal-600 to-emerald-600 text-white">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-white/20 flex items-center justify-center">
              <FontAwesomeIcon icon={faUserPlus} className="text-xl" />
            </div>
            <div>
              <h2 className="text-xl font-bold">New Patient Registration</h2>
              <p className="text-sm text-white/80">Enter patient details to register in the system</p>
            </div>
          </div>
          <div className="flex items-center gap-3 bg-white/20 px-4 py-2 rounded-xl">
            <FontAwesomeIcon icon={faIdCard} className="text-white" />
            <span className="text-sm font-mono font-bold tracking-wider">{form.patient_id || 'Generating...'}</span>
            <button onClick={fetchNewPatientId} className="text-white/80 hover:text-white transition">
              <FontAwesomeIcon icon={faRedo} className={generatingId ? 'animate-spin' : ''} />
            </button>
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="p-6">
        <div className="flex items-center gap-4 mb-6">
          {[
            { num: 1, label: 'Personal Information', icon: faUser },
            { num: 2, label: 'Medical Insurance', icon: faShieldVirus },
          ].map((s, idx) => (
            <React.Fragment key={s.num}>
              <button
                type="button"
                onClick={() => s.num < step && setStep(s.num)}
                className={`flex items-center gap-2 px-4 py-2 rounded-full transition-all ${
                  step === s.num
                    ? 'bg-gradient-to-r from-teal-600 to-emerald-600 text-white shadow-md'
                    : step > s.num
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-gray-100 text-gray-400'
                }`}
              >
                <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                  step === s.num ? 'bg-white text-teal-600' : step > s.num ? 'bg-emerald-600 text-white' : 'bg-gray-300 text-gray-500'
                }`}>
                  {step > s.num ? '✓' : s.num}
                </span>
                <span className="text-sm font-medium hidden sm:inline">{s.label}</span>
              </button>
              {idx < 1 && <FontAwesomeIcon icon={faChevronRight} className="text-gray-300 text-xs" />}
            </React.Fragment>
          ))}
          <div className="flex-1 text-right">
            <button type="button" onClick={handleReset} className="text-gray-400 hover:text-gray-600 text-sm">
              <FontAwesomeIcon icon={faTimes} className="mr-1" /> Clear all
            </button>
          </div>
        </div>

        {step === 1 && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="md:col-span-2">
                <InputField label="Full Name" required icon={faUser} error={errors.name}>
                  <input
                    type="text"
                    value={form.name}
                    onChange={e => setField('name', e.target.value)}
                    placeholder="e.g., Jean Pierre Habimana"
                    className="w-full px-4 py-2.5 text-sm border-2 border-gray-200 rounded-xl focus:border-teal-500 focus:outline-none transition-all"
                  />
                </InputField>
              </div>

              <InputField label="Date of Birth" required icon={faBirthdayCake} error={errors.date_of_birth}>
                <input
                  type="date"
                  value={form.date_of_birth}
                  max={new Date().toISOString().split('T')[0]}
                  onChange={e => {
                    setField('date_of_birth', e.target.value);
                    setField('age', calcAge(e.target.value));
                  }}
                  className="w-full px-4 py-2.5 text-sm border-2 border-gray-200 rounded-xl focus:border-teal-500"
                />
              </InputField>

              <InputField label="Age" icon={faCalendarAlt} hint="Auto-calculated">
                <input
                  type="text"
                  value={form.age ? `${form.age} years` : ''}
                  readOnly
                  className="w-full px-4 py-2.5 text-sm bg-gray-50 border-2 border-gray-200 rounded-xl text-gray-600 cursor-default"
                />
              </InputField>

              <InputField label="Gender" required icon={faVenusMars} error={errors.gender}>
                <select
                  value={form.gender}
                  onChange={e => setField('gender', e.target.value)}
                  className="w-full px-4 py-2.5 text-sm border-2 border-gray-200 rounded-xl focus:border-teal-500"
                >
                  <option value="">Select gender</option>
                  {GENDER_OPTIONS.map(g => <option key={g}>{g}</option>)}
                </select>
              </InputField>

              <InputField label="National ID" required icon={faIdCard} error={errors.national_id}>
                <div className="relative">
                  <input
                    type="text"
                    value={form.national_id}
                    onChange={e => setField('national_id', e.target.value.replace(/\D/g, '').slice(0, 16))}
                    placeholder="e.g., 1199180012345678"
                    maxLength={16}
                    className={`w-full px-4 py-2.5 pr-16 text-sm border-2 rounded-xl focus:outline-none transition-all font-mono ${
                      form.national_id && form.national_id.length !== 16
                        ? 'border-rose-400 focus:border-rose-500'
                        : form.national_id.length === 16
                          ? 'border-green-400 focus:border-green-500'
                          : 'border-gray-200 focus:border-teal-500'
                    }`}
                  />
                  <span className={`absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold font-mono ${
                    form.national_id.length === 16 ? 'text-green-600' : form.national_id.length > 0 ? 'text-rose-500' : 'text-gray-400'
                  }`}>
                    {form.national_id.length}/16
                  </span>
                </div>
              </InputField>

              <InputField label="Phone Number" icon={faPhoneAlt} error={errors.phone} hint="+250 7XXXXXXXX">
                <input
                  type="tel"
                  value={form.phone}
                  onChange={e => {
                    const PREFIX = '+250 7';
                    let val = e.target.value;
                    if (!val.startsWith(PREFIX)) val = PREFIX + val.replace(/^\+250\s*7?/, '');
                    const digits = val.slice(PREFIX.length).replace(/\D/g, '').slice(0, 8);
                    setField('phone', PREFIX + digits);
                  }}
                  className="w-full px-4 py-2.5 text-sm border-2 border-gray-200 rounded-xl focus:border-teal-500"
                />
              </InputField>

              <InputField label="Email Address" icon={faEnvelopeOpen} error={errors.email}>
                <input
                  type="email"
                  value={form.email}
                  onChange={e => setField('email', e.target.value)}
                  placeholder="patient@example.com"
                  className="w-full px-4 py-2.5 text-sm border-2 border-gray-200 rounded-xl focus:border-teal-500"
                />
              </InputField>

              <div className="md:col-span-2">
                <InputField label="Home Address" icon={faMapMarkerAlt} error={errors.address}>
                  <textarea
                    rows={2}
                    value={form.address}
                    onChange={e => setField('address', e.target.value)}
                    placeholder="Street, Sector, District, Province"
                    className="w-full px-4 py-2.5 text-sm border-2 border-gray-200 rounded-xl resize-none focus:border-teal-500"
                  />
                </InputField>
              </div>
            </div>

            <div className="flex justify-end pt-3">
              <GradientButton onClick={handleNext} icon={faArrowRight}>
                Continue to Medical Insurance
              </GradientButton>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-5">

            {/* Medical Insurance */}
            <div className="bg-blue-50 rounded-2xl p-5 border border-blue-100">
              <div className="flex items-center gap-2 mb-4">
                <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center flex-shrink-0">
                  <FontAwesomeIcon icon={faShieldVirus} className="text-white text-sm" />
                </div>
                <div>
                  <span className="text-sm font-bold text-blue-800">Medical Insurance</span>
                  <p className="text-xs text-blue-500">Select the patient's insurance scheme used in Rwanda</p>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 mb-4">
                {INSURANCE_OPTIONS.map(opt => {
                  const colorMap = {
                    green:  {
                      active:   'bg-green-600 border-green-600 text-white',
                      inactive: 'bg-white border-gray-200 text-gray-700 hover:border-green-400 hover:bg-green-50',
                      dot:      'bg-green-500', hint: 'text-green-600',
                    },
                    blue:   {
                      active:   'bg-blue-600 border-blue-600 text-white',
                      inactive: 'bg-white border-gray-200 text-gray-700 hover:border-blue-400 hover:bg-blue-50',
                      dot:      'bg-blue-500', hint: 'text-blue-600',
                    },
                    purple: {
                      active:   'bg-purple-600 border-purple-600 text-white',
                      inactive: 'bg-white border-gray-200 text-gray-700 hover:border-purple-400 hover:bg-purple-50',
                      dot:      'bg-purple-500', hint: 'text-purple-600',
                    },
                    orange: {
                      active:   'bg-orange-500 border-orange-500 text-white',
                      inactive: 'bg-white border-gray-200 text-gray-700 hover:border-orange-400 hover:bg-orange-50',
                      dot:      'bg-orange-400', hint: 'text-orange-600',
                    },
                    teal:   {
                      active:   'bg-teal-600 border-teal-600 text-white',
                      inactive: 'bg-white border-gray-200 text-gray-700 hover:border-teal-400 hover:bg-teal-50',
                      dot:      'bg-teal-500', hint: 'text-teal-600',
                    },
                    gray:   {
                      active:   'bg-gray-500 border-gray-500 text-white',
                      inactive: 'bg-white border-gray-200 text-gray-500 hover:border-gray-400 hover:bg-gray-50',
                      dot:      'bg-gray-400', hint: 'text-gray-400',
                    },
                  };
                  const cls = colorMap[opt.color] || colorMap.gray;
                  const isSelected = form.insurance_type === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setField('insurance_type', isSelected ? '' : opt.id);
                        if (isSelected) setField('insurance_number', '');
                      }}
                      className={`relative flex flex-col items-start gap-1 px-3.5 py-3 rounded-xl text-left border-2 transition-all shadow-sm ${isSelected ? cls.active : cls.inactive}`}
                    >
                      {/* Selected checkmark */}
                      {isSelected && (
                        <span className="absolute top-2 right-2 w-4 h-4 rounded-full bg-white/30 flex items-center justify-center">
                          <FontAwesomeIcon icon={faCheckCircle} className="text-white text-[10px]" />
                        </span>
                      )}
                      <span className="font-bold text-sm leading-tight">{opt.label}</span>
                      <span className={`text-[10px] font-medium leading-tight ${isSelected ? 'text-white/80' : cls.hint}`}>
                        {opt.hint}
                      </span>
                    </button>
                  );
                })}
              </div>

              {form.insurance_type && form.insurance_type !== 'none' && (
                <div className="bg-white rounded-xl border-2 border-blue-200 p-4">
                  <label className="block text-xs font-bold text-blue-700 uppercase tracking-wider mb-2">
                    Insurance Number / Member Code
                  </label>
                  {/* Prefixed inputs for RAMA / MMI / RSSB */}
                  {INSURANCE_PREFIX[form.insurance_type] ? (
                    <div className="flex items-center border-2 border-gray-200 rounded-xl overflow-hidden focus-within:border-blue-500 bg-gray-50 transition-all">
                      <span className="px-3 py-2.5 text-sm font-mono font-bold text-blue-700 bg-blue-50 border-r-2 border-gray-200 select-none whitespace-nowrap">
                        {INSURANCE_PREFIX[form.insurance_type]}
                      </span>
                      <input
                        type="text"
                        value={form.insurance_number.startsWith(INSURANCE_PREFIX[form.insurance_type])
                          ? form.insurance_number.slice(INSURANCE_PREFIX[form.insurance_type].length)
                          : form.insurance_number}
                        onChange={e => {
                          const prefix = INSURANCE_PREFIX[form.insurance_type];
                          const raw = e.target.value.replace(/^[A-Z]+[\/\-]/, ''); // strip accidental prefix re-entry
                          setField('insurance_number', raw ? prefix + raw : '');
                        }}
                        placeholder={INSURANCE_OPTIONS.find(o => o.id === form.insurance_type)?.placeholder || 'Enter number'}
                        className="flex-1 px-3 py-2.5 text-sm bg-transparent focus:outline-none font-mono"
                      />
                    </div>
                  ) : form.insurance_type === 'mutuelle' ? (
                    /* Mutuelle: digits only, exactly 16 */
                    <div className="relative">
                      <input
                        type="text"
                        value={form.insurance_number}
                        onChange={e => {
                          const digits = e.target.value.replace(/\D/g, '').slice(0, 16);
                          setField('insurance_number', digits);
                        }}
                        placeholder="1199180012345678"
                        maxLength={16}
                        className={`w-full px-4 py-2.5 text-sm border-2 rounded-xl focus:outline-none transition-all bg-gray-50 font-mono ${
                          form.insurance_number && form.insurance_number.length !== 16
                            ? 'border-rose-400 focus:border-rose-500'
                            : form.insurance_number.length === 16
                              ? 'border-green-400 focus:border-green-500'
                              : 'border-gray-200 focus:border-blue-500'
                        }`}
                      />
                      <span className={`absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold font-mono ${
                        form.insurance_number.length === 16 ? 'text-green-600' : 'text-gray-400'
                      }`}>
                        {form.insurance_number.length}/16
                      </span>
                    </div>
                  ) : (
                    /* Private insurance — free text */
                    <input
                      type="text"
                      value={form.insurance_number}
                      onChange={e => setField('insurance_number', e.target.value)}
                      placeholder={INSURANCE_OPTIONS.find(o => o.id === form.insurance_type)?.placeholder || 'Enter insurance number'}
                      className="w-full px-4 py-2.5 text-sm border-2 border-gray-200 rounded-xl focus:border-blue-500 focus:outline-none transition-all bg-gray-50 font-mono"
                    />
                  )}
                  {errors.insurance_number && (
                    <span className="flex items-center gap-1 text-xs text-rose-500 mt-1.5">
                      <FontAwesomeIcon icon={faExclamationTriangle} className="text-xs" />
                      {errors.insurance_number}
                    </span>
                  )}
                  <p className="mt-1.5 text-[11px] text-gray-400">
                    Format: {INSURANCE_OPTIONS.find(o => o.id === form.insurance_type)?.hint}
                  </p>
                </div>
              )}
            </div>

            {/* Registration Summary */}
            <div className="bg-gradient-to-r from-gray-50 to-slate-100 rounded-xl p-4 border border-gray-200">
              <h4 className="text-sm font-bold text-gray-700 mb-3 flex items-center gap-2">
                <FontAwesomeIcon icon={faInfoCircle} className="text-teal-500" />
                Registration Summary
              </h4>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
                <div><span className="text-gray-500 text-xs">Patient ID:</span><br /><span className="font-mono font-bold text-teal-700">{form.patient_id}</span></div>
                <div><span className="text-gray-500 text-xs">Name:</span><br /><span className="font-semibold">{form.name || '—'}</span></div>
                <div><span className="text-gray-500 text-xs">DOB:</span><br />{form.date_of_birth || '—'}</div>
                <div><span className="text-gray-500 text-xs">Age / Gender:</span><br />{form.age ? `${form.age} yrs` : '—'} / {form.gender || '—'}</div>
                <div><span className="text-gray-500 text-xs">National ID:</span><br />{form.national_id || '—'}</div>
                <div><span className="text-gray-500 text-xs">Phone:</span><br />{form.phone || '—'}</div>
                <div><span className="text-gray-500 text-xs">Insurance:</span><br /><span className="font-semibold">{INSURANCE_OPTIONS.find(o => o.id === form.insurance_type)?.label || '—'}</span></div>
                <div><span className="text-gray-500 text-xs">Ins. Number:</span><br />{form.insurance_number || '—'}</div>
              </div>
            </div>

            <div className="flex justify-between pt-3">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="px-5 py-2.5 text-sm font-semibold text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-xl transition-all flex items-center gap-2"
              >
                <FontAwesomeIcon icon={faArrowLeft} /> Back
              </button>
              <GradientButton type="submit" loading={submitting} icon={faSave} variant="success">
                {submitting ? 'Registering...' : 'Register Patient'}
              </GradientButton>
            </div>
          </div>
        )}
      </form>
    </GlassCard>
  );

  // Patient Directory with Beautiful Card Layout and Proper Action Buttons
  const renderPatientDirectory = () => (
    <div className="space-y-6">
      {/* Search Bar */}
      <GlassCard className="p-5">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-teal-100 to-emerald-100 flex items-center justify-center">
            <FontAwesomeIcon icon={faSearch} className="text-teal-600 text-lg" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-gray-800">Patient Search</h3>
            <p className="text-xs text-gray-500">Search by name, patient ID, or national ID</p>
          </div>
        </div>
        <div className="flex gap-3">
          <div className="flex-1 relative">
            <FontAwesomeIcon icon={faSearch} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleSearch()}
              placeholder="Search by name, patient ID, or national ID..."
              className="w-full pl-10 pr-4 py-3 text-sm border-2 border-gray-200 rounded-xl focus:border-teal-500 outline-none transition-all"
            />
          </div>
          <GradientButton onClick={handleSearch} loading={searchLoading} icon={faSearch} variant="primary">
            Search
          </GradientButton>
        </div>

        {/* Search Results Cards */}
        {searchResults.length > 0 && (
          <div className="mt-6 space-y-4">
            <div className="flex items-center justify-between gap-2 px-2">
              <div className="flex items-center gap-2 flex-1">
                <div className="w-8 h-0.5 bg-teal-200 rounded-full"></div>
                <p className="text-sm font-semibold text-teal-600">{searchResults.length} patient(s) found</p>
                <div className="flex-1 h-0.5 bg-teal-100 rounded-full"></div>
              </div>
              <button
                onClick={clearSearchResults}
                className="flex items-center gap-1.5 px-3 py-1.5 text-sm text-gray-500 hover:text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition-all"
              >
                <FontAwesomeIcon icon={faTimes} />
                Clear results
              </button>
            </div>
            
            {searchResults.map(patient => {
              const isAssigned = !!patient.assigned_to_name;
              const isCompleted = patient.status?.toLowerCase() === 'completed';
              // Resolve actual role from staffList if assigned_to_role is missing
              const resolvedRole = patient.assigned_to_role ||
                staffList.find(s => s.id === patient.assigned_to_id || s.name === patient.assigned_to_name)?.role || '';
              const isNurse = resolvedRole === 'nurse';
              
              return (
                <div key={patient.patient_id} className="bg-white rounded-2xl shadow-lg border border-gray-100 hover:shadow-xl transition-all duration-300">
                  {/* Patient Header */}
                  <div className={`px-6 py-4 ${isCompleted ? 'bg-gradient-to-r from-gray-100 to-gray-50' : 'bg-gradient-to-r from-teal-50 to-emerald-50'} border-b ${isCompleted ? 'border-gray-200' : 'border-teal-100'}`}>
                    <div className="flex items-center justify-between flex-wrap gap-4">
                      <div className="flex items-center gap-4">
                        <div className={`w-14 h-14 rounded-xl flex items-center justify-center shadow-md ${isCompleted ? 'bg-gray-300' : 'bg-gradient-to-br from-teal-500 to-emerald-500'}`}>
                          <FontAwesomeIcon icon={faUser} className="text-white text-xl" />
                        </div>
                        <div>
                          <div className="flex items-center gap-3 flex-wrap">
                            <h4 className="text-xl font-bold text-gray-800">{patient.name}</h4>
                            <StatusBadge status={patient.status} />
                          </div>
                          <div className="flex items-center gap-4 mt-1 text-sm text-gray-500 flex-wrap">
                            <span className="font-mono bg-gray-100 px-2 py-0.5 rounded text-xs">ID: {patient.patient_id}</span>
                            {patient.national_id && <span>NID: {patient.national_id}</span>}
                            {patient.age && <span>Age: {patient.age} yrs</span>}
                            {patient.gender && <span>Gender: {patient.gender}</span>}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <button
                          onClick={() => removePatientFromResults(patient.patient_id)}
                          className="text-gray-400 hover:text-gray-600 transition-colors"
                          title="Remove from results"
                        >
                          <FontAwesomeIcon icon={faTimes} className="text-lg" />
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="p-6">
                    {/* Current Assignment Section */}
                    {isAssigned && (
                      <div className="mb-5">
                        <div className="flex items-center gap-2 mb-2">
                          <FontAwesomeIcon icon={faUserMd} className="text-teal-600 text-sm" />
                          <h5 className="text-xs font-bold text-gray-500 uppercase tracking-widest">Current Assignment</h5>
                        </div>
                        <div className={`relative flex items-center gap-4 px-4 py-3.5 rounded-2xl border shadow-sm overflow-hidden ${
                          isNurse
                            ? 'bg-gradient-to-r from-emerald-50 via-green-50 to-teal-50 border-emerald-200'
                            : 'bg-gradient-to-r from-violet-50 via-purple-50 to-indigo-50 border-purple-200'
                        }`}>
                          {/* Decorative side bar */}
                          <div className={`absolute left-0 top-0 bottom-0 w-1 rounded-l-2xl ${
                            isNurse ? 'bg-emerald-400' : 'bg-purple-500'
                          }`} />
                          <StaffAvatar role={resolvedRole} name={patient.assigned_to_name} size="md" />
                          <div className="flex-1 min-w-0">
                            <p className={`font-bold text-base truncate ${
                              isNurse ? 'text-emerald-800' : 'text-purple-900'
                            }`}>{patient.assigned_to_name}</p>
                            <span className={`inline-flex items-center gap-1 mt-0.5 text-[11px] font-semibold px-2.5 py-0.5 rounded-full capitalize ${
                              isNurse
                                ? 'bg-emerald-100 text-emerald-700'
                                : 'bg-purple-100 text-purple-700'
                            }`}>
                              <FontAwesomeIcon icon={isNurse ? faHeartbeat : faStethoscope} className="text-[9px]" />
                              {resolvedRole || 'Staff'}
                            </span>
                          </div>
                          <button
                            onClick={() => handleUnassign(patient)}
                            disabled={unassigning === patient.patient_id}
                            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-rose-500 bg-white border border-rose-200 rounded-xl hover:bg-rose-50 hover:border-rose-400 transition-all shadow-sm"
                          >
                            <FontAwesomeIcon icon={faUserSlash} spin={unassigning === patient.patient_id} className="text-[10px]" />
                            Unassign
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Reassign / Assign Section — always shown */}
                    <div>
                      <div className="flex items-center justify-between gap-4 mb-4 flex-wrap">
                        <div className="flex items-center gap-2">
                          <FontAwesomeIcon icon={faExchangeAlt} className="text-teal-500" />
                          <h5 className="text-base font-semibold text-gray-700">
                            Quick assign Doctor/Nurse:
                          </h5>
                        </div>
                        {staffList.length > 0 && (
                          <div className="relative">
                            <FontAwesomeIcon icon={faSearch} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm" />
                            <input
                              type="text"
                              value={staffSearchQuery}
                              onChange={e => setStaffSearchQuery(e.target.value)}
                              placeholder="Filter staff..."
                              className="pl-9 pr-8 py-2 text-sm border border-gray-200 rounded-lg focus:border-teal-400 focus:outline-none w-48"
                            />
                            {staffSearchQuery && (
                              <button
                                onClick={() => setStaffSearchQuery('')}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                              >✕</button>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        {staffList.length === 0 ? (
                          <div className="col-span-full text-center py-8">
                            <FontAwesomeIcon icon={faSpinner} className="animate-spin text-teal-500 text-2xl" />
                            <p className="text-sm text-gray-400 mt-2">Loading staff list...</p>
                          </div>
                        ) : (
                          staffList
                            .filter(s =>
                              ['doctor', 'nurse'].includes(s.role) &&
                              (s.name.toLowerCase().includes(staffSearchQuery.toLowerCase()) || s.role.toLowerCase().includes(staffSearchQuery.toLowerCase()))
                            )
                            .map(staff => {
                              const isCurrent = patient.assigned_to_id === staff.id || patient.assigned_to_name === staff.name;
                              return (
                                <button
                                  key={staff.id}
                                  onClick={() => { if (!isCurrent) { handleAssign(patient, staff); setStaffSearchQuery(''); } }}
                                  disabled={isCurrent}
                                  className={`flex items-center gap-4 p-3 rounded-xl text-left transition-all border ${
                                    isCurrent
                                      ? 'bg-purple-100 border-purple-300 cursor-default opacity-80'
                                      : 'bg-white border-gray-200 hover:border-teal-400 hover:bg-teal-50 hover:shadow-sm'
                                  }`}
                                >
                                  <StaffAvatar role={staff.role} name={staff.name} size="md" />
                                  <div className="flex-1">
                                    <p className={`font-semibold ${isCurrent ? 'text-purple-700' : 'text-gray-800'}`}>
                                      {staff.name}
                                    </p>
                                    <p className="text-xs text-gray-500 capitalize">{staff.role}</p>
                                  </div>
                                  {isCurrent && (
                                    <span className="text-xs bg-purple-200 text-purple-700 px-2 py-1 rounded-full font-medium">
                                      Current
                                    </span>
                                  )}
                                </button>
                              );
                            })
                        )}
                      </div>

                      {staffList.length > 0 && staffSearchQuery && (
                        <p className="text-xs text-gray-400 mt-3 text-right">
                          Showing {staffList.filter(s => s.name.toLowerCase().includes(staffSearchQuery.toLowerCase()) || s.role.toLowerCase().includes(staffSearchQuery.toLowerCase())).length} of {staffList.length} staff
                        </p>
                      )}
                    </div>

                    {/* Patient Details Footer */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-6 pt-4 border-t border-gray-100 text-sm">
                      <div className="flex items-center gap-2 text-gray-500">
                        <FontAwesomeIcon icon={faPhoneAlt} className="text-teal-400 w-4" />
                        <span className="truncate">{patient.phone || 'No phone'}</span>
                      </div>
                      <div className="flex items-center gap-2 text-gray-500">
                        <FontAwesomeIcon icon={faEnvelopeOpen} className="text-teal-400 w-4" />
                        <span className="truncate">{patient.email || 'No email'}</span>
                      </div>
                      <div className="flex items-center gap-2 text-gray-500">
                        <FontAwesomeIcon icon={faCalendarDay} className="text-teal-400 w-4" />
                        <span>Reg: {new Date(patient.registered_at || Date.now()).toLocaleDateString()}</span>
                      </div>
                      <div className="flex items-center gap-2 text-gray-500">
                        <FontAwesomeIcon icon={faUserClock} className="text-teal-400 w-4" />
                        <span>{patient.risk_factors?.length || 0} risk factors</span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </GlassCard>

      {/* Recent Patients Table with Proper Action Buttons */}
      <GlassCard className="overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-100 to-cyan-100 flex items-center justify-center">
              <FontAwesomeIcon icon={faClipboardList} className="text-blue-600" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-gray-800">Recent Registrations</h3>
              <p className="text-xs text-gray-500">Last 20 patients registered in the system</p>
            </div>
          </div>
          <button onClick={() => loadData()} className="text-teal-600 hover:text-teal-700 text-sm flex items-center gap-1">
            <FontAwesomeIcon icon={faSync} /> Refresh
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 uppercase">ID</th>
                <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 uppercase">Patient</th>
                <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 uppercase">Age/Gender</th>
                <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 uppercase">Contact</th>
                <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 uppercase">Status</th>
                <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 uppercase">Assigned To</th>
                <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 uppercase">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loadingRecent ? (
                <tr>
                  <td colSpan={7} className="text-center py-10">
                    <FontAwesomeIcon icon={faSpinner} className="animate-spin text-teal-500" /> Loading...
                  </td>
                </tr>
              ) : recentPatients.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-10 text-gray-400">No patients found</td>
                </tr>
              ) : (
                recentPatients.slice(0, 10).map(patient => {
                  const isCompleted = patient.status?.toLowerCase() === 'completed';
                  const isAssigned = !!patient.assigned_to_name;
                  
                  return (
                    <tr key={patient.patient_id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-gray-500">{patient.patient_id}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-teal-100 to-emerald-100 flex items-center justify-center">
                            <FontAwesomeIcon icon={faUser} className="text-teal-600 text-xs" />
                          </div>
                          <span className="font-semibold text-gray-800">{patient.name}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-gray-600">{patient.age || '—'} / {patient.gender || '—'}</td>
                      <td className="px-4 py-3 text-gray-600">{patient.phone || '—'}</td>
                      <td className="px-4 py-3"><StatusBadge status={patient.status} /></td>
                      <td className="px-4 py-3">
                        <div className="flex flex-col gap-1">
                          {isCompleted ? (
                            isAssigned ? (
                              <div className="flex items-center gap-2 cursor-default">
                                <StaffAvatar role={patient.assigned_to_role} name={patient.assigned_to_name} size="sm" />
                                <span className="text-xs font-medium text-gray-500">{patient.assigned_to_name}</span>
                              </div>
                            ) : (
                              <span className="text-xs text-gray-400">—</span>
                            )
                          ) : isAssigned ? (
                            <button
                              onClick={() => openAssignModal(patient)}
                              className="group flex items-center gap-2 px-2 py-1 rounded-lg hover:bg-purple-50 transition-all cursor-pointer"
                              title="Change staff assignment"
                            >
                              <StaffAvatar role={patient.assigned_to_role} name={patient.assigned_to_name} size="sm" />
                              <span className="text-xs font-medium text-purple-700">{patient.assigned_to_name}</span>
                              <FontAwesomeIcon icon={faExchangeAlt} className="text-xs text-purple-400 opacity-0 group-hover:opacity-100 transition-opacity ml-0.5" />
                            </button>
                          ) : (
                            <button onClick={() => openAssignModal(patient)} className="text-xs text-teal-500 hover:text-teal-700 hover:underline transition-all" title="Assign staff">
                              — assign
                            </button>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex gap-2 flex-wrap">
                          {/* Update Button — always visible */}
                          <button
                            onClick={() => openUpdateModal(patient)}
                            className="flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-all"
                            title="Update patient info"
                          >
                            <FontAwesomeIcon icon={faSync} className="text-xs" />
                            Update
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </GlassCard>

      {/* Assign / Reassign Modal */}
      {selectedAssignPatient && (() => {
        const isReassign = !!selectedAssignPatient.assigned_to_name;
        const headerClass = isReassign
          ? 'bg-gradient-to-r from-purple-600 to-violet-600'
          : 'bg-gradient-to-r from-teal-600 to-emerald-600';

        const GROUPS = [
          { roles: ['doctor', 'nurse'], label: 'Doctor / Nurse', color: 'purple', hint: 'Select the doctor or nurse to handle this patient' },
        ];

        const filteredByGroup = (roles) =>
          staffList.filter(
            s =>
              roles.includes(s.role) &&
              (s.name.toLowerCase().includes(modalStaffSearch.toLowerCase()) ||
                s.role.toLowerCase().includes(modalStaffSearch.toLowerCase()))
          );

        const canConfirm = !!pendingStaff;

        return (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 animate-fade-in" onClick={closeAssignModal}>
            <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full mx-4 overflow-hidden max-h-[90vh] flex flex-col" onClick={e => e.stopPropagation()}>
              {/* Header */}
              <div className={`px-6 py-4 ${headerClass} text-white flex-shrink-0`}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <FontAwesomeIcon icon={isReassign ? faExchangeAlt : faUserMd} className="text-xl" />
                    <div>
                      <h3 className="text-lg font-bold">
                        {isReassign ? 'Change / Add Assignments' : 'Assign to Staff'}
                      </h3>
                      <p className="text-xs text-white/80">{selectedAssignPatient.name} · {selectedAssignPatient.patient_id}</p>
                    </div>
                  </div>
                  <button onClick={closeAssignModal} className="text-white/80 hover:text-white transition">
                    <FontAwesomeIcon icon={faTimes} />
                  </button>
                </div>
              </div>

              <div className="p-5 overflow-y-auto flex-1 space-y-5">
                {/* Current assignments summary */}
                {isReassign && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {selectedAssignPatient.assigned_to_name && (
                      <div className="flex items-center gap-3 p-3 bg-purple-50 rounded-xl border border-purple-200">
                        <StaffAvatar role={selectedAssignPatient.assigned_to_role} name={selectedAssignPatient.assigned_to_name} size="sm" />
                        <div>
                          <p className="text-[10px] font-bold text-purple-500 uppercase tracking-wider">Current {selectedAssignPatient.assigned_to_role || 'Staff'}</p>
                          <p className="text-sm font-bold text-purple-800">{selectedAssignPatient.assigned_to_name}</p>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Search box */}
                <div className="relative">
                  <FontAwesomeIcon icon={faSearch} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm" />
                  <input
                    autoFocus
                    type="text"
                    value={modalStaffSearch}
                    onChange={e => setModalStaffSearch(e.target.value)}
                    placeholder="Search by name or role..."
                    className="w-full pl-9 pr-8 py-2.5 text-sm border-2 border-gray-200 rounded-xl focus:border-teal-400 focus:outline-none transition-all"
                  />
                  {modalStaffSearch && (
                    <button onClick={() => setModalStaffSearch('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">✕</button>
                  )}
                </div>

                {pendingStaff && (
                  <div className="flex flex-wrap gap-2 p-3 bg-teal-50 rounded-xl border border-teal-200">
                    <span className="text-xs font-bold text-teal-700 self-center mr-1">Selected:</span>
                    <span className="inline-flex items-center gap-1.5 bg-purple-100 text-purple-700 text-xs font-semibold px-3 py-1 rounded-full">
                      <FontAwesomeIcon icon={faStethoscope} className="text-[10px]" />
                      {pendingStaff.name}
                      <button onClick={() => setPendingStaff(null)} className="ml-1 hover:text-purple-900">✕</button>
                    </span>
                  </div>
                )}

                {/* Staff grouped by role */}
                {staffList.length === 0 ? (
                  <div className="text-center py-8">
                    <FontAwesomeIcon icon={faSpinner} className="animate-spin text-teal-500 text-2xl" />
                    <p className="text-sm text-gray-400 mt-2">Loading staff list...</p>
                  </div>
                ) : (
                  GROUPS.map(group => {
                    const members = filteredByGroup(group.roles);
                    if (members.length === 0 && !modalStaffSearch) return null;
                    return (
                      <div key={group.label}>
                        <div className="flex items-center gap-2 mb-2 px-3 py-2 rounded-xl border bg-purple-50 border-purple-100">
                          <FontAwesomeIcon icon={faStethoscope} className="text-sm text-purple-700" />
                          <p className="text-xs font-bold uppercase tracking-wider text-purple-700">{group.label}</p>
                          <span className="text-xs text-gray-400 font-normal ml-1">— {group.hint}</span>
                        </div>
                        {members.length === 0 ? (
                          <p className="text-xs text-gray-400 italic px-2 pb-2">No {group.label.toLowerCase()} found</p>
                        ) : (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {members.map(staff => {
                              const isCurrentInDB =
                                selectedAssignPatient.assigned_to_id === staff.id ||
                                selectedAssignPatient.assigned_to_name === staff.name;
                              const isPending = pendingStaff?.id === staff.id;
                              return (
                                <button
                                  key={staff.id}
                                  onClick={() => setPendingStaff(isPending ? null : { id: staff.id, name: staff.name, role: staff.role })}
                                  className={`flex items-center gap-3 p-3 rounded-xl transition-all border-2 text-left ${
                                    isPending
                                      ? 'bg-purple-50 border-purple-400 shadow-md'
                                      : isCurrentInDB
                                        ? 'bg-gray-50 border-gray-200 opacity-60'
                                        : 'bg-gray-50 border-transparent hover:bg-teal-50 hover:border-teal-300 hover:shadow-sm'
                                  }`}
                                >
                                  <StaffAvatar role={staff.role} name={staff.name} size="md" />
                                  <div className="flex-1 min-w-0">
                                    <p className={`font-semibold text-sm truncate ${isPending ? 'text-purple-700' : 'text-gray-800'}`}>{staff.name}</p>
                                    <p className="text-xs text-gray-500 capitalize">{staff.role}</p>
                                  </div>
                                  {isPending && (
                                    <span className="text-xs px-2 py-0.5 rounded-full font-semibold flex-shrink-0 bg-purple-200 text-purple-700">
                                      <FontAwesomeIcon icon={faCheckCircle} className="mr-1" />Selected
                                    </span>
                                  )}
                                  {!isPending && isCurrentInDB && (
                                    <span className="text-xs bg-gray-200 text-gray-500 px-2 py-0.5 rounded-full font-semibold flex-shrink-0">Current</span>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}

                {/* No results message */}
                {staffList.length > 0 && modalStaffSearch && GROUPS.every(g => filteredByGroup(g.roles).length === 0) && (
                  <p className="text-center text-sm text-gray-400 py-4">No staff match "{modalStaffSearch}"</p>
                )}
              </div>

              {/* Footer — Confirm button */}
              <div className="px-5 py-4 border-t border-gray-100 flex items-center justify-between gap-3 flex-shrink-0 bg-gray-50">
                <p className="text-xs text-gray-400">
                  {canConfirm
                    ? `Ready to assign: ${pendingStaff.name}`
                    : 'Select at least staff member above'}
                </p>
                <div className="flex gap-2">
                  <button onClick={closeAssignModal} className="px-4 py-2 text-sm font-semibold text-gray-600 bg-white border border-gray-200 hover:bg-gray-100 rounded-xl transition-all">
                    Cancel
                  </button>
                  <GradientButton
                    onClick={() => handleConfirmAssign(selectedAssignPatient, pendingStaff)}
                    disabled={!canConfirm || isAssigning}
                    loading={isAssigning}
                    icon={isAssigning ? faSpinner : faUserCheck}
                    variant={canConfirm && !isAssigning ? 'primary' : 'secondary'}
                  >
                    {isAssigning ? 'Assigning…' : 'Confirm Assignment'}
                  </GradientButton>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Update Patient Modal */}
      {selectedUpdatePatient && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 animate-fade-in" onClick={closeUpdateModal}>
          <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full mx-4 overflow-hidden max-h-[90vh] flex flex-col" onClick={e => e.stopPropagation()}>

            {/* Header */}
            <div className="px-6 py-4 bg-gradient-to-r from-blue-600 to-cyan-600 text-white flex-shrink-0">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center">
                    <FontAwesomeIcon icon={faSync} className="text-xl" />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold">Update Patient Information</h3>
                    <p className="text-xs text-white/80">{selectedUpdatePatient.name} · {selectedUpdatePatient.patient_id}</p>
                  </div>
                </div>
                <button onClick={closeUpdateModal} className="text-white/80 hover:text-white">
                  <FontAwesomeIcon icon={faTimes} />
                </button>
              </div>
            </div>

            {/* Step tabs */}
            <div className="px-6 pt-5 pb-0 flex-shrink-0">
              <div className="flex items-center gap-4">
                {[
                  { num: 1, label: 'Personal Information', icon: faUser },
                  { num: 2, label: 'Insurance', icon: faShieldVirus },
                ].map((s, idx) => (
                  <React.Fragment key={s.num}>
                    <button
                      type="button"
                      onClick={() => s.num < updateStep && setUpdateStep(s.num)}
                      className={`flex items-center gap-2 px-4 py-2 rounded-full transition-all ${
                        updateStep === s.num
                          ? 'bg-gradient-to-r from-blue-600 to-cyan-600 text-white shadow-md'
                          : updateStep > s.num
                            ? 'bg-cyan-100 text-cyan-700'
                            : 'bg-gray-100 text-gray-400'
                      }`}
                    >
                      <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                        updateStep === s.num ? 'bg-white text-blue-600' : updateStep > s.num ? 'bg-cyan-600 text-white' : 'bg-gray-300 text-gray-500'
                      }`}>
                        {updateStep > s.num ? '✓' : s.num}
                      </span>
                      <span className="text-sm font-medium hidden sm:inline">{s.label}</span>
                    </button>
                    {idx < 1 && <FontAwesomeIcon icon={faChevronRight} className="text-gray-300 text-xs" />}
                  </React.Fragment>
                ))}
              </div>
            </div>

            {/* Body */}
            <div className="p-6 overflow-y-auto flex-1 space-y-4">

              {/* ── STEP 1 : Personal Information ── */}
              {updateStep === 1 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Full Name */}
                  <div className="md:col-span-2">
                    <InputField label="Full Name" required icon={faUser} error={updateErrors.name}>
                      <input
                        type="text"
                        value={updateForm.name || ''}
                        onChange={e => { setUpdateForm(f => ({ ...f, name: e.target.value })); setUpdateErrors(x => ({ ...x, name: '' })); }}
                        placeholder="e.g., Jean Pierre Habimana"
                        className="w-full px-4 py-2.5 text-sm border-2 border-gray-200 rounded-xl focus:border-blue-500 focus:outline-none"
                      />
                    </InputField>
                  </div>

                  {/* Date of Birth */}
                  <InputField label="Date of Birth" icon={faBirthdayCake} required>
                    <input
                      type="date"
                      value={updateForm.date_of_birth || ''}
                      max={new Date().toISOString().split('T')[0]}
                      onChange={e => {
                        setUpdateForm(f => ({ ...f, date_of_birth: e.target.value, age: calcAge(e.target.value) }));
                      }}
                      className="w-full px-4 py-2.5 text-sm border-2 border-gray-200 rounded-xl focus:border-blue-500 focus:outline-none"
                    />
                  </InputField>

                  {/* Age auto */}
                  <InputField label="Age" icon={faCalendarAlt} hint="Auto-calculated">
                    <input
                      type="text"
                      value={updateForm.age ? `${updateForm.age} years` : ''}
                      readOnly
                      className="w-full px-4 py-2.5 text-sm bg-gray-50 border-2 border-gray-200 rounded-xl text-gray-600 cursor-default"
                    />
                  </InputField>

                  {/* Gender */}
                  <InputField label="Gender" required icon={faVenusMars} error={updateErrors.gender}>
                    <select
                      value={updateForm.gender || ''}
                      onChange={e => setUpdateForm(f => ({ ...f, gender: e.target.value }))}
                      className="w-full px-4 py-2.5 text-sm border-2 border-gray-200 rounded-xl focus:border-blue-500 focus:outline-none"
                    >
                      <option value="">Select gender</option>
                      {GENDER_OPTIONS.map(g => <option key={g}>{g}</option>)}
                    </select>
                  </InputField>

                  {/* National ID — 16 digits */}
                  <InputField label="National ID" required icon={faIdCard} error={updateErrors.national_id}>
                    <div className="relative">
                      <input
                        type="text"
                        value={updateForm.national_id || ''}
                        onChange={e => { setUpdateForm(f => ({ ...f, national_id: e.target.value.replace(/\D/g, '').slice(0, 16) })); setUpdateErrors(x => ({ ...x, national_id: '' })); }}
                        placeholder="e.g., 1 1991 8 0012345 6 78"
                        maxLength={16}
                        className={`w-full px-4 py-2.5 pr-16 text-sm border-2 rounded-xl focus:outline-none transition-all font-mono ${
                          (updateForm.national_id || '').length > 0 && (updateForm.national_id || '').length !== 16
                            ? 'border-rose-400 focus:border-rose-500'
                            : (updateForm.national_id || '').length === 16
                              ? 'border-green-400 focus:border-green-500'
                              : 'border-gray-200 focus:border-blue-500'
                        }`}
                      />
                      <span className={`absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold font-mono ${
                        (updateForm.national_id || '').length === 16 ? 'text-green-600' : (updateForm.national_id || '').length > 0 ? 'text-rose-500' : 'text-gray-400'
                      }`}>
                        {(updateForm.national_id || '').length}/16
                      </span>
                    </div>
                  </InputField>

                  {/* Phone */}
                  <InputField label="Phone Number" icon={faPhoneAlt} error={updateErrors.phone} hint="+250 7XXXXXXXX">
                    <input
                      type="tel"
                      value={updateForm.phone || ''}
                      onChange={e => {
                        const PREFIX = '+250 7';
                        let val = e.target.value;
                        if (!val.startsWith(PREFIX)) val = PREFIX + val.replace(/^\+250\s*7?/, '');
                        const digits = val.slice(PREFIX.length).replace(/\D/g, '').slice(0, 8);
                        setUpdateForm(f => ({ ...f, phone: PREFIX + digits }));
                        setUpdateErrors(x => ({ ...x, phone: '' }));
                      }}
                      className="w-full px-4 py-2.5 text-sm border-2 border-gray-200 rounded-xl focus:border-blue-500 focus:outline-none"
                    />
                  </InputField>

                  {/* Email */}
                  <InputField label="Email Address" icon={faEnvelopeOpen} error={updateErrors.email}>
                    <input
                      type="email"
                      value={updateForm.email || ''}
                      onChange={e => { setUpdateForm(f => ({ ...f, email: e.target.value })); setUpdateErrors(x => ({ ...x, email: '' })); }}
                      placeholder="patient@example.com"
                      className="w-full px-4 py-2.5 text-sm border-2 border-gray-200 rounded-xl focus:border-blue-500 focus:outline-none"
                    />
                  </InputField>

                  {/* Address */}
                  <div className="md:col-span-2">
                    <InputField label="Home Address" icon={faMapMarkerAlt}>
                      <textarea
                        rows={2}
                        value={updateForm.address || ''}
                        onChange={e => setUpdateForm(f => ({ ...f, address: e.target.value }))}
                        placeholder="Street, Sector, District, Province"
                        className="w-full px-4 py-2.5 text-sm border-2 border-gray-200 rounded-xl resize-none focus:border-blue-500 focus:outline-none"
                      />
                    </InputField>
                  </div>
                </div>
              )}

              {/* ── STEP 2 : Medical & Insurance ── */}
              {updateStep === 2 && (
                <div className="space-y-5">

                  {/* Insurance */}
                  <div className="bg-blue-50 rounded-2xl p-5 border border-blue-100">
                    <div className="flex items-center gap-2 mb-4">
                      <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center flex-shrink-0">
                        <FontAwesomeIcon icon={faShieldVirus} className="text-white text-sm" />
                      </div>
                      <div>
                        <span className="text-sm font-bold text-blue-800">Medical Insurance</span>
                        <p className="text-xs text-blue-500">Update the patient's insurance scheme</p>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 mb-4">
                      {INSURANCE_OPTIONS.map(opt => {
                        const colorMap = {
                          green:  { active: 'bg-green-600 border-green-600 text-white', inactive: 'bg-white border-gray-200 text-gray-700 hover:border-green-400 hover:bg-green-50', hint: 'text-green-600' },
                          blue:   { active: 'bg-blue-600 border-blue-600 text-white',   inactive: 'bg-white border-gray-200 text-gray-700 hover:border-blue-400 hover:bg-blue-50',   hint: 'text-blue-600' },
                          purple: { active: 'bg-purple-600 border-purple-600 text-white',inactive: 'bg-white border-gray-200 text-gray-700 hover:border-purple-400 hover:bg-purple-50',hint: 'text-purple-600' },
                          orange: { active: 'bg-orange-500 border-orange-500 text-white',inactive: 'bg-white border-gray-200 text-gray-700 hover:border-orange-400 hover:bg-orange-50',hint: 'text-orange-600' },
                          teal:   { active: 'bg-teal-600 border-teal-600 text-white',   inactive: 'bg-white border-gray-200 text-gray-700 hover:border-teal-400 hover:bg-teal-50',   hint: 'text-teal-600' },
                          gray:   { active: 'bg-gray-500 border-gray-500 text-white',   inactive: 'bg-white border-gray-200 text-gray-500 hover:border-gray-400 hover:bg-gray-50',   hint: 'text-gray-400' },
                        };
                        const cls = colorMap[opt.color] || colorMap.gray;
                        const isSelected = updateForm.insurance_type === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              setUpdateForm(f => ({
                                ...f,
                                insurance_type: isSelected ? '' : opt.id,
                                insurance_number: isSelected ? '' : f.insurance_number,
                              }));
                            }}
                            className={`relative flex flex-col items-start gap-1 px-3.5 py-3 rounded-xl text-left border-2 transition-all shadow-sm ${isSelected ? cls.active : cls.inactive}`}
                          >
                            {isSelected && (
                              <span className="absolute top-2 right-2 w-4 h-4 rounded-full bg-white/30 flex items-center justify-center">
                                <FontAwesomeIcon icon={faCheckCircle} className="text-white text-[10px]" />
                              </span>
                            )}
                            <span className="font-bold text-sm leading-tight">{opt.label}</span>
                            <span className={`text-[10px] font-medium leading-tight ${isSelected ? 'text-white/80' : cls.hint}`}>{opt.hint}</span>
                          </button>
                        );
                      })}
                    </div>

                    {updateForm.insurance_type && updateForm.insurance_type !== 'none' && (
                      <div className="bg-white rounded-xl border-2 border-blue-200 p-4">
                        <label className="block text-xs font-bold text-blue-700 uppercase tracking-wider mb-2">
                          Insurance Number / Member Code
                        </label>
                        {INSURANCE_PREFIX[updateForm.insurance_type] ? (
                          <div className="flex items-center border-2 border-gray-200 rounded-xl overflow-hidden focus-within:border-blue-500 bg-gray-50 transition-all">
                            <span className="px-3 py-2.5 text-sm font-mono font-bold text-blue-700 bg-blue-50 border-r-2 border-gray-200 select-none whitespace-nowrap">
                              {INSURANCE_PREFIX[updateForm.insurance_type]}
                            </span>
                            <input
                              type="text"
                              value={updateForm.insurance_number.startsWith(INSURANCE_PREFIX[updateForm.insurance_type])
                                ? updateForm.insurance_number.slice(INSURANCE_PREFIX[updateForm.insurance_type].length)
                                : updateForm.insurance_number}
                              onChange={e => {
                                const prefix = INSURANCE_PREFIX[updateForm.insurance_type];
                                const raw = e.target.value.replace(/^[A-Z]+[\/\-]/, '');
                                setUpdateForm(f => ({ ...f, insurance_number: raw ? prefix + raw : '' }));
                              }}
                              placeholder={INSURANCE_OPTIONS.find(o => o.id === updateForm.insurance_type)?.placeholder || ''}
                              className="flex-1 px-3 py-2.5 text-sm bg-transparent focus:outline-none font-mono"
                            />
                          </div>
                        ) : updateForm.insurance_type === 'mutuelle' ? (
                          <div className="relative">
                            <input
                              type="text"
                              value={updateForm.insurance_number || ''}
                              onChange={e => {
                                const digits = e.target.value.replace(/\D/g, '').slice(0, 16);
                                setUpdateForm(f => ({ ...f, insurance_number: digits }));
                                setUpdateErrors(x => ({ ...x, insurance_number: '' }));
                              }}
                              placeholder="1 1991 8 0012345 6 78"
                              maxLength={16}
                              className={`w-full px-4 py-2.5 text-sm border-2 rounded-xl focus:outline-none transition-all bg-gray-50 font-mono ${
                                (updateForm.insurance_number || '').length > 0 && (updateForm.insurance_number || '').length !== 16
                                  ? 'border-rose-400 focus:border-rose-500'
                                  : (updateForm.insurance_number || '').length === 16
                                    ? 'border-green-400 focus:border-green-500'
                                    : 'border-gray-200 focus:border-blue-500'
                              }`}
                            />
                            <span className={`absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold font-mono ${
                              (updateForm.insurance_number || '').length === 16 ? 'text-green-600' : 'text-gray-400'
                            }`}>
                              {(updateForm.insurance_number || '').length}/16
                            </span>
                          </div>
                        ) : (
                          <input
                            type="text"
                            value={updateForm.insurance_number || ''}
                            onChange={e => setUpdateForm(f => ({ ...f, insurance_number: e.target.value }))}
                            placeholder={INSURANCE_OPTIONS.find(o => o.id === updateForm.insurance_type)?.placeholder || ''}
                            className="w-full px-4 py-2.5 text-sm border-2 border-gray-200 rounded-xl focus:border-blue-500 focus:outline-none transition-all bg-gray-50 font-mono"
                          />
                        )}
                        {updateErrors.insurance_number && (
                          <span className="flex items-center gap-1 text-xs text-rose-500 mt-1.5">
                            <FontAwesomeIcon icon={faExclamationTriangle} className="text-xs" />
                            {updateErrors.insurance_number}
                          </span>
                        )}
                        <p className="mt-1.5 text-[11px] text-gray-400">
                          Format: {INSURANCE_OPTIONS.find(o => o.id === updateForm.insurance_type)?.hint}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="px-6 py-4 border-t border-gray-100 flex justify-between items-center flex-shrink-0 bg-gray-50">
              <button
                onClick={updateStep === 1 ? closeUpdateModal : () => setUpdateStep(1)}
                className="px-5 py-2.5 text-sm font-semibold text-gray-600 bg-white border border-gray-200 hover:bg-gray-100 rounded-xl transition-all flex items-center gap-2"
              >
                {updateStep === 1 ? (
                  <><FontAwesomeIcon icon={faTimes} /> Cancel</>
                ) : (
                  <><FontAwesomeIcon icon={faArrowLeft} /> Back</>
                )}
              </button>
              {updateStep === 1 ? (
                <GradientButton
                  onClick={() => {
                    const e = {};
                    if (!updateForm.name?.trim()) e.name = 'Full name is required';
                    if (!updateForm.national_id?.trim()) e.national_id = 'National ID is required';
                    else if (!/^\d{16}$/.test(updateForm.national_id.trim())) e.national_id = 'National ID must be exactly 16 digits';
                    if (updateForm.phone && updateForm.phone.trim() !== '+250 ' && !/^\+250 \d{9}$/.test(updateForm.phone.trim())) e.phone = 'Format: +250 7XXXXXXXX';
                    if (updateForm.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(updateForm.email)) e.email = 'Invalid email address';
                    if (Object.keys(e).length > 0) { setUpdateErrors(e); return; }
                    setUpdateStep(2);
                  }}
                  icon={faArrowRight}
                  variant="info"
                >
                  Continue to Medical Insurance
                </GradientButton>
              ) : (
                <GradientButton onClick={handleUpdate} loading={updating} icon={faSave} variant="info">
                  {updating ? 'Saving...' : 'Save Changes'}
                </GradientButton>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );

  // Analytics Dashboard with REDUCED SIZE Staff Overview Card
  const renderAnalytics = () => (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-5">
        {[
          { label: 'Total Registrations', value: todayStats.registered, gradient: 'from-blue-500 to-cyan-500', icon: faUserPlus },
          { label: 'Completed', value: todayStats.completed, gradient: 'from-emerald-500 to-green-500', icon: faCheckCircle },
          { label: 'Pending', value: todayStats.pending, gradient: 'from-amber-500 to-orange-500', icon: faHourglassHalf },
          { label: 'Total Patients', value: todayStats.total, gradient: 'from-violet-500 to-purple-500', icon: faUsers },
        ].map(stat => (
          <GlassCard key={stat.label} className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-gray-500">{stat.label}</p>
                <p className="text-3xl font-bold text-gray-800 mt-1">{loadingStats ? '—' : stat.value}</p>
              </div>
              <div className={`w-12 h-12 rounded-xl bg-gradient-to-r ${stat.gradient} flex items-center justify-center shadow-lg`}>
                <FontAwesomeIcon icon={stat.icon} className="text-white text-lg" />
              </div>
            </div>
          </GlassCard>
        ))}
      </div>

      {/* REDUCED SIZE Staff Overview Card */}
      <GlassCard className="p-3">
        <h3 className="text-sm font-bold text-gray-800 mb-2 flex items-center gap-1.5">
          <FontAwesomeIcon icon={faUserMd} className="text-teal-500 text-xs" /> 
          Staff Overview
        </h3>
        <div className="grid grid-cols-2 gap-2">
          {[
            { role: 'doctor', label: 'Doctors', icon: faStethoscope, color: 'purple', count: staffList.filter(s => s.role === 'doctor').length },
            { role: 'nurse', label: 'Nurses', icon: faHeartbeat, color: 'emerald', count: staffList.filter(s => s.role === 'nurse').length },
          ].map(staff => (
            <div key={staff.role} className="text-center p-2 rounded-lg bg-gray-50">
              <div className={`w-8 h-8 rounded-lg bg-${staff.color}-100 flex items-center justify-center mx-auto mb-1`}>
                <FontAwesomeIcon icon={staff.icon} className={`text-${staff.color}-600 text-sm`} />
              </div>
              <p className="text-xl font-bold text-gray-800">{staff.count}</p>
              <p className="text-[14px] text-gray-500">{staff.label}</p>
            </div>
          ))}
        </div>
      </GlassCard>

      <GlassCard className="p-5">
        <h3 className="text-lg font-bold text-gray-800 mb-4 flex items-center gap-2">
          <FontAwesomeIcon icon={faChartLine} className="text-teal-500" /> Weekly Registration Trends
        </h3>
        <div className="space-y-3">
          {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day, idx) => {
            const width = [70, 55, 85, 45, 90, 35, 25][idx];
            return (
              <div key={day} className="flex items-center gap-3">
                <span className="w-10 text-sm font-medium text-gray-600">{day}</span>
                <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
                  <div className="h-full bg-gradient-to-r from-teal-500 to-emerald-500 rounded-full" style={{ width: `${width}%` }} />
                </div>
                <span className="text-xs font-mono text-gray-500">{width}%</span>
              </div>
            );
          })}
        </div>
      </GlassCard>
    </div>
  );

  // Activity Log
  const renderActivityLog = () => (
    <GlassCard className="overflow-hidden">
      <div className="px-5 py-4 border-b border-gray-100 bg-gradient-to-r from-amber-50 to-orange-50">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500 to-orange-500 flex items-center justify-center shadow-md">
            <FontAwesomeIcon icon={faHistory} className="text-white text-lg" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-gray-800">Patient Activity Log</h2>
            <p className="text-xs text-gray-500">Track all patient registrations, assignments, and completions</p>
          </div>
          <div className="ml-auto flex items-center gap-1.5 px-3 py-1.5 bg-emerald-100 rounded-full">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-xs font-semibold text-emerald-700">Live · 5s</span>
          </div>
        </div>
      </div>
      <div className="divide-y divide-gray-100">
        {loadingRecent ? (
          <div className="p-10 text-center"><FontAwesomeIcon icon={faSpinner} className="animate-spin text-amber-500" /> Loading...</div>
        ) : recentPatients.length === 0 ? (
          <div className="p-10 text-center text-gray-400">No activity recorded</div>
        ) : (
          recentPatients.slice(0, 15).map(patient => (
            <div key={patient.patient_id} className={`p-4 hover:bg-gray-50 transition-colors flex items-start gap-3 ${newlyCompletedIds.has(patient.patient_id) ? 'newly-completed bg-emerald-50/60' : ''}`}>
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${
                patient.status?.toLowerCase() === 'completed' ? 'bg-emerald-100' : patient.status?.toLowerCase() === 'pending' ? 'bg-amber-100' : 'bg-blue-100'
              }`}>
                <FontAwesomeIcon
                  icon={patient.status?.toLowerCase() === 'completed' ? faCheckDouble : patient.status?.toLowerCase() === 'pending' ? faUserMd : faUserPlus}
                  className={patient.status?.toLowerCase() === 'completed' ? 'text-emerald-600' : patient.status?.toLowerCase() === 'pending' ? 'text-amber-600' : 'text-blue-600'}
                />
              </div>
              <div className="flex-1">
                <p className="font-semibold text-gray-800">{patient.name}</p>
                <p className="text-xs text-gray-500 font-mono">{patient.patient_id}</p>
                <div className="flex items-center gap-3 mt-1 text-xs flex-wrap">
                  <StatusBadge status={patient.status} />
                  {newlyCompletedIds.has(patient.patient_id) && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-emerald-600 text-white text-[10px] font-bold rounded-full animate-bounce">
                      🔬 Analysis Done
                    </span>
                  )}
                  {patient.assigned_to_name && (
                    <span className="text-gray-500 flex items-center gap-1">
                      <StaffAvatar role={patient.assigned_to_role} name={patient.assigned_to_name} size="sm" />
                      <span>{patient.assigned_to_name}</span>
                    </span>
                  )}
                  <span className="text-gray-400 text-[10px]">
                    {new Date(patient.registered_at || Date.now()).toLocaleString()}
                  </span>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </GlassCard>
  );

  const renderContent = () => {
    switch (activeMenu) {
      case 'register': return renderRegisterForm();
      case 'list':     return renderPatientDirectory();
      case 'stats':    return renderAnalytics();
      case 'recent':   return renderActivityLog();
      default: return renderRegisterForm();
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-teal-50/30">
      <style>{`
        * { font-family: 'Inter', system-ui, -apple-system, sans-serif; }
        ::-webkit-scrollbar { width: 8px; height: 8px; }
        ::-webkit-scrollbar-track { background: #f1f5f9; border-radius: 10px; }
        ::-webkit-scrollbar-thumb { background: linear-gradient(135deg, #14b8a6, #06b6d4); border-radius: 10px; }
        .animate-fade-in { animation: fadeIn 0.4s ease-out; }
        @keyframes fadeIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
        .newly-completed { animation: completedPulse 1.2s ease-in-out 3; }
        @keyframes completedPulse {
          0%, 100% { box-shadow: 0 0 0 0 rgba(16,185,129,0); }
          50% { box-shadow: 0 0 0 8px rgba(16,185,129,0.25); }
        }
      `}</style>
      <ReceptionistSidebar
        activeMenu={activeMenu}
        onMenuChange={setActiveMenu}
        onLogout={logout}
        user={user}
        isCollapsed={sidebarCollapsed}
        onToggleCollapse={toggleSidebar}
      />
      {/* ── Top header bar with notification bell ── */}
      <div className={`fixed top-0 right-0 z-30 bg-white/90 backdrop-blur-sm border-b border-gray-100 shadow-sm transition-all duration-300 ${sidebarCollapsed ? 'left-20' : 'left-64'}`}>
        <div className="flex items-center justify-between px-6 py-3">
          <div>
            <h1 className="text-sm font-bold text-gray-800 tracking-tight">
              {{ register: 'Register Patient', list: 'Patient Directory', stats: 'Analytics Hub', recent: 'Activity Log', settings: 'Settings' }[activeMenu] || 'Dashboard'}
            </h1>
            <p className="text-xs text-gray-500">
              Welcome back, <span className="font-semibold text-teal-600">{user?.name || 'Receptionist'}</span>
            </p>
          </div>
          <div className="flex items-center gap-2">
            {/* X-Ray Ready Notification Bell */}
            <XRayNotificationBell token={token} userRole={user?.role} />
            <LanguageSwitcher theme="light" />
          </div>
        </div>
      </div>
      <main className={`transition-all duration-300 pt-16 ${sidebarCollapsed ? 'pl-20' : 'pl-64'}`}>
        <div className="max-w-7xl mx-auto px-6 py-8">
          <div className="animate-fade-in">{renderContent()}</div>
        </div>
      </main>
    </div>
  );
};

export default ReceptionistDashboard;