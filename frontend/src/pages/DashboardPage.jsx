import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { analysisService } from '../services/analysisService';
import { useDropzone } from 'react-dropzone';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faHospitalAlt, faStethoscope, faUserMd, faBriefcaseMedical, faHistory,
  faSignOutAlt, faUser, faIdBadge, faBirthdayCake, faVenusMars, faClipboard,
  faArrowRight, faCloudUploadAlt, faFileMedicalAlt, faMousePointer, faInfoCircle,
  faMicroscope, faRedo, faChartLine, faChartBar, faDiagnoses, faChartPie,
  faClipboardCheck, faClock, faExclamationCircle, faExclamationTriangle,
  faCogs, faTimes, faVirus, faCheckCircle, faPercentage, faPrint, faDownload,
  faFilter, faCheck, faTrash, faUpload, faSearch, faUserCheck, faUnlink,
  faGlobe, faCommentMedical, faRobot, faExpand, faMinus,
  faSpinner, faPaperPlane, faEnvelope, faLock, faCalendar,
  faCopy, faHourglassHalf, faListAlt, faChartArea, faEye,
  faTachometerAlt, faUsers, faFileInvoice, faBell, faChevronLeft, faChevronDown, faChevronUp,
  faChevronRight, faDashboard, faFolderOpen, faChartSimple, faXRay,
  faFileAlt, faUserCircle, faShieldAlt, faCircle, faSync,
  faFilePdf, faShield, faAward, faStar, faBarChart,
  faPaperclip, faLungs, faHandPeace,
  faGear, faCameraRetro, faKey, faToggleOn, faToggleOff,
  faBell as faBellSolid, faPalette, faTrashAlt, faUserEdit,
  faEyeSlash, faMoon, faSun, faLanguage,
  faPen,
} from '@fortawesome/free-solid-svg-icons';
import { useToast } from '../hooks/useToast';
import { toast as hotToast } from 'react-hot-toast';

// ============================================
// UTILITY FUNCTIONS
// ============================================
const copyToClipboard = (text) => {
  navigator.clipboard?.writeText(text).then(() => {
    hotToast.success('Copied!');
  }).catch(() => {
    const el = document.createElement('textarea');
    el.value = text;
    document.body.appendChild(el);
    el.select();
    document.execCommand('copy');
    document.body.removeChild(el);
    hotToast.success('Copied!');
  });
};

// ============================================
// SETTINGS PAGE COMPONENT
// ============================================
const SettingsPage = ({ user, token, t, toast, updateUser, autoRefresh, setAutoRefresh, currentLanguage, setLanguage }) => {
  const [activeTab, setActiveTab] = useState('profile');
  const [profileData, setProfileData] = useState({
    name: user?.name || '',
    email: user?.email || '',
    phone: user?.phone || '',
    department: user?.department || '',
    bio: user?.bio || '',
  });
  const [profilePicture, setProfilePicture] = useState(user?.avatar || null);
  const [profilePicPreview, setProfilePicPreview] = useState(user?.avatar || null);
  const [savingProfile, setSavingProfile] = useState(false);

  // Sync preview whenever user.avatar changes in AuthContext (after save or login)
  useEffect(() => {
    setProfilePicPreview(user?.avatar || null);
  }, [user?.avatar]);

  const [passwordData, setPasswordData] = useState({ current: '', newPass: '', confirm: '' });
  const [showPasswords, setShowPasswords] = useState({ current: false, newPass: false, confirm: false });
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordStrength, setPasswordStrength] = useState(0);

  const [notifications, setNotifications] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('tbai_notifications') || 'null');
      return saved || {
        emailAlerts: true,
        xrayReady: true,
        weeklyReport: true,
        criticalCases: true,
        systemUpdates: true,
      };
    } catch { return { emailAlerts: true, xrayReady: true, weeklyReport: true, criticalCases: true, systemUpdates: true }; }
  });

  const [preferences, setPreferences] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('tbai_preferences') || 'null');
      return saved || {
        autoRefresh: autoRefresh ?? true,
        defaultLanguage: currentLanguage || 'en',
        compactMode: false,
        highContrast: false,
        soundAlerts: true,
      };
    } catch { return { autoRefresh: autoRefresh ?? true, defaultLanguage: currentLanguage || 'en', compactMode: false, highContrast: false, soundAlerts: true }; }
  });

  const fileInputRef = useRef(null);

  const calcPasswordStrength = (pass) => {
    let score = 0;
    if (pass.length >= 8) score++;
    if (pass.length >= 12) score++;
    if (/[A-Z]/.test(pass)) score++;
    if (/[0-9]/.test(pass)) score++;
    if (/[^A-Za-z0-9]/.test(pass)) score++;
    return score;
  };

  const handleProfilePicChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > 3 * 1024 * 1024) {
      toast.error('Image must be under 3MB');
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      // Only update the local preview — do NOT persist base64 to AuthContext/localStorage.
      // The server URL returned after save will be persisted instead.
      setProfilePicPreview(ev.target.result);
      setProfilePicture(file);
    };
    reader.readAsDataURL(file);
  };

  const handleSaveProfile = async () => {
    if (!profileData.name.trim()) { toast.error('Name is required'); return; }
    setSavingProfile(true);
    try {
      const base = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
      const formData = new FormData();
      Object.entries(profileData).forEach(([k, v]) => formData.append(k, v));
      if (profilePicture instanceof File) formData.append('avatar', profilePicture);

      const res = await fetch(`${base}/auth/profile`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success !== false) {
        toast.success('Profile updated successfully');
        // Backend now returns absolute URL directly (e.g. http://localhost:5000/profile/avatar_123.jpg)
        const savedAvatar = data.user?.avatar || user?.avatar || '';
        setProfilePicture(null);
        if (updateUser) {
          updateUser({
            name:       profileData.name,
            email:      profileData.email || user?.email,
            phone:      profileData.phone,
            department: profileData.department,
            bio:        profileData.bio,
            avatar:     savedAvatar,
          });
          // useEffect [user?.avatar] will update profilePicPreview automatically
        }
      } else {
        toast.error(data.message || 'Failed to update profile');
      }
    } catch {
      toast.error('Connection error. Please try again.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async () => {
    if (!passwordData.current) { toast.error('Current password is required'); return; }
    if (passwordData.newPass.length < 8) { toast.error('New password must be at least 8 characters'); return; }
    if (passwordData.newPass !== passwordData.confirm) { toast.error('Passwords do not match'); return; }
    setSavingPassword(true);
    try {
      const base = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
      const res = await fetch(`${base}/auth/change-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ current_password: passwordData.current, new_password: passwordData.newPass }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success !== false) {
        toast.success('Password changed successfully');
        setPasswordData({ current: '', newPass: '', confirm: '' });
        setPasswordStrength(0);
      } else {
        toast.error(data.message || 'Failed to change password');
      }
    } catch {
      toast.error('Connection error. Please try again.');
    } finally {
      setSavingPassword(false);
    }
  };

  const strengthLabel = ['', 'Weak', 'Fair', 'Good', 'Strong', 'Excellent'][passwordStrength];
  const strengthColor = ['', 'bg-red-400', 'bg-orange-400', 'bg-yellow-400', 'bg-emerald-400', 'bg-emerald-500'][passwordStrength];

  const tabs = [
    { id: 'profile',       label: 'Profile',       icon: faUserEdit },
    { id: 'password',      label: 'Password',      icon: faKey },
    { id: 'notifications', label: 'Notifications', icon: faBellSolid },
    { id: 'preferences',   label: 'Preferences',   icon: faPalette },
  ];

  const ToggleSwitch = ({ checked, onChange }) => (
    <button
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors duration-200 focus:outline-none ${checked ? 'bg-[#134e4a]' : 'bg-gray-200'}`}
    >
      <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-md transition-transform duration-200 ${checked ? 'translate-x-6' : 'translate-x-1'}`} />
    </button>
  );

  return (
    <div className="space-y-6 animate-fade-in font-['Times_New_Roman',Times,serif]">
      {/* Header */}
      <div className="bg-white rounded-2xl px-6 py-5 shadow-soft border border-primary-100">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#134e4a] to-sky-500 flex items-center justify-center shadow">
            <FontAwesomeIcon icon={faGear} className="text-white" style={{ width: 16 }} />
          </div>
          <div>
            <h2 className="text-lg font-bold text-primary-900">Settings</h2>
            <p className="text-xs text-primary-400">Manage your account and preferences</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Sidebar Tabs */}
        <div className="lg:col-span-1">
          <div className="bg-white rounded-2xl shadow-soft border border-primary-100 overflow-hidden">
            {tabs.map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`w-full flex items-center gap-3 px-5 py-4 text-sm font-semibold transition-all duration-150 border-b border-primary-50 last:border-b-0
                  ${activeTab === tab.id
                    ? 'bg-[#134e4a] text-white'
                    : 'text-primary-600 hover:bg-primary-50 hover:text-primary-900'}`}
              >
                <FontAwesomeIcon icon={tab.icon} style={{ width: 14 }} />
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Content Panel */}
        <div className="lg:col-span-3">
          {/* ── Profile Tab ── */}
          {activeTab === 'profile' && (
            <div className="bg-white rounded-2xl shadow-soft border border-primary-100 p-6 space-y-6">
              <h3 className="text-base font-bold text-primary-900 flex items-center gap-2">
                <FontAwesomeIcon icon={faUserEdit} className="text-[#0d9488]" style={{ width: 14 }} />
                Update Profile
              </h3>

              {/* Avatar */}
              <div className="flex items-center gap-6">
                <div className="relative group">
                  <div className="w-20 h-20 rounded-2xl overflow-hidden bg-gradient-to-br from-[#134e4a] to-sky-400 flex items-center justify-center shadow-md">
                    {profilePicPreview
                      ? <img src={profilePicPreview} alt="avatar" className="w-full h-full object-cover" />
                      : <FontAwesomeIcon icon={faUserMd} className="text-white text-3xl" />
                    }
                  </div>
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="absolute inset-0 rounded-2xl bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center"
                  >
                    <FontAwesomeIcon icon={faCameraRetro} className="text-white text-lg" />
                  </button>
                  <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleProfilePicChange} />
                </div>
                <div>
                  <p className="font-bold text-primary-900 text-sm">{profileData.name || user?.name || 'Doctor'}</p>
                  <p className="text-xs text-primary-400 mt-0.5">{user?.role || 'Medical Staff'}</p>
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="mt-2 text-xs text-sky-600 hover:text-sky-800 font-semibold flex items-center gap-1 transition-colors"
                  >
                    <FontAwesomeIcon icon={faUpload} style={{ width: 10 }} /> Change photo
                  </button>
                  {profilePicPreview && profilePicPreview !== user?.avatar && (
                    <button
                      onClick={() => { setProfilePicPreview(user?.avatar || null); setProfilePicture(null); }}
                      className="mt-1 text-xs text-red-400 hover:text-red-600 font-semibold flex items-center gap-1 transition-colors"
                    >
                      <FontAwesomeIcon icon={faTimes} style={{ width: 10 }} /> Remove
                    </button>
                  )}
                </div>
              </div>

              {/* Form Fields */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {[
                  { label: 'Full Name', key: 'name', icon: faUser, placeholder: 'Dr. John Doe', required: true },
                  { label: 'Email Address', key: 'email', icon: faEnvelope, placeholder: 'doctor@hospital.rw', type: 'email' },
                  { label: 'Phone Number', key: 'phone', icon: faUser, placeholder: '+250 7XX XXX XXX' },
                  { label: 'Department', key: 'department', icon: faHospitalAlt, placeholder: 'Radiology, Pulmonology…' },
                ].map(({ label, key, icon, placeholder, type, required }) => (
                  <div key={key}>
                    <label className="block text-xs font-bold text-primary-700 mb-1.5">
                      {label} {required && <span className="text-red-400">*</span>}
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <FontAwesomeIcon icon={icon} className="text-primary-300" style={{ width: 12 }} />
                      </div>
                      <input
                        type={type || 'text'}
                        value={profileData[key]}
                        onChange={e => setProfileData(prev => ({ ...prev, [key]: e.target.value }))}
                        placeholder={placeholder}
                        className="w-full pl-9 pr-4 py-2.5 text-sm border border-primary-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-300 focus:border-sky-400 transition-all bg-primary-50/50"
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div>
                <label className="block text-xs font-bold text-primary-700 mb-1.5">Short Bio</label>
                <textarea
                  rows={3}
                  value={profileData.bio}
                  onChange={e => setProfileData(prev => ({ ...prev, bio: e.target.value }))}
                  placeholder="Write a short professional bio…"
                  className="w-full px-4 py-2.5 text-sm border border-primary-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-300 focus:border-sky-400 transition-all bg-primary-50/50 resize-none"
                />
              </div>

              <div className="flex justify-end">
                <button
                  onClick={handleSaveProfile}
                  disabled={savingProfile}
                  className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#134e4a] text-white text-sm font-bold hover:bg-[#115e59] disabled:opacity-60 transition-all shadow-sm"
                >
                  {savingProfile
                    ? <FontAwesomeIcon icon={faSpinner} className="animate-spin" style={{ width: 13 }} />
                    : <FontAwesomeIcon icon={faCheckCircle} style={{ width: 13 }} />}
                  {savingProfile ? 'Saving…' : 'Save Profile'}
                </button>
              </div>
            </div>
          )}

          {/* ── Password Tab ── */}
          {activeTab === 'password' && (
            <div className="bg-white rounded-2xl shadow-soft border border-primary-100 p-6 space-y-6">
              <h3 className="text-base font-bold text-primary-900 flex items-center gap-2">
                <FontAwesomeIcon icon={faKey} className="text-[#0d9488]" style={{ width: 14 }} />
                Change Password
              </h3>

              <div className="bg-sky-50 border border-sky-200 rounded-xl px-4 py-3 text-xs text-sky-700 flex items-start gap-2">
                <FontAwesomeIcon icon={faInfoCircle} className="mt-0.5 flex-shrink-0" style={{ width: 12 }} />
                <span>Use a strong password of at least 8 characters with uppercase, numbers, and symbols.</span>
              </div>

              <div className="space-y-4">
                {[
                  { label: 'Current Password', key: 'current', placeholder: 'Enter current password' },
                  { label: 'New Password', key: 'newPass', placeholder: 'Enter new password' },
                  { label: 'Confirm New Password', key: 'confirm', placeholder: 'Re-enter new password' },
                ].map(({ label, key, placeholder }) => (
                  <div key={key}>
                    <label className="block text-xs font-bold text-primary-700 mb-1.5">{label}</label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <FontAwesomeIcon icon={faLock} className="text-primary-300" style={{ width: 12 }} />
                      </div>
                      <input
                        type={showPasswords[key] ? 'text' : 'password'}
                        value={passwordData[key]}
                        onChange={e => {
                          setPasswordData(prev => ({ ...prev, [key]: e.target.value }));
                          if (key === 'newPass') setPasswordStrength(calcPasswordStrength(e.target.value));
                        }}
                        placeholder={placeholder}
                        className="w-full pl-9 pr-10 py-2.5 text-sm border border-primary-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-300 focus:border-sky-400 transition-all bg-primary-50/50"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPasswords(prev => ({ ...prev, [key]: !prev[key] }))}
                        className="absolute inset-y-0 right-0 pr-3 flex items-center text-primary-300 hover:text-primary-600 transition-colors"
                      >
                        <FontAwesomeIcon icon={showPasswords[key] ? faEyeSlash : faEye} style={{ width: 13 }} />
                      </button>
                    </div>
                  </div>
                ))}

                {/* Password strength bar */}
                {passwordData.newPass && (
                  <div>
                    <div className="flex justify-between items-center mb-1.5">
                      <span className="text-xs text-primary-400">Password strength</span>
                      <span className={`text-xs font-bold ${passwordStrength >= 4 ? 'text-emerald-600' : passwordStrength >= 2 ? 'text-yellow-600' : 'text-red-500'}`}>
                        {strengthLabel}
                      </span>
                    </div>
                    <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${strengthColor}`}
                        style={{ width: `${(passwordStrength / 5) * 100}%` }}
                      />
                    </div>
                  </div>
                )}

                {/* Match indicator */}
                {passwordData.confirm && (
                  <div className={`flex items-center gap-1.5 text-xs font-medium ${passwordData.newPass === passwordData.confirm ? 'text-emerald-600' : 'text-red-500'}`}>
                    <FontAwesomeIcon icon={passwordData.newPass === passwordData.confirm ? faCheckCircle : faTimes} style={{ width: 12 }} />
                    {passwordData.newPass === passwordData.confirm ? 'Passwords match' : 'Passwords do not match'}
                  </div>
                )}
              </div>

              <div className="flex justify-end">
                <button
                  onClick={handleChangePassword}
                  disabled={savingPassword}
                  className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#134e4a] text-white text-sm font-bold hover:bg-[#115e59] disabled:opacity-60 transition-all shadow-sm"
                >
                  {savingPassword
                    ? <FontAwesomeIcon icon={faSpinner} className="animate-spin" style={{ width: 13 }} />
                    : <FontAwesomeIcon icon={faKey} style={{ width: 13 }} />}
                  {savingPassword ? 'Changing…' : 'Change Password'}
                </button>
              </div>
            </div>
          )}

          {/* ── Notifications Tab ── */}
          {activeTab === 'notifications' && (
            <div className="bg-white rounded-2xl shadow-soft border border-primary-100 p-6 space-y-5">
              <h3 className="text-base font-bold text-primary-900 flex items-center gap-2">
                <FontAwesomeIcon icon={faBellSolid} className="text-[#0d9488]" style={{ width: 14 }} />
                Notification Settings
              </h3>

              {[
                { key: 'emailAlerts',    label: 'Email Alerts',        desc: 'Receive analysis results and reports via email' },
                { key: 'xrayReady',      label: 'X-Ray Ready Alerts',  desc: 'Get notified when a new X-ray is ready for analysis' },
                { key: 'criticalCases',  label: 'Critical Case Alerts', desc: 'Immediate alerts for high-triage results' },
                { key: 'weeklyReport',   label: 'Weekly Report',        desc: 'Summary report every Monday morning' },
                { key: 'systemUpdates',  label: 'System Updates',       desc: 'News about platform features and maintenance' },
              ].map(({ key, label, desc }) => (
                <div key={key} className="flex items-center justify-between py-3 border-b border-primary-50 last:border-b-0">
                  <div>
                    <p className="text-sm font-semibold text-primary-800">{label}</p>
                    <p className="text-xs text-primary-400 mt-0.5">{desc}</p>
                  </div>
                  <ToggleSwitch
                    checked={notifications[key]}
                    onChange={val => setNotifications(prev => ({ ...prev, [key]: val }))}
                  />
                </div>
              ))}

              <div className="flex justify-end pt-2">
                <button
                  onClick={() => {
                    // Persist to localStorage so settings survive page reloads
                    localStorage.setItem('tbai_notifications', JSON.stringify(notifications));
                    // Sound toggle — write to the shared key read by XRayNotificationBell
                    localStorage.setItem('tbai_sound_enabled', JSON.stringify(notifications.xrayReady || notifications.criticalCases));
                    toast.success('Notification preferences saved');
                  }}
                  className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#134e4a] text-white text-sm font-bold hover:bg-[#115e59] transition-all shadow-sm"
                >
                  <FontAwesomeIcon icon={faCheckCircle} style={{ width: 13 }} />
                  Save Preferences
                </button>
              </div>
            </div>
          )}

          {/* ── Preferences Tab ── */}
          {activeTab === 'preferences' && (
            <div className="bg-white rounded-2xl shadow-soft border border-primary-100 p-6 space-y-5">
              <h3 className="text-base font-bold text-primary-900 flex items-center gap-2">
                <FontAwesomeIcon icon={faPalette} className="text-[#0d9488]" style={{ width: 14 }} />
                App Preferences
              </h3>

              {[
                { key: 'autoRefresh',  label: 'Auto Refresh Dashboard', desc: 'Automatically refresh dashboard data every few seconds' },
                { key: 'soundAlerts',  label: 'Sound Alerts',           desc: 'Play a chime when a new X-ray notification arrives' },
                { key: 'compactMode',  label: 'Compact Mode',           desc: 'Reduce spacing for more content on screen' },
                { key: 'highContrast', label: 'High Contrast Mode',     desc: 'Improve visibility with higher contrast colors' },
              ].map(({ key, label, desc }) => (
                <div key={key} className="flex items-center justify-between py-3 border-b border-primary-50 last:border-b-0">
                  <div>
                    <p className="text-sm font-semibold text-primary-800">{label}</p>
                    <p className="text-xs text-primary-400 mt-0.5">{desc}</p>
                  </div>
                  <ToggleSwitch
                    checked={preferences[key]}
                    onChange={val => {
                      setPreferences(prev => ({ ...prev, [key]: val }));
                      // Wire autoRefresh toggle directly to the live dashboard state
                      if (key === 'autoRefresh' && setAutoRefresh) setAutoRefresh(val);
                      // Wire soundAlerts to shared localStorage key read by XRayNotificationBell
                      if (key === 'soundAlerts') localStorage.setItem('tbai_sound_enabled', JSON.stringify(val));
                      // Wire highContrast to a CSS class on <html>
                      if (key === 'highContrast') document.documentElement.classList.toggle('tbai-high-contrast', val);
                    }}
                  />
                </div>
              ))}

              {/* Default Language — wired to real LanguageContext */}
              <div className="py-3 border-b border-primary-50">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-semibold text-primary-800">Default Language</p>
                    <p className="text-xs text-primary-400 mt-0.5">Changes the interface language immediately</p>
                  </div>
                  <select
                    value={preferences.defaultLanguage}
                    onChange={e => {
                      const code = e.target.value;
                      setPreferences(prev => ({ ...prev, defaultLanguage: code }));
                      if (setLanguage) setLanguage(code);
                    }}
                    className="text-sm border border-primary-200 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-sky-300 bg-primary-50/50 font-semibold text-primary-700"
                  >
                    <option value="en">🇬🇧 English</option>
                    <option value="fr">🇫🇷 Français</option>
                    {/* <option value="rw">🇷🇼 Kinyarwanda</option> */}
                  </select>
                </div>
              </div>

              {/* Danger zone */}
              <div className="bg-red-50 border border-red-100 rounded-xl p-4 mt-2">
                <p className="text-sm font-bold text-red-600 mb-1 flex items-center gap-2">
                  <FontAwesomeIcon icon={faExclamationTriangle} style={{ width: 13 }} />
                  Danger Zone
                </p>
                <p className="text-xs text-red-400 mb-3">These actions are irreversible. Please proceed with caution.</p>
                <button
                  onClick={() => toast.error('Account deletion must be requested through your administrator.')}
                  className="flex items-center gap-2 px-4 py-2 rounded-lg border border-red-300 text-red-600 text-xs font-bold hover:bg-red-100 transition-all"
                >
                  <FontAwesomeIcon icon={faTrashAlt} style={{ width: 11 }} />
                  Request Account Deletion
                </button>
              </div>

              <div className="flex justify-end pt-1">
                <button
                  onClick={() => {
                    localStorage.setItem('tbai_preferences', JSON.stringify(preferences));
                    localStorage.setItem('tbai_sound_enabled', JSON.stringify(preferences.soundAlerts));
                    document.documentElement.classList.toggle('tbai-high-contrast', preferences.highContrast);
                    toast.success('Preferences saved');
                  }}
                  className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#134e4a] text-white text-sm font-bold hover:bg-[#115e59] transition-all shadow-sm"
                >
                  <FontAwesomeIcon icon={faCheckCircle} style={{ width: 13 }} />
                  Save Preferences
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// ============================================
// AI CHAT BOT COMPONENT
// ============================================
const AIChatBot = ({ isOpen, onClose, onOpen, isMinimized, onMinimize, user, token, t, lang }) => {
  const toast = useToast();
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [typing, setTyping] = useState(false);
  const [attachments, setAttachments] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(true);
  const [messageFeedback, setMessageFeedback] = useState({});
  const [editingMsgId, setEditingMsgId] = useState(null);
  const [editText, setEditText] = useState('');
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);
  const fileInputRef = useRef(null);

  const suggestedQuestions = [
    { icon: faLungs, text: "What are the main symptoms of TB?", color: "from-cyan-500 to-blue-500" },
    { icon: faMicroscope, text: "How accurate is the AI detection?", color: "from-emerald-500 to-teal-500" },
    { icon: faClock, text: "How long does analysis take?", color: "from-amber-500 to-orange-500" },
    { icon: faShieldAlt, text: "Is my patient data secure?", color: "from-purple-500 to-indigo-500" },
    { icon: faChartLine, text: "What does the confidence score mean?", color: "from-rose-500 to-pink-500" },
    { icon: faStethoscope, text: "How to interpret X-ray results?", color: "from-sky-500 to-cyan-500" },
  ];

  useEffect(() => {
    if (isOpen && messages.length === 0) {
      setMessages([{ 
        id: 'welcome', 
        role: 'assistant', 
        content: t('chatWelcome'),
        timestamp: new Date(),
        type: 'welcome'
      }]);
    }
  }, [isOpen, messages.length, t]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, typing]);

  useEffect(() => {
    if (isOpen && !isMinimized && inputRef.current) {
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [isOpen, isMinimized]);

  useEffect(() => {
    if (input.length > 0) {
      setShowSuggestions(false);
    }
  }, [input]);

  const ALLOWED_TYPES = [
    'image/jpeg', 'image/png', 'image/gif', 'image/webp',
    'application/pdf',
  ];
  const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
  const MAX_FILE_SIZE = 5 * 1024 * 1024;

  const handleFileSelect = async (e) => {
    const files = Array.from(e.target.files || []);
    for (const file of files) {
      if (!ALLOWED_TYPES.includes(file.type)) {
        toast?.error?.(`Unsupported type: ${file.name}. Use JPG, PNG, GIF, WEBP, or PDF.`);
        continue;
      }
      if (file.size > MAX_FILE_SIZE) {
        toast?.error?.(`${file.name} exceeds 5 MB limit`);
        continue;
      }
      try {
        const base64 = await new Promise((res, rej) => {
          const reader = new FileReader();
          reader.onload = () => res(reader.result.split(',')[1]);
          reader.onerror = rej;
          reader.readAsDataURL(file);
        });
        const isImage = IMAGE_TYPES.includes(file.type);
        setAttachments(prev => [...prev, {
          id: `${Date.now()}-${Math.random()}`,
          name: file.name,
          type: file.type,
          data: base64,
          isImage,
          preview: isImage ? URL.createObjectURL(file) : null,
          sizeKB: Math.round(file.size / 1024),
        }]);
        setShowSuggestions(false);
        toast?.success?.(`${file.name} ready — ${isImage ? 'image will be analysed by AI' : 'PDF text will be extracted'}`);
      } catch {
        toast?.error?.(`Failed to read ${file.name}`);
      }
    }
    e.target.value = '';
  };

  const removeAttachment = (id) => {
    setAttachments(prev => {
      const att = prev.find(a => a.id === id);
      if (att?.preview) URL.revokeObjectURL(att.preview);
      return prev.filter(a => a.id !== id);
    });
  };

  const sendMessage = async (messageText = null) => {
    const userText = messageText || input.trim();
    if ((!userText && attachments.length === 0) || loading) return;

    setInput('');
    setShowSuggestions(false);

    const userMsg = {
      id: Date.now().toString(),
      role: 'user',
      content: userText || '📎 [File attached]',
      attachments: attachments.map(a => ({ name: a.name, type: a.type, preview: a.preview })),
      timestamp: new Date(),
    };
    setMessages(prev => [...prev, userMsg]);

    const sentAttachments = attachments.map(a => ({ name: a.name, type: a.type, data: a.data }));
    setAttachments([]);
    setLoading(true);
    setTyping(true);

    try {
      const base = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
      const history = [...messages, userMsg].map(m => ({
        role: m.role === 'assistant' ? 'assistant' : 'user',
        content: m.content,
      }));

      const response = await fetch(`${base}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          messages: history,
          lang: lang || 'en',
          ...(sentAttachments.length > 0 && { attachments: sentAttachments }),
        }),
      });
      // sentAttachments used for logging only — already sent above

      const data = await response.json().catch(() => ({}));
      const reply = data?.reply
        || (data?.error ? `⚠️ ${data.error}` : null)
        || "I apologize, but I'm having trouble processing your request. Please try again.";

      setTimeout(() => {
        setTyping(false);
        setMessages(prev => [...prev, {
          id: (Date.now() + 1).toString(),
          role: 'assistant',
          content: reply,
          timestamp: new Date(),
        }]);
        setLoading(false);
      }, 300);
    } catch (error) {
      console.error('Chat error:', error);
      setTyping(false);
      setMessages(prev => [...prev, {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: 'Connection error. Please check your internet connection and try again.',
        timestamp: new Date(),
      }]);
      setLoading(false);
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { 
      e.preventDefault(); 
      sendMessage(); 
    }
  };

  const formatTime = (date) =>
    new Date(date).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });

  const clearChat = () => {
    setMessages([{ 
      id: 'welcome', 
      role: 'assistant', 
      content: t('chatWelcome'),
      timestamp: new Date(),
      type: 'welcome'
    }]);
    setShowSuggestions(true);
    setMessageFeedback({});
    toast?.info?.("Chat history cleared");
  };

  const handleFeedback = (msgId, type) => {
    setMessageFeedback(prev => {
      const current = prev[msgId];
      if (current === type) return { ...prev, [msgId]: null };
      if (type === 'liked') toast?.success?.('Thanks for the feedback!');
      return { ...prev, [msgId]: type };
    });
  };

  const startEdit = (msg) => {
    setEditingMsgId(msg.id);
    setEditText(msg.content);
  };

  const saveEdit = async (msgId) => {
    if (!editText.trim()) return;
    const trimmed = editText.trim();
    setEditingMsgId(null);
    setEditText('');

    setMessages(prev => {
      const idx = prev.findIndex(m => m.id === msgId);
      if (idx === -1) return prev;
      const updated = [...prev.slice(0, idx), { ...prev[idx], content: trimmed }];
      return updated;
    });

    setLoading(true);
    setTyping(true);

    try {
      const base = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

      const history = await new Promise(resolve => {
        setMessages(prev => {
          const idx = prev.findIndex(m => m.id === msgId);
          const slice = idx !== -1 ? prev.slice(0, idx + 1) : prev;
          resolve(slice.map(m => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: m.content })));
          return prev;
        });
      });

      const response = await fetch(`${base}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ messages: history, lang: lang || 'en' }),
      });

      const data = await response.json().catch(() => ({}));
      const reply = data?.reply
        || (data?.error ? `⚠️ ${data.error}` : null)
        || "I apologize, but I'm having trouble processing your request. Please try again.";

      setTimeout(() => {
        setTyping(false);
        setMessages(prev => [...prev, {
          id: (Date.now() + 1).toString(),
          role: 'assistant',
          content: reply,
          timestamp: new Date(),
        }]);
        setLoading(false);
      }, 300);
    } catch (error) {
      console.error('Chat edit error:', error);
      setTyping(false);
      setMessages(prev => [...prev, {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: 'Connection error. Please check your internet connection and try again.',
        timestamp: new Date(),
      }]);
      setLoading(false);
    }
  };

  return (
    <>
      {!isOpen && (
        <motion.button
          initial={{ scale: 0, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          onClick={onOpen}
          className="fixed bottom-6 right-6 z-50 group"
        >
          <div className="absolute inset-0 rounded-full bg-gradient-to-r from-cyan-500 to-blue-500 opacity-60 blur-xl group-hover:opacity-100 transition-opacity duration-300" />
          <div className="relative w-14 h-14 rounded-full bg-gradient-to-r from-cyan-500 to-blue-600 flex items-center justify-center shadow-2xl hover:shadow-cyan-500/30 transition-all duration-300">
            <FontAwesomeIcon icon={faRobot} className="text-white text-2xl" />
            <div className="absolute -top-1 -right-1 w-3.5 h-3.5 bg-emerald-400 rounded-full border-2 border-white animate-pulse" />
          </div>
        </motion.button>
      )}

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 50, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 50, scale: 0.9 }}
            transition={{ duration: 0.2, type: 'spring', damping: 25 }}
            className={`fixed bottom-6 right-6 z-50 flex flex-col bg-white rounded-2xl shadow-2xl transition-all duration-300 overflow-hidden ${
              isMinimized ? 'w-80 h-14' : 'w-[400px]'
            }`}
            style={!isMinimized ? {
              height: 'min(520px, calc(100vh - 96px))',
              maxHeight: 'calc(100svh - 96px)',
            } : undefined}
          >
            <div className="flex items-center justify-between px-5 py-3.5 bg-gradient-to-r from-cyan-600 to-blue-700 flex-shrink-0">
              <div className="flex items-center gap-3">
                <div className="relative">
                  <div className="w-9 h-9 rounded-xl bg-white/20 backdrop-blur-sm flex items-center justify-center">
                    <FontAwesomeIcon icon={faRobot} className="text-white text-base" />
                  </div>
                  <div className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-emerald-400 rounded-full border-2 border-white" />
                </div>
                <div>
                  <h3 className="font-bold text-white text-sm">{t('chatTitle')}</h3>
                  <div className="flex items-center gap-2 mt-0.5">
                    <div className="flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                      <span className="text-[9px] text-white/70">{t('info')}</span>
                    </div>
                  </div>
                </div>
              </div>
              <div className="flex gap-1.5">
                <button
                  onClick={clearChat}
                  className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors"
                  title={t('clear')}
                >
                  <FontAwesomeIcon icon={faRedo} className="text-xs" />
                </button>
                <button
                  onClick={onMinimize}
                  className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors"
                >
                  <FontAwesomeIcon icon={isMinimized ? faExpand : faMinus} className="text-xs" />
                </button>
                <button
                  onClick={onClose}
                  className="w-7 h-7 rounded-lg bg-white/10 hover:bg-red-500/40 flex items-center justify-center text-white transition-colors"
                >
                  <FontAwesomeIcon icon={faTimes} className="text-xs" />
                </button>
              </div>
            </div>

            {!isMinimized && (
              <>
                <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3 bg-gradient-to-b from-gray-50 to-white">
                  {messages.map((msg, idx) => (
                    <motion.div
                      key={msg.id || idx}
                      initial={{ opacity: 0, y: 15 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.25 }}
                      className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'} w-full`}
                    >
                      <div className={`flex gap-2.5 max-w-[85%] ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}>
                        {msg.role === 'assistant' && (
                          <div className="flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center bg-gradient-to-br from-purple-500 to-indigo-600">
                            <FontAwesomeIcon icon={faRobot} className="text-white text-xs" />
                          </div>
                        )}
                        
                        <div className="relative px-1 py-1 text-gray-800">
                          
                          {msg.attachments?.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 mb-2">
                              {msg.attachments.map((att, i) =>
                                att.preview ? (
                                  <img key={i} src={att.preview} alt={att.name}
                                    className="h-20 w-auto rounded-lg object-cover border border-white/30 shadow-sm" />
                                ) : (
                                  <div key={i} className="flex items-center gap-1.5 bg-white/20 rounded-lg px-2.5 py-1.5">
                                    <FontAwesomeIcon icon={faFilePdf} className="text-sm" />
                                    <span className="text-[10px] font-medium truncate max-w-[100px]">{att.name}</span>
                                  </div>
                                )
                              )}
                            </div>
                          )}
                          
                          {msg.content && (
                            editingMsgId === msg.id ? (
                              <div className="flex flex-col gap-1.5">
                                <textarea
                                  className="text-[13px] leading-relaxed w-full bg-gray-50 border border-gray-200 rounded-lg px-2 py-1.5 resize-none outline-none focus:border-cyan-400"
                                  rows={3}
                                  value={editText}
                                  onChange={e => setEditText(e.target.value)}
                                  onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); saveEdit(msg.id); } if (e.key === 'Escape') { setEditingMsgId(null); } }}
                                  autoFocus
                                />
                                <div className="flex gap-1.5 justify-end">
                                  <button onClick={() => setEditingMsgId(null)} className="text-[10px] px-2 py-0.5 rounded bg-gray-100 text-gray-500 hover:bg-gray-200">{t('cancel')}</button>
                                  <button onClick={() => saveEdit(msg.id)} className="text-[10px] px-2 py-0.5 rounded bg-cyan-500 text-white hover:bg-cyan-600">{t('save')}</button>
                                </div>
                              </div>
                            ) : (
                              <div className="text-[13px] leading-relaxed">
                                {msg.content.split('\n').map((line, li) => {
                                  if (line.startsWith('### ')) return <p key={li} className="font-bold text-cyan-700 mt-2 mb-0.5 text-[12px] uppercase tracking-wide">{line.slice(4)}</p>;
                                  if (line.startsWith('## '))  return <p key={li} className="font-bold text-gray-800 mt-2 mb-0.5">{line.slice(3)}</p>;
                                  if (line.startsWith('**') && line.endsWith('**')) return <p key={li} className="font-semibold text-gray-800">{line.slice(2,-2)}</p>;
                                  if (line.startsWith('- ') || line.startsWith('• ')) return <p key={li} className="flex gap-1.5 ml-1"><span className="text-cyan-500 mt-0.5">•</span><span>{line.slice(2)}</span></p>;
                                  if (line.trim() === '') return <div key={li} className="h-1.5" />;
                                  return <p key={li} className="whitespace-pre-wrap">{line}</p>;
                                })}
                              </div>
                            )
                          )}
                          
                          <div className={`flex items-center gap-1 mt-1.5 ${
                            msg.role === 'user' ? 'justify-end' : 'justify-start'
                          }`}>
                            <span className="text-[9px] text-gray-400">
                              {formatTime(msg.timestamp)}
                            </span>
                            {msg.role === 'user' && (
                              <FontAwesomeIcon icon={faCheck} className="text-[8px] text-gray-400" />
                            )}
                          </div>

                          {msg.role === 'assistant' && (
                            <div className="flex items-center gap-1.5 mt-2 pt-1.5">
                              <button
                                onClick={() => copyToClipboard(msg.content)}
                                title={t('copy')}
                                className="w-6 h-6 rounded-lg bg-gray-100 text-gray-400 hover:bg-cyan-50 hover:text-cyan-500 flex items-center justify-center transition-all duration-200"
                              >
                                <FontAwesomeIcon icon={faCopy} className="text-[9px]" />
                              </button>
                              <button
                                onClick={() => handleFeedback(msg.id, 'liked')}
                                title={t('helpful')}
                                className={`w-6 h-6 rounded-lg flex items-center justify-center transition-all duration-200 ${
                                  messageFeedback[msg.id] === 'liked'
                                    ? 'bg-emerald-100 text-emerald-600 scale-110'
                                    : 'bg-gray-100 text-gray-400 hover:bg-emerald-50 hover:text-emerald-500'
                                }`}
                              >
                                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-3 h-3">
                                  <path d="M1 8.25a1.25 1.25 0 1 1 2.5 0v7.5a1.25 1.25 0 0 1-2.5 0v-7.5ZM11 3V1.7c0-.268.14-.526.395-.607A2 2 0 0 1 14 3c0 .995-.182 1.948-.514 2.826-.204.54.166 1.174.744 1.174h2.52c1.243 0 2.261 1.01 2.146 2.247a23.864 23.864 0 0 1-1.341 5.974C17.153 16.323 16.072 17 14.9 17h-3.192a3 3 0 0 1-1.341-.317l-2.734-1.366A3 3 0 0 0 6.292 15H5V8h.963c.685 0 1.258-.483 1.612-1.068a4.011 4.011 0 0 1 2.166-1.73c.432-.143.853-.386 1.011-.814.16-.432.248-.9.248-1.388Z" />
                                </svg>
                              </button>
                              <button
                                onClick={() => handleFeedback(msg.id, 'disliked')}
                                title={t('notHelpful')}
                                className={`w-6 h-6 rounded-lg flex items-center justify-center transition-all duration-200 ${
                                  messageFeedback[msg.id] === 'disliked'
                                    ? 'bg-red-100 text-red-500 scale-110'
                                    : 'bg-gray-100 text-gray-400 hover:bg-red-50 hover:text-red-400'
                                }`}
                              >
                                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-3 h-3">
                                  <path d="M18.905 12.75a1.25 1.25 0 0 1-2.5 0v-7.5a1.25 1.25 0 0 1 2.5 0v7.5ZM8.905 17v1.3c0 .268-.14.526-.395.607A2 2 0 0 1 5.905 17c0-.995.182-1.948.514-2.826.204-.54-.166-1.174-.744-1.174h-2.52c-1.243 0-2.261-1.01-2.146-2.247a23.864 23.864 0 0 1 1.341-5.974C2.752 3.677 3.833 3 5.005 3h3.192a3 3 0 0 1 1.341.317l2.734 1.366A3 3 0 0 0 13.613 5h1.292v7h-.963c-.685 0-1.258.483-1.612 1.068a4.011 4.011 0 0 1-2.166 1.73c-.432.143-.853.386-1.011.814-.16.432-.248.9-.248 1.388Z" />
                                </svg>
                              </button>
                              <button
                                onClick={() => sendMessage(messages.filter(m => m.role === 'user').slice(-1)[0]?.content)}
                                title={t('regenerate')}
                                className="w-6 h-6 rounded-lg bg-gray-100 text-gray-400 hover:bg-cyan-50 hover:text-cyan-500 flex items-center justify-center transition-all duration-200"
                              >
                                <FontAwesomeIcon icon={faRedo} className="text-[9px]" />
                              </button>
                            </div>
                          )}
                          {msg.role === 'user' && (
                            <div className="flex items-center gap-1 mt-1.5 justify-end">
                              <button
                                onClick={() => copyToClipboard(msg.content)}
                                title={t('copy')}
                                className="w-5 h-5 rounded-md bg-gray-100 text-gray-400 hover:bg-gray-200 flex items-center justify-center transition-all duration-200"
                              >
                                <FontAwesomeIcon icon={faCopy} className="text-[8px]" />
                              </button>
                              <button
                                onClick={() => startEdit(msg)}
                                title={t('edit')}
                                className="w-5 h-5 rounded-md bg-gray-100 text-gray-400 hover:bg-gray-200 flex items-center justify-center transition-all duration-200"
                              >
                                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-2.5 h-2.5">
                                  <path d="M2.695 14.763l-1.262 3.154a.5.5 0 0 0 .65.65l3.155-1.262a4 4 0 0 0 1.343-.885L17.5 5.5a2.121 2.121 0 0 0-3-3L3.58 13.42a4 4 0 0 0-.885 1.343Z" />
                                </svg>
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </motion.div>
                  ))}
                  
                  {typing && (
                    <motion.div
                      initial={{ opacity: 0, y: 15 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="flex justify-start w-full"
                    >
                      <div className="flex gap-2.5 max-w-[85%]">
                        <div className="flex-shrink-0 w-8 h-8 rounded-full bg-gradient-to-br from-purple-500 to-indigo-600 flex items-center justify-center shadow-md">
                          <FontAwesomeIcon icon={faRobot} className="text-white text-xs" />
                        </div>
                        <div className="bg-white text-gray-500 px-4 py-2.5 rounded-2xl rounded-bl-md border border-gray-200 shadow-sm">
                          <div className="flex gap-1.5">
                            <div className="w-2 h-2 bg-cyan-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                            <div className="w-2 h-2 bg-cyan-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                            <div className="w-2 h-2 bg-cyan-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  )}
                  
                  {showSuggestions && messages.length <= 2 && (
                    <div className="mt-4">
                      <div className="flex items-center gap-2 mb-3">
                        <div className="w-8 h-0.5 bg-gradient-to-r from-cyan-400 to-blue-500 rounded-full" />
                        <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider">{t('suggestedQuestions')}</span>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        {suggestedQuestions.map((q, idx) => (
                          <motion.button
                            key={idx}
                            initial={{ opacity: 0, scale: 0.9 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={{ delay: idx * 0.05 }}
                            onClick={() => sendMessage(q.text)}
                            className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-gray-700 text-xs font-medium text-left hover:bg-gray-100 transition-all"
                          >
                            <FontAwesomeIcon icon={q.icon} className="text-sm opacity-80" />
                            <span className="flex-1">{q.text}</span>
                            <FontAwesomeIcon icon={faArrowRight} className="text-[9px] opacity-70" />
                          </motion.button>
                        ))}
                      </div>
                    </div>
                  )}
                  
                  <div ref={messagesEndRef} />
                </div>

                {attachments.length > 0 && (
                  <div className="flex gap-2 px-4 py-2.5 bg-gray-50 border-t border-gray-100 overflow-x-auto flex-shrink-0">
                    <div className="flex items-center gap-1.5 px-2 text-gray-400">
                      <FontAwesomeIcon icon={faPaperclip} className="text-[10px]" />
                      <span className="text-[9px] font-medium">{attachments.length} file(s)</span>
                    </div>
                    {attachments.map(att => (
                      <div key={att.id} className="relative flex-shrink-0 group">
                        {att.preview ? (
                          <div className="relative">
                            <img src={att.preview} alt={att.name}
                              className="h-14 w-14 object-cover rounded-lg border border-gray-200 shadow-sm" />
                            <span className="absolute bottom-0.5 left-0.5 bg-black/60 text-white text-[7px] px-1 rounded">IMG</span>
                          </div>
                        ) : (
                          <div className="h-14 w-14 rounded-lg border border-gray-200 bg-red-50 flex flex-col items-center justify-center gap-0.5 px-1">
                            <FontAwesomeIcon icon={faFilePdf} className="text-red-500 text-lg" />
                            <span className="text-[7px] text-gray-500 truncate w-12 text-center">{att.name}</span>
                            {att.sizeKB && <span className="text-[7px] text-gray-400">{att.sizeKB}KB</span>}
                          </div>
                        )}
                        <button
                          onClick={() => removeAttachment(att.id)}
                          className="absolute -top-2 -right-2 w-5 h-5 bg-red-500 hover:bg-red-600 rounded-full flex items-center justify-center text-white opacity-0 group-hover:opacity-100 transition-all shadow-md"
                          title="Remove attachment"
                        >
                          <FontAwesomeIcon icon={faTimes} className="text-[9px]" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="px-4 py-3 border-t border-gray-100 bg-white flex-shrink-0">
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    accept="image/jpeg,image/png,image/gif,image/webp,application/pdf"
                    onChange={handleFileSelect}
                    className="hidden"
                  />

                  <div className="flex items-center gap-2 px-3 py-2 bg-gray-50 border border-gray-200 rounded-2xl focus-within:border-cyan-400 focus-within:ring-2 focus-within:ring-cyan-100 transition-all">
                    <textarea
                      ref={inputRef}
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      onKeyDown={handleKeyPress}
                      placeholder={t('chatPlaceholder')}
                      rows="1"
                      className="flex-1 bg-transparent text-sm text-gray-700 placeholder:text-gray-400 resize-none focus:outline-none"
                      style={{ height: '24px', minHeight: '24px', maxHeight: '24px', lineHeight: '24px' }}
                      disabled={loading}
                    />

                    {input && (
                      <button
                        onClick={() => setInput('')}
                        className="flex-shrink-0 w-5 h-5 text-gray-300 hover:text-gray-500 flex items-center justify-center transition-colors"
                      >
                        <FontAwesomeIcon icon={faTimes} className="text-[10px]" />
                      </button>
                    )}

                    <div className="w-px h-5 bg-gray-200 flex-shrink-0" />

                    <button
                      onClick={() => fileInputRef.current?.click()}
                      disabled={loading}
                      className="flex-shrink-0 w-7 h-7 rounded-xl hover:bg-cyan-50 text-gray-400 hover:text-cyan-500 flex items-center justify-center transition-all disabled:opacity-40"
                      title={t('attachFile')}
                    >
                      <FontAwesomeIcon icon={faPaperclip} className="text-sm" />
                    </button>

                    <button
                      onClick={() => sendMessage()}
                      disabled={(!input.trim() && attachments.length === 0) || loading}
                      className={`flex-shrink-0 w-8 h-8 rounded-xl flex items-center justify-center transition-all ${
                        (input.trim() || attachments.length > 0) && !loading
                          ? 'bg-gradient-to-br from-cyan-500 to-blue-600 text-white shadow-md hover:shadow-cyan-200 hover:scale-105 active:scale-95'
                          : 'bg-gray-200 text-gray-400 cursor-not-allowed'
                      }`}
                    >
                      {loading
                        ? <FontAwesomeIcon icon={faSpinner} className="animate-spin text-xs" />
                        : <FontAwesomeIcon icon={faPaperPlane} className="text-xs" />
                      }
                    </button>
                  </div>

                  <div className="flex items-center justify-between mt-2">
                    <div className="flex items-center gap-1">
                      <div className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                      <span className="text-[9px] text-gray-400">{t('disclaimer')}</span>
                    </div>
                  </div>
                </div>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};

// ============================================
// SIDEBAR MENU ITEM
// ============================================
const MenuItem = ({ icon, label, active, onClick, collapsed, t }) => (
  <button
    onClick={onClick}
    title={collapsed ? label : undefined}
    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-200 group ${
      active
        ? 'bg-[#2d5f9e] text-white shadow-glow'
        : 'text-primary-200 hover:bg-[#115e59]/60 hover:text-white'
    } ${collapsed ? 'justify-center' : ''}`}
  >
    <FontAwesomeIcon icon={icon} className={`flex-shrink-0 ${active ? 'text-white' : 'text-primary-300 group-hover:text-white'}`} style={{ width: 15, height: 15 }} />
    {!collapsed && <span className="text-sm font-medium tracking-tight flex-1 text-left font-['Times_New_Roman',Times,serif]">{label}</span>}
  </button>
);

// ============================================
// STAT CARD COMPONENT
// ============================================
const StatCard = ({ title, value, icon, gradient, change, changePositive, t }) => (
  <div className="bg-white rounded-2xl p-5 shadow-soft border border-primary-100 hover:shadow-md transition-all duration-300 hover:-translate-y-0.5 animate-fade-in">
    <div className="flex items-start justify-between">
      <div>
        <p className="text-xs font-semibold text-primary-400 uppercase tracking-widest mb-2 font-['Times_New_Roman',Times,serif]">{title}</p>
        <p className="text-3xl font-bold text-primary-900 tracking-tight font-['Times_New_Roman',Times,serif]">{value}</p>
        {change && (
          <p className={`text-xs mt-1.5 font-medium ${changePositive ? 'text-status-active' : 'text-medical-critical'} font-['Times_New_Roman',Times,serif]`}>
            {change}
          </p>
        )}
      </div>
      <div className={`w-12 h-12 rounded-2xl ${gradient} flex items-center justify-center shadow-soft flex-shrink-0`}>
        <FontAwesomeIcon icon={icon} className="text-white" style={{ width: 18, height: 18 }} />
      </div>
    </div>
  </div>
);

// ============================================
// ANALYSIS RESULT CARD - FIXED VERSION
// Confidence: 2 decimal places
// Risk: 2 decimal places (100% - Confidence for Normal, Confidence for TB Positive)
// ============================================
const AnalysisResultCard = ({ analysisResult, patientInfo, onViewReport, t, aiRecommendation, loadingAiRec }) => {
  const isTB = analysisResult?.condition === 'TB Positive';
  
  // Confidence with 2 decimal places
  const confidencePercent = analysisResult?.confidence
    ? parseFloat(analysisResult.confidence).toFixed(2)
    : 'N/A';
  
  const confidenceNum = parseFloat(confidencePercent) || 0;

  // Risk percentage logic with 2 decimal places
  const getRiskPercentage = () => {
    if (isTB) {
      // TB Positive: Risk = Confidence (up to 100%)
      return Math.min(100, confidenceNum);
    } else {
      // Normal: Risk = 100% - Confidence
      return Math.max(0, 100 - confidenceNum);
    }
  };

  const riskPercent = getRiskPercentage();
  // Risk with 2 decimal places for display
  const riskPercentFormatted = riskPercent.toFixed(2);
  
  // Get triage level based on risk percentage
  const getTriageLevel = () => {
    if (isTB) return 'Critical';
    if (riskPercent > 70) return 'Urgent';
    if (riskPercent > 30) return 'Moderate';
    return 'Normal';
  };
  
  // Get risk label text
  const getRiskLabel = () => {
    if (isTB) return 'High Suspicion';
    if (riskPercent > 70) return 'High Suspicion';
    if (riskPercent > 30) return 'Moderate Risk';
    return 'Low Risk';
  };
  
  // Color based on risk level
  const getRiskColor = () => {
    if (isTB || riskPercent > 70) return { text: 'text-medical-critical', bg: 'bg-red-50', dot: 'bg-medical-critical', bar: 'bg-medical-critical' };
    if (riskPercent > 30) return { text: 'text-medical-urgent', bg: 'bg-amber-50', dot: 'bg-medical-urgent', bar: 'bg-medical-urgent' };
    return { text: 'text-medical-low', bg: 'bg-emerald-50', dot: 'bg-medical-low', bar: 'bg-medical-low' };
  };
  
  const riskColor = getRiskColor();
  const triageLevel = getTriageLevel();
  const riskLabel = getRiskLabel();

  return (
    <div className="rounded-2xl overflow-hidden shadow-soft border border-primary-100 animate-slide-up">
      {/* Header */}
      <div className={`px-6 py-5 ${isTB ? 'bg-gradient-to-r from-red-700 to-medical-critical' : 'bg-gradient-to-r from-emerald-700 to-teal-600'}`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-white/15 backdrop-blur flex items-center justify-center border border-white/25">
              <FontAwesomeIcon icon={faMicroscope} className="text-white text-xl" />
            </div>
            <div>
              <p className="text-white/65 text-[10px] font-bold uppercase tracking-widest mb-0.5">
                {t('aiDiagnosticReport')}
              </p>
              <h2 className="text-white text-xl font-bold tracking-tight">
                {t('analysisComplete')}
              </h2>
            </div>
          </div>
          <div className="text-right">
            <div className={`inline-flex items-center gap-2 bg-white/15 border border-white/25 rounded-xl px-4 py-2`}>
              <span className={`w-2 h-2 rounded-full ${isTB ? 'bg-red-300 animate-pulse' : 'bg-emerald-300 animate-pulse'}`} />
              <span className="text-white font-bold text-base">
                {analysisResult?.condition || t('processing')}
              </span>
            </div>
            <p className="text-white/55 text-[10px] mt-1.5">
              {new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
            </p>
          </div>
        </div>
      </div>

      {/* Stats Row - 4 columns: Confidence | Triage | Risk % | Normal Assessment */}
      <div className="grid grid-cols-4 divide-x divide-primary-100 bg-white border-b border-primary-100">
        
        {/* COLUMN 1: Confidence Score - 2 decimals */}
        <div className="p-5">
          <p className="text-[10px] font-bold text-primary-400 uppercase tracking-widest mb-2">
            {t('confidenceScore')}
          </p>
          <div className="flex items-end gap-1 mb-2">
            <span className={`text-3xl font-bold tracking-tight ${isTB ? 'text-medical-critical' : 'text-medical-low'}`}>
              {confidencePercent}
            </span>
            <span className="text-base font-semibold text-primary-300 mb-0.5">%</span>
          </div>
          <div className="w-full bg-primary-100 rounded-full h-1.5">
            <div
              className={`h-1.5 rounded-full transition-all duration-700 ${isTB ? 'bg-medical-critical' : 'bg-medical-low'}`}
              style={{ width: `${confidencePercent}%` }}
            />
          </div>
          <p className="text-[12px] text-primary-400 mt-2 text-center">
            {isTB ? 'AI Confidence: TB Detected' : 'AI Confidence: Normal'}
          </p>
        </div>

        {/* COLUMN 2: Triage Level */}
        <div className="p-5">
          <p className="text-[12px] font-bold text-primary-400 uppercase tracking-widest mb-2">
            {t('triageLevel')}
          </p>
          <div className="flex items-center gap-2 mt-1">
            <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${riskColor.bg}`}>
              <FontAwesomeIcon 
                icon={isTB || riskPercent > 70 ? faExclamationTriangle : faCheckCircle} 
                className={riskColor.text} 
              />
            </div>
            <span className={`text-lg font-bold ${riskColor.text}`}>
              {triageLevel}
            </span>
          </div>
          <p className="text-[12px] text-primary-400 mt-2 text-center">
            Clinical Priority
          </p>
        </div>

        {/* COLUMN 3: Risk Assessment - 2 decimals */}
        <div className="p-5">
          <p className="text-[12px] font-bold text-primary-400 uppercase tracking-widest mb-2">
            {t('riskAssessment')}
          </p>
          <div className="flex flex-col gap-1">
            <div className="flex items-baseline gap-1">
              <span className={`text-3xl font-bold ${riskColor.text}`}>
                {riskPercentFormatted}
              </span>
              <span className="text-base font-semibold text-primary-300">%</span>
            </div>
            <span className={`text-[12px] font-semibold ${riskColor.text}`}>
              {riskLabel}
            </span>
          </div>
          {/* Risk progress bar */}
          <div className="w-full bg-primary-100 rounded-full h-1.5 mt-2">
            <div
              className={`h-1.5 rounded-full transition-all duration-700 ${riskColor.bar}`}
              style={{ width: `${riskPercent}%` }}
            />
          </div>
          <p className="text-[12px] text-primary-400 mt-2 text-center">
            Probability of Active TB
          </p>
        </div>

        {/* COLUMN 4: Normal Assessment */}
        <div className="p-5">
          <p className="text-[12px] font-bold text-primary-400 uppercase tracking-widest mb-2">
            Normal Assessment
          </p>
          <div className="flex flex-col gap-1">
            <div className="flex items-baseline gap-1">
              <span className={`text-3xl font-bold ${!isTB && riskPercent <= 30 ? 'text-medical-low' : 'text-primary-400'}`}>
                {(100 - riskPercent).toFixed(2)}
              </span>
              <span className="text-base font-semibold text-primary-300">%</span>
            </div>
            <span className={`text-[12px] font-semibold ${!isTB && riskPercent <= 30 ? 'text-medical-low' : 'text-primary-400'}`}>
              {!isTB && riskPercent <= 30 ? 'Normal' : riskPercent <= 70 ? 'Borderline' : 'Unlikely Normal'}
            </span>
          </div>
          {/* Normal progress bar */}
          <div className="w-full bg-primary-100 rounded-full h-1.5 mt-2">
            <div
              className={`h-1.5 rounded-full transition-all duration-700 ${!isTB && riskPercent <= 30 ? 'bg-medical-low' : 'bg-primary-300'}`}
              style={{ width: `${(100 - riskPercent)}%` }}
            />
          </div>
          <p className="text-[12px] text-primary-400 mt-2 text-center">
            Probability of Normal
          </p>
        </div>
      </div>

      {/* ── AI Clinical Recommendation Section ── */}
      <div className="bg-white px-6 py-4 border-b border-primary-100">

        {/* Section header */}
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${isTB ? 'bg-red-100' : 'bg-emerald-100'}`}>
              <FontAwesomeIcon icon={faClipboardCheck} className={isTB ? 'text-medical-critical' : 'text-medical-low'} />
            </div>
            <div>
              <p className={`text-[11px] font-bold uppercase tracking-widest ${isTB ? 'text-medical-critical' : 'text-medical-low'}`}>
                {t('clinicalRecommendation')}
              </p>
              {aiRecommendation?.source === 'ai' && (
                <span className="text-[9px] text-purple-500 font-semibold flex items-center gap-1">
                  <FontAwesomeIcon icon={faRobot} className="text-[8px]" />
                  AI-Generated Clinical Guidance
                </span>
              )}
            </div>
          </div>
          {loadingAiRec && (
            <div className="flex items-center gap-1.5 text-purple-500">
              <FontAwesomeIcon icon={faSpinner} className="animate-spin text-xs" />
              <span className="text-[10px] font-medium">Generating AI recommendation…</span>
            </div>
          )}
        </div>

        {/* Static fallback — always shown immediately */}
        {analysisResult?.recommendation && !aiRecommendation && !loadingAiRec && (
          <div className={`p-3.5 rounded-xl ${isTB ? 'bg-red-50 border border-red-100' : 'bg-emerald-50 border border-emerald-100'}`}>
            <p className="text-sm text-primary-700 leading-relaxed">{analysisResult.recommendation}</p>
          </div>
        )}

        {/* Loading skeleton */}
        {loadingAiRec && (
          <div className="space-y-2 animate-pulse">
            <div className="h-3 bg-purple-100 rounded-full w-full" />
            <div className="h-3 bg-purple-100 rounded-full w-5/6" />
            <div className="h-3 bg-purple-100 rounded-full w-4/6" />
            <div className="h-3 bg-purple-100 rounded-full w-full mt-3" />
            <div className="h-3 bg-purple-100 rounded-full w-3/4" />
          </div>
        )}

        {/* AI recommendation — replaces static once loaded */}
        {aiRecommendation && (
          <div className={`rounded-xl border overflow-hidden ${isTB ? 'border-red-200' : 'border-emerald-200'}`}>
            {/* AI badge header */}
            <div className={`px-4 py-2 flex items-center gap-2 ${isTB ? 'bg-red-600' : 'bg-emerald-600'}`}>
              <FontAwesomeIcon icon={faRobot} className="text-white text-xs" />
              <span className="text-white text-[11px] font-bold uppercase tracking-wider">
                AI Clinical Recommendation — {analysisResult?.triage_level || 'Assessment'} Priority
              </span>
            </div>

            {/* Recommendation body — render markdown-like sections */}
            <div className={`p-4 ${isTB ? 'bg-red-50' : 'bg-emerald-50'}`}>
              {aiRecommendation.text.split('\n').map((line, li) => {
                const trimmed = line.trim();
                if (!trimmed) return <div key={li} className="h-2" />;

                // Section headers: **1. IMMEDIATE ACTIONS**
                if (/^\*\*\d+\.\s+[A-Z]/.test(trimmed)) {
                  const label = trimmed.replace(/\*\*/g, '');
                  const isUrgent = label.includes('IMMEDIATE') || label.includes('ACTION');
                  return (
                    <div key={li} className={`flex items-center gap-2 mt-3 mb-1.5 pb-1 border-b ${isTB ? 'border-red-200' : 'border-emerald-200'}`}>
                      <span className={`w-5 h-5 rounded-full flex items-center justify-center text-white text-[9px] font-bold flex-shrink-0 ${isUrgent && isTB ? 'bg-medical-critical' : isTB ? 'bg-red-400' : 'bg-emerald-500'}`}>
                        {label.match(/\d+/)?.[0] || '•'}
                      </span>
                      <p className={`text-[11px] font-bold uppercase tracking-wide ${isTB ? 'text-red-700' : 'text-emerald-700'}`}>
                        {label.replace(/^\d+\.\s+/, '')}
                      </p>
                    </div>
                  );
                }

                // Bullet points
                if (trimmed.startsWith('- ') || trimmed.startsWith('• ') || trimmed.startsWith('* ')) {
                  return (
                    <div key={li} className="flex gap-2 ml-2 mb-1">
                      <span className={`mt-1.5 w-1.5 h-1.5 rounded-full flex-shrink-0 ${isTB ? 'bg-red-400' : 'bg-emerald-400'}`} />
                      <p className="text-[12px] text-primary-700 leading-relaxed">{trimmed.slice(2)}</p>
                    </div>
                  );
                }

                // Bold inline text
                if (trimmed.startsWith('**') && trimmed.endsWith('**')) {
                  return <p key={li} className="text-[12px] font-semibold text-primary-800 mb-1">{trimmed.slice(2, -2)}</p>;
                }

                // Regular paragraph
                return <p key={li} className="text-[12px] text-primary-700 leading-relaxed mb-1">{trimmed}</p>;
              })}
            </div>

            {/* Disclaimer */}
            <div className={`px-4 py-2 flex items-start gap-2 ${isTB ? 'bg-red-100' : 'bg-emerald-100'}`}>
              <FontAwesomeIcon icon={faExclamationTriangle} className={`text-[10px] mt-0.5 flex-shrink-0 ${isTB ? 'text-red-500' : 'text-emerald-600'}`} />
              <p className="text-[10px] text-primary-500 leading-relaxed">
                AI-assisted recommendation. Final clinical decision must be made by a qualified clinician.
                Verify with Rwanda MOH/RBC TB protocols before initiating treatment.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Processing time */}
      {analysisResult?.processing_time && (
        <div className="bg-white px-6 py-2">
          <span className="inline-flex items-center gap-1.5 text-xs text-primary-400">
            <FontAwesomeIcon icon={faClock} className="text-xs" />
            {t('processedIn')} {analysisResult.processing_time}
          </span>
        </div>
      )}

      {/* Action Button */}
      <div className="bg-white px-6 pb-6 pt-3">
        <button
          onClick={onViewReport}
          className="w-full py-3.5 rounded-xl font-bold text-white flex items-center justify-center gap-2.5 text-sm transition-all hover:shadow-glow hover:-translate-y-0.5 active:translate-y-0 bg-gradient-to-r from-blue-600 to-blue-500"
        >
          <FontAwesomeIcon icon={faFilePdf} />
          {t('viewCompleteMedicalReport')}
          <FontAwesomeIcon icon={faArrowRight} className="text-xs" />
        </button>
      </div>
    </div>
  );
};

// ============================================
// REPORT MODAL
// ============================================
const ReportModal = ({ analysisResult, patientInfo, imagePreview, lang, onClose }) => {
  const { user, token } = useAuth();
  const { t } = useLanguage();
  const toast = useToast();
  const [emailAddr, setEmailAddr] = useState(patientInfo?.email || '');
  const [sending, setSending] = useState(false);
  const [emailSent, setEmailSent] = useState(false);
  const [generatingPdf, setGeneratingPdf] = useState(false);
  const [pdfStep, setPdfStep] = useState('');
  const [activeTab, setActiveTab] = useState('report');

  const isTB = analysisResult?.condition === 'TB Positive';
  // Confidence with 2 decimal places
  const confidencePercent = analysisResult?.confidence ? parseFloat(analysisResult.confidence).toFixed(2) : 'N/A';
  const confidenceNum = parseFloat(confidencePercent) || 0;
  
  // Calculate risk percentage with 2 decimal places (same logic as AnalysisResultCard)
  const riskPercent = isTB ? Math.min(100, confidenceNum) : Math.max(0, 100 - confidenceNum);
  const riskPercentFormatted = riskPercent.toFixed(2);
  
  const analysisDate = new Date().toLocaleString('en-GB', { day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false });
  const patientAge = patientInfo?.age ? `${patientInfo.age} years` : t('notSpecified');
  // Build a permanent Report ID from the DB analysis_id so it never changes.
  // Falls back to a date+hash derived from patientInfo+condition if analysis_id is absent.
  const reportId = useMemo(() => {
    if (analysisResult?.analysis_id) {
      // Use the real DB ID: TB-YYYYMMDD-<id>
      const d = new Date();
      const stamp = `${d.getFullYear()}${String(d.getMonth()+1).padStart(2,'0')}${String(d.getDate()).padStart(2,'0')}`;
      const suffix = String(analysisResult.analysis_id).replace(/[^a-zA-Z0-9]/g, '').slice(-6).toUpperCase();
      return `TB-${stamp}-${suffix}`;
    }
    // Fallback: deterministic hash from patient+condition so same report always = same ID
    const seed = `${patientInfo?.id || ''}${patientInfo?.name || ''}${analysisResult?.condition || ''}`;
    let hash = 0;
    for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
    const d = new Date();
    const stamp = `${d.getFullYear()}${String(d.getMonth()+1).padStart(2,'0')}${String(d.getDate()).padStart(2,'0')}`;
    return `TB-${stamp}-${String(hash % 10000).padStart(4,'0')}`;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // computed once on modal open — never changes

  const handlePrint = () => {
    const printWindow = window.open('', '_blank', 'width=850,height=1000');
    const accentBg  = isTB ? '#fef2f2' : '#f0fdf4';
    const accentClr = isTB ? '#dc2626' : '#10b981';
    const html = buildReportHtml({ accentBg, accentClr });
    printWindow.document.write(html);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => { printWindow.print(); }, 600);
  };

  const buildReportHtml = ({ accentBg, accentClr }) => {
    // Parse clinical notes if JSON
    let parsedNotes = null;
    try { parsedNotes = patientInfo?.clinicalNotes ? JSON.parse(patientInfo.clinicalNotes) : null; } catch { parsedNotes = null; }
    const symptoms = parsedNotes && Array.isArray(parsedNotes.tb_symptoms)
      ? parsedNotes.tb_symptoms.map(s => s.replace(/_/g, ' ')).join(', ') : null;
    const vitals = parsedNotes?.vitals || {};
    const vitalStr = [
      vitals.temp   && `Temp: ${vitals.temp}°C`,
      vitals.bp     && `BP: ${vitals.bp} mmHg`,
      vitals.spo2   && `SpO₂: ${vitals.spo2}%`,
      vitals.rr     && `RR: ${vitals.rr} breaths/min`,
      vitals.weight && `Weight: ${vitals.weight} kg`,
    ].filter(Boolean).join('   ·   ');
    const insuranceLabel = patientInfo?.insurance_type && patientInfo.insurance_type !== 'none'
      ? `${{ rama: 'RAMA', mmi: 'MMI', rssb: 'RSSB', mutuelle: 'Mutuelle de Santé', private: 'Private Insurance' }[patientInfo.insurance_type] || patientInfo.insurance_type}${patientInfo?.insurance_number ? ' — ' + patientInfo.insurance_number : ''}`
      : patientInfo?.insurance_type === 'none' ? 'No Insurance (Out of Pocket)' : 'N/A';
    const riskLabel = isTB ? 'High Suspicion' : riskPercent > 70 ? 'High Suspicion' : riskPercent > 30 ? 'Moderate Risk' : 'Low Risk';
    const triageLabel = analysisResult?.triage_level || (isTB ? 'Critical' : riskPercent > 70 ? 'Urgent' : riskPercent > 30 ? 'Moderate' : 'Normal');

    return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8"/>
  <title>Medical Report — ${reportId}</title>
  <style>
    *{margin:0;padding:0;box-sizing:border-box}
    body{font-family:'Times New Roman',Times,serif;color:#1e293b;background:#fff;padding:28px 32px;font-size:13px}

    /* ── Letterhead ── */
    .letterhead{display:flex;align-items:stretch;justify-content:space-between;padding:14px 0 14px;border-bottom:2.5px solid #0d9488;margin-bottom:12px}
    .lh-left{display:flex;align-items:center;gap:14px}
    .lh-logo{width:48px;height:48px;border-radius:10px;background:linear-gradient(135deg,#0d9488,#2563eb);display:flex;align-items:center;justify-content:center;flex-shrink:0}
    .lh-logo svg{width:26px;height:26px;fill:#fff}
    .lh-name{font-size:19px;font-weight:900;letter-spacing:-0.3px;color:#1e293b;line-height:1.15}
    .lh-sub{font-size:10.5px;color:#64748b;margin-top:3px;letter-spacing:.02em;line-height:1.5}
    .lh-divider{width:1px;background:#e2e8f0;margin:0 20px;flex-shrink:0}
    .lh-right{display:flex;flex-direction:column;align-items:flex-end;justify-content:space-between;gap:6px}
    .lh-badge{display:inline-block;padding:5px 18px;border-radius:20px;font-size:12px;font-weight:800;background:${accentBg};color:${accentClr};border:2px solid ${accentClr};letter-spacing:.02em}
    .lh-meta{display:flex;flex-direction:column;align-items:flex-end;gap:2px}
    .lh-date{font-size:10.5px;color:#64748b;font-family:monospace;letter-spacing:.02em}
    .report-title{font-size:11px;color:#94a3b8;text-align:center;letter-spacing:.1em;text-transform:uppercase;margin:6px 0 12px;font-family:monospace}

    /* ── Sections ── */
    .section{border:1.5px solid #e2e8f0;border-radius:10px;overflow:hidden;margin-bottom:10px;page-break-inside:avoid}
    .sec-hdr{background:linear-gradient(90deg,#f1f5f9,#f8fafc);padding:7px 16px;font-size:11px;font-weight:800;color:#334155;text-transform:uppercase;letter-spacing:.09em;border-bottom:1.5px solid #e2e8f0;display:flex;align-items:center;gap:6px}
    .sec-hdr .dot{width:7px;height:7px;border-radius:50%;background:${accentClr};flex-shrink:0}

    /* ── Grid cells ── */
    .g2{display:grid;grid-template-columns:1fr 1fr}
    .g3{display:grid;grid-template-columns:1fr 1fr 1fr}
    .g4{display:grid;grid-template-columns:1fr 1fr 1fr 1fr}
    .cell{padding:8px 16px;border-right:1.5px solid #e2e8f0;border-bottom:1.5px solid #e2e8f0}
    .cell:last-child{border-right:none}
    .lbl{font-size:10px;color:#94a3b8;text-transform:uppercase;letter-spacing:.07em;margin-bottom:2px;font-weight:700}
    .val{font-size:14px;font-weight:700;color:#1e293b;line-height:1.3}
    .val.mono{font-family:monospace;font-size:13px}
    .val.accent{color:${accentClr};font-size:26px;font-weight:900;letter-spacing:-0.5px}
    .val.sm{font-size:12px}
    .span2{grid-column:span 2}
    .span3{grid-column:span 3}
    .span4{grid-column:span 4}

    /* ── AI Results highlight ── */
    .ai-banner{background:${accentBg};border-top:1.5px solid ${accentClr}20;padding:10px 16px;display:flex;align-items:center;gap:14px}
    .ai-score-box{text-align:center;background:#fff;border:2px solid ${accentClr}40;border-radius:10px;padding:10px 16px;min-width:110px}
    .ai-score-box .big{font-size:30px;font-weight:900;color:${accentClr};line-height:1}
    .ai-score-box .tiny{font-size:10px;color:#64748b;text-transform:uppercase;letter-spacing:.07em;margin-top:3px}
    .ai-details{flex:1}
    .ai-row{display:flex;justify-content:space-between;align-items:center;padding:4px 0;border-bottom:1px solid ${accentClr}15}
    .ai-row:last-child{border-bottom:none}
    .ai-row .ai-key{font-size:11px;color:#64748b;font-weight:600;text-transform:uppercase;letter-spacing:.06em}
    .ai-row .ai-val{font-size:12px;font-weight:800;color:#1e293b}
    .ai-row .ai-val.accent{color:${accentClr}}

    /* ── Recommendation ── */
    .rec{padding:10px 16px;background:${accentBg};border-top:1.5px solid ${accentClr}30}
    .rec-lbl{font-size:10px;font-weight:800;color:${accentClr};text-transform:uppercase;letter-spacing:.09em;margin-bottom:5px}
    .rec p{font-size:13px;color:#1e293b;line-height:1.7;font-weight:500}

    /* ── Clinical Notes ── */
    .notes-grid{padding:10px 16px;display:grid;grid-template-columns:120px 1fr;row-gap:6px;column-gap:10px}
    .notes-key{font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:.05em;padding-top:1px}
    .notes-val{font-size:12.5px;color:#1e293b;line-height:1.6;font-weight:500}

    /* ── X-Ray ── */
    .xray{background:#0d9488;padding:8px;text-align:center}
    .xray img{max-height:160px;max-width:60%;object-fit:contain;border-radius:6px;box-shadow:0 2px 12px rgba(0,0,0,.5)}

    /* ── Divider ── */
    .divider{height:1px;background:#e2e8f0;margin:4px 0}

    /* ── Risk indicator bar ── */
    .risk-bar-wrap{margin-top:8px;padding:0 16px 10px}
    .risk-bar-track{height:8px;background:#e2e8f0;border-radius:99px;overflow:hidden}
    .risk-bar-fill{height:8px;border-radius:99px;background:${accentClr};width:${riskPercentFormatted}%}
    .risk-bar-labels{display:flex;justify-content:space-between;font-size:10px;color:#94a3b8;margin-top:3px}

    /* ── Signature ── */
    .sig-inner{display:flex;align-items:flex-end;gap:48px;padding:14px 24px 18px}
    .sig-block{display:flex;flex-direction:column;align-items:flex-start}
    .sig-line{width:220px;border:none;border-bottom:1.5px solid #0d9488;margin-bottom:6px;padding-top:52px}
    .sig-name{font-size:14px;font-weight:800;color:#1e293b}
    .sig-role{font-size:11px;color:#64748b}
    .sig-date{font-size:11px;color:#94a3b8;margin-top:2px;font-family:monospace}
    .stamp-placeholder{width:90px;height:90px;border:1.5px dashed #cbd5e1;border-radius:50%;display:flex;align-items:center;justify-content:center;margin-left:auto}
    .stamp-txt{font-size:9px;color:#cbd5e1;text-align:center;line-height:1.4;text-transform:uppercase;letter-spacing:.05em}

    /* ── Footer ── */
    .footer{margin-top:12px;padding-top:10px;border-top:1.5px solid #e2e8f0;display:flex;justify-content:space-between;align-items:center}
    .footer-left{font-size:11px;color:#94a3b8}
    .footer-right{font-size:11px;font-family:monospace;color:#94a3b8}
    .footer-badge{display:inline-block;margin-top:4px;font-size:9px;font-weight:700;text-transform:uppercase;letter-spacing:.08em;background:#f0fdf4;color:#16a34a;border:1px solid #bbf7d0;border-radius:4px;padding:2px 7px}

    /* ── Confidential watermark ── */
    .watermark{position:fixed;top:50%;left:50%;transform:translate(-50%,-50%) rotate(-30deg);font-size:90px;font-weight:900;color:rgba(203,213,225,.18);letter-spacing:6px;pointer-events:none;z-index:0;text-transform:uppercase;font-family:'Times New Roman',Times,serif}

    @media print{body{padding:16px 20px}.watermark{position:fixed}}
  </style>
</head>
<body>
  <div class="watermark"></div>

  <!-- Letterhead -->
  <div class="letterhead">
    <div class="lh-left">
      <div class="lh-logo">
        <svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path d="M19 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2zm-7 3a1 1 0 0 1 1 1v2h2a1 1 0 0 1 0 2h-2v2a1 1 0 0 1-2 0v-2H9a1 1 0 0 1 0-2h2V7a1 1 0 0 1 1-1z"/></svg>
      </div>
      <div>
        <div class="lh-name">${t('appName')}</div>
        <div class="lh-sub">AI-Assisted Tuberculosis Diagnostic System · Southern Province, Rwanda</div>
        <div class="lh-sub">Ministry of Health Accredited · ISO 13485 Certified</div>
      </div>
    </div>
    <div class="lh-divider"></div>
    <div class="lh-right">
      <div class="lh-badge">${analysisResult?.condition || 'N/A'}</div>
      <div class="lh-meta">
        <div class="lh-date">Report ID: ${reportId}</div>
        <div class="lh-date">Date: ${analysisDate}</div>
      </div>
    </div>
  </div>
  <div class="report-title">Official Medical Analysis Report</div>

  <!-- Patient Information -->
  <div class="section">
    <div class="sec-hdr"><span class="dot"></span>${t('patientInfo')}</div>
    <div class="g4">
      <div class="cell"><div class="lbl">${t('fullName')}</div><div class="val">${patientInfo?.name || 'N/A'}</div></div>
      <div class="cell"><div class="lbl">${t('patientId')}</div><div class="val mono">${patientInfo?.id || 'N/A'}</div></div>
      <div class="cell"><div class="lbl">${t('age')}</div><div class="val">${patientAge}</div></div>
      <div class="cell"><div class="lbl">${t('gender')}</div><div class="val">${patientInfo?.gender || t('notSpecified')}</div></div>
      <div class="cell span2"><div class="lbl">Medical Insurance</div><div class="val sm">${insuranceLabel}</div></div>
      <div class="cell span2"><div class="lbl">Referring Physician</div><div class="val sm">${user?.name || 'N/A'} — ${user?.role ? user.role.charAt(0).toUpperCase() + user.role.slice(1) : 'N/A'}</div></div>
    </div>
    ${(symptoms || vitalStr || parsedNotes?.symptom_duration || parsedNotes?.tb_risk_level || parsedNotes?.symptom_notes || parsedNotes?.free_text_history || (patientInfo?.clinicalNotes && !parsedNotes)) ? `
    <div class="notes-grid">
      ${symptoms ? `<span class="notes-key">Symptoms</span><span class="notes-val" style="text-transform:capitalize">${symptoms}</span>` : ''}
      ${parsedNotes?.symptom_duration ? `<span class="notes-key">Duration</span><span class="notes-val">${parsedNotes.symptom_duration}</span>` : ''}
      ${parsedNotes?.tb_risk_level ? `<span class="notes-key">TB Risk Level</span><span class="notes-val">${parsedNotes.tb_risk_level}</span>` : ''}
      ${vitalStr ? `<span class="notes-key">Vitals</span><span class="notes-val">${vitalStr}</span>` : ''}
      ${parsedNotes?.symptom_notes ? `<span class="notes-key">Clinical Notes</span><span class="notes-val">${parsedNotes.symptom_notes}</span>` : ''}
      ${parsedNotes?.free_text_history ? `<span class="notes-key">Medical History</span><span class="notes-val">${parsedNotes.free_text_history}</span>` : ''}
      ${(!parsedNotes && patientInfo?.clinicalNotes) ? `<span class="notes-key">${t('clinicalNotes')}</span><span class="notes-val">${patientInfo.clinicalNotes}</span>` : ''}
    </div>` : ''}
  </div>

  <!-- AI Analysis Results -->
  <div class="section">
    <div class="sec-hdr"><span class="dot"></span>${t('aiAnalysisResults')}</div>
    <div class="ai-banner">
      <div class="ai-score-box">
        <div class="big">${confidencePercent}%</div>
        <div class="tiny">${t('confidenceScore')}</div>
      </div>
      <div class="ai-details">
        <div class="ai-row">
          <span class="ai-key">Diagnostic Finding</span>
          <span class="ai-val accent">${analysisResult?.condition || 'N/A'}</span>
        </div>
        <div class="ai-row">
          <span class="ai-key">Triage Level</span>
          <span class="ai-val">${triageLabel}</span>
        </div>
        <div class="ai-row">
          <span class="ai-key">Risk Assessment</span>
          <span class="ai-val accent">${riskPercentFormatted}%</span>
        </div>
        <div class="ai-row">
          <span class="ai-key">Risk Classification</span>
          <span class="ai-val">${riskLabel}</span>
        </div>
        <div class="ai-row">
          <span class="ai-key">Analysis Engine</span>
          <span class="ai-val">AI Radiological Model v2.0</span>
        </div>
      </div>
    </div>
    <div class="risk-bar-wrap">
      <div style="display:flex;justify-content:space-between;font-size:10px;color:#64748b;margin-bottom:4px">
        <span style="font-weight:700;text-transform:uppercase;letter-spacing:.05em">Risk Level Indicator</span>
        <span style="font-weight:800;color:${accentClr}">${riskPercentFormatted}% ${riskLabel}</span>
      </div>
      <div class="risk-bar-track"><div class="risk-bar-fill"></div></div>
      <div class="risk-bar-labels"><span>Low Risk (0%)</span><span>Moderate (30%)</span><span>High Risk (100%)</span></div>
    </div>
    ${analysisResult?.recommendation ? `<div class="rec"><div class="rec-lbl">${t('clinicalRecommendation')}</div><p>${analysisResult.recommendation}</p></div>` : ''}
  </div>

  <!-- Chest X-Ray -->
  ${imagePreview ? `<div class="section"><div class="sec-hdr"><span class="dot"></span>${t('chestXray')}</div><div class="xray"><img src="${imagePreview}" alt="Chest X-Ray Scan"/></div></div>` : ''}

  <!-- Authorized Signature -->
  <div class="section">
    <div class="sec-hdr"><span class="dot"></span>${t('authorizedSignature')}</div>
    <div class="sig-inner">
      <div class="sig-block">
        <div class="sig-line"></div>
        <div class="sig-name">${user?.name || 'N/A'}</div>
        <div class="sig-role">${user?.role ? user.role.charAt(0).toUpperCase() + user.role.slice(1) : 'N/A'}</div>
        <div class="sig-date">Signed: ${analysisDate}</div>
      </div>
      <div class="stamp-placeholder">
        <span class="stamp-txt">Official<br/>Stamp<br/>Here</span>
      </div>
    </div>
  </div>

</body>
</html>`;
  };

  const handleDownloadPdf = async () => {
    setGeneratingPdf(true);
    setPdfStep('Preparing report…');
    try {
      const accentBg  = isTB ? '#fef2f2' : '#f0fdf4';
      const accentClr = isTB ? '#dc2626' : '#10b981';
      const htmlContent = buildReportHtml({ accentBg, accentClr });

      setPdfStep('Loading PDF engine…');
      await Promise.all([
        new Promise((res, rej) => {
          if (window.jspdf) return res();
          const s = document.createElement('script');
          s.src = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
          s.onload = res; s.onerror = rej;
          document.head.appendChild(s);
        }),
        new Promise((res, rej) => {
          if (window.html2canvas) return res();
          const s = document.createElement('script');
          s.src = 'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js';
          s.onload = res; s.onerror = rej;
          document.head.appendChild(s);
        }),
      ]);

      setPdfStep('Rendering report…');
      const iframe = document.createElement('iframe');
      iframe.style.cssText = 'position:fixed;top:-9999px;left:-9999px;width:850px;height:1200px;border:none;visibility:hidden';
      document.body.appendChild(iframe);

      await new Promise(res => {
        iframe.onload = res;
        iframe.srcdoc = htmlContent;
      });

      await new Promise(res => setTimeout(res, 800));

      setPdfStep('Generating image…');
      const iframeDoc = iframe.contentDocument || iframe.contentWindow.document;
      const canvas = await window.html2canvas(iframeDoc.body, {
        scale: 2,
        useCORS: true,
        allowTaint: true,
        backgroundColor: '#ffffff',
        width: 850,
        windowWidth: 850,
      });

      document.body.removeChild(iframe);

      setPdfStep('Building PDF…');
      const imgData = canvas.toDataURL('image/png');
      const { jsPDF } = window.jspdf;
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'px', format: 'a4' });

      const pdfW = pdf.internal.pageSize.getWidth();
      const pdfH = pdf.internal.pageSize.getHeight();
      const ratio = canvas.width / canvas.height;
      const imgH = pdfW / ratio;

      let yPos = 0;
      let remaining = imgH;
      let first = true;

      while (remaining > 0) {
        if (!first) pdf.addPage();
        const srcY = (imgH - remaining) * (canvas.height / imgH);
        const sliceH = Math.min(remaining, pdfH);
        pdf.addImage(imgData, 'PNG', 0, yPos === 0 ? 0 : -(imgH - sliceH), pdfW, imgH);
        remaining -= pdfH;
        yPos += pdfH;
        first = false;
      }

      setPdfStep('Saving file…');
      await new Promise(res => setTimeout(res, 300));
      pdf.save(`${reportId}.pdf`);
      setPdfStep('');
      toast.success(t('pdfDownloaded'));
    } catch (err) {
      console.error('PDF generation error:', err);
      setPdfStep('');
      toast.error(t('pdfGenerationFailed'));
      handlePrint();
    } finally {
      setGeneratingPdf(false);
      setPdfStep('');
    }
  };

  const sendEmail = async () => {
    if (!emailAddr || !emailAddr.includes('@')) { toast.error(t('validEmailRequired')); return; }
    setSending(true);
    try {
      const base = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
      const res = await fetch(`${base}/report/send-email`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ to: emailAddr, report_id: reportId, patient_id: patientInfo.id, patient_name: patientInfo.name, patient_age: patientInfo.age, patient_gender: patientInfo.gender, insurance_type: patientInfo.insurance_type, insurance_number: patientInfo.insurance_number, condition: analysisResult.condition, confidence: confidencePercent, risk_percentage: riskPercentFormatted, triage_level: analysisResult.triage_level, recommendation: analysisResult.recommendation, analyzed_by: user?.name, analyzed_by_role: user?.role, analysis_date: analysisDate }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success !== false) {
        toast.success(`${t('reportSentTo')} ${emailAddr}`);
        setEmailAddr('');
        setEmailSent(true);
      } else {
        toast.error(data.message || data.error || t('failedToSendEmail'));
      }
    } catch { toast.error(t('failedToSendEmail')); }
    finally { setSending(false); }
  };

  return (
    <div className="fixed inset-0 flex items-center justify-center p-4 z-[60] bg-slate-900/50 backdrop-blur-sm">
      <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden shadow-2xl animate-slide-up">
        <div className="flex-shrink-0 bg-gradient-to-r from-[#134e4a] to-[#2563eb]">
          <div className="flex items-center justify-between px-6 py-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center">
                <FontAwesomeIcon icon={faFileMedicalAlt} className="text-white" />
              </div>
              <div>
                <h2 className="text-white font-bold text-base font-['Times_New_Roman',Times,serif]">{t('medicalAnalysisReport')}</h2>
                <p className="text-white/50 text-xs font-mono mt-0.5">{reportId}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className={`px-3 py-1 rounded-full text-xs font-bold border ${isTB ? 'bg-red-500/20 border-red-300/40 text-white' : 'bg-emerald-500/20 border-emerald-300/40 text-white'} font-['Times_New_Roman',Times,serif]`}>
                {analysisResult?.condition || 'N/A'}
              </span>
              <button onClick={onClose} className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors">
                <FontAwesomeIcon icon={faTimes} />
              </button>
            </div>
          </div>
          <div className="flex px-6 gap-1 pb-0">
            {[{ id: 'report', label: t('report'), icon: faFileAlt }, { id: 'actions', label: t('shareExport'), icon: faDownload }].map(tab => (
              <button key={tab.id} onClick={() => setActiveTab(tab.id)}
                className={`px-4 py-2 text-xs font-semibold rounded-t-lg transition-all flex items-center gap-1.5 ${activeTab === tab.id ? 'bg-white text-primary-800' : 'text-white/65 hover:text-white'} font-['Times_New_Roman',Times,serif]`}
              >
                <FontAwesomeIcon icon={tab.icon} className="text-xs" /> {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          {activeTab === 'report' && (
            <div className="p-6 space-y-5">
              <div className="rounded-xl border border-primary-100 overflow-hidden">
                <div className="bg-primary-50 px-5 py-3 border-b border-primary-100 flex items-center gap-2">
                  <FontAwesomeIcon icon={faUser} className="text-primary-400 text-sm" />
                  <h3 className="font-bold text-primary-700 text-sm font-['Times_New_Roman',Times,serif]">{t('patientInfo')}</h3>
                </div>
                <div className="grid grid-cols-2 gap-0 divide-x divide-y divide-primary-100">
                  {[
                    { label: t('fullName'), value: patientInfo?.name || 'N/A' },
                    { label: t('patientId'), value: patientInfo?.id || 'N/A', mono: true },
                    { label: t('age'), value: patientAge },
                    { label: t('gender'), value: patientInfo?.gender || t('notSpecified') },
                    ...(patientInfo?.insurance_type && patientInfo.insurance_type !== 'none' ? [
                      { label: 'Medical Insurance', value: (() => {
                        const typeLabel = { rama: 'RAMA', mmi: 'MMI', rssb: 'RSSB', mutuelle: 'Mutuelle de Santé', private: 'Private Insurance' }[patientInfo.insurance_type] || patientInfo.insurance_type;
                        return patientInfo.insurance_number ? `${typeLabel} — ${patientInfo.insurance_number}` : typeLabel;
                      })() },
                    ] : patientInfo?.insurance_type === 'none' ? [
                      { label: 'Medical Insurance', value: 'No Insurance (Out of Pocket)' },
                    ] : []),
                    { label: 'Referring Physician', value: `${user?.name || 'N/A'} — ${user?.role ? user.role.charAt(0).toUpperCase() + user.role.slice(1) : 'N/A'}` },
                  ].map(({ label, value, mono }) => (
                    <div key={label} className="px-5 py-3">
                      <p className="text-xs text-primary-400 mb-1 font-['Times_New_Roman',Times,serif]">{label}</p>
                      <p className={`text-sm font-semibold text-primary-800 ${mono ? 'font-mono' : 'font-[\'Times_New_Roman\',Times,serif]'}`}>{value}</p>
                    </div>
                  ))}
                  {patientInfo?.clinicalNotes && (() => {
                    let parsed = null;
                    try { parsed = JSON.parse(patientInfo.clinicalNotes); } catch { parsed = null; }

                    if (parsed && typeof parsed === 'object') {
                      const symptoms = Array.isArray(parsed.tb_symptoms)
                        ? parsed.tb_symptoms.map(s => s.replace(/_/g, ' ')).join(', ')
                        : null;
                      const vitals = parsed.vitals || {};
                      const vitalParts = [
                        vitals.temp   && `Temp: ${vitals.temp}°C`,
                        vitals.bp     && `BP: ${vitals.bp}`,
                        vitals.spo2   && `SpO₂: ${vitals.spo2}%`,
                        vitals.rr     && `RR: ${vitals.rr}`,
                        vitals.weight && `Weight: ${vitals.weight} kg`,
                      ].filter(Boolean);
                      const rows = [
                        symptoms                 && { label: 'Symptoms',     value: symptoms },
                        parsed.symptom_duration  && { label: 'Duration',     value: parsed.symptom_duration },
                        parsed.tb_risk_level     && { label: 'TB Risk Level',value: parsed.tb_risk_level },
                        vitalParts.length        && { label: 'Vitals',       value: vitalParts.join('  ·  ') },
                        parsed.symptom_notes     && { label: 'Notes',        value: parsed.symptom_notes },
                        parsed.free_text_history && { label: 'History',      value: parsed.free_text_history },
                      ].filter(Boolean);
                      return (
                        <div className="col-span-2 px-5 py-3">
                          <p className="text-xs text-primary-400 mb-2 font-['Times_New_Roman',Times,serif]">{t('clinicalNotes')}</p>
                          <div className="space-y-1.5">
                            {rows.map(({ label, value }) => (
                              <div key={label} className="flex gap-2 text-sm font-['Times_New_Roman',Times,serif]">
                                <span className="text-primary-400 font-semibold min-w-[90px] flex-shrink-0">{label}:</span>
                                <span className="text-primary-800 leading-relaxed capitalize">{value}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    }
                    return (
                      <div className="col-span-2 px-5 py-3">
                        <p className="text-xs text-primary-400 mb-1 font-['Times_New_Roman',Times,serif]">{t('clinicalNotes')}</p>
                        <p className="text-sm text-primary-700 leading-relaxed font-['Times_New_Roman',Times,serif]">{patientInfo.clinicalNotes}</p>
                      </div>
                    );
                  })()}
                </div>
              </div>

              {/* AI Results - enhanced layout */}
              <div className="rounded-xl border border-primary-100 overflow-hidden">
                <div className={`px-5 py-3 border-b border-primary-100 flex items-center gap-2 ${isTB ? 'bg-red-50' : 'bg-emerald-50'}`}>
                  <FontAwesomeIcon icon={faMicroscope} className={isTB ? 'text-medical-critical text-sm' : 'text-medical-low text-sm'} />
                  <h3 className="font-bold text-primary-700 text-sm font-['Times_New_Roman',Times,serif]">{t('aiAnalysisResults')}</h3>
                  <span className={`ml-auto px-2.5 py-0.5 rounded-full text-xs font-bold ${isTB ? 'bg-red-100 text-medical-critical' : 'bg-emerald-100 text-medical-low'} font-['Times_New_Roman',Times,serif]`}>
                    {analysisResult?.condition}
                  </span>
                </div>
                {/* Score + details row */}
                <div className={`flex items-center gap-4 px-5 py-4 ${isTB ? 'bg-red-50/40' : 'bg-emerald-50/40'} border-b border-primary-100`}>
                  {/* Big confidence score */}
                  <div className={`flex-shrink-0 text-center border-2 rounded-xl px-4 py-3 ${isTB ? 'border-red-200 bg-red-50' : 'border-emerald-200 bg-emerald-50'}`}>
                    <p className={`text-3xl font-black leading-none ${isTB ? 'text-medical-critical' : 'text-medical-low'} font-['Times_New_Roman',Times,serif]`}>{confidencePercent}%</p>
                    <p className="text-[10px] font-bold text-primary-400 uppercase tracking-widest mt-1 font-['Times_New_Roman',Times,serif]">{t('confidenceScore')}</p>
                  </div>
                  {/* Detail rows */}
                  <div className="flex-1 space-y-1.5">
                    {[
                      { label: t('triageLevel'), value: analysisResult?.triage_level || 'Normal' },
                      { label: t('riskAssessment'), value: `${riskPercentFormatted}%`, accent: true },
                      { label: 'Risk Classification', value: isTB ? 'High Suspicion' : riskPercent > 70 ? 'High Suspicion' : riskPercent > 30 ? 'Moderate Risk' : 'Low Risk' },
                    ].map(({ label, value, accent }) => (
                      <div key={label} className="flex justify-between items-center border-b border-primary-100/70 pb-1.5">
                        <span className="text-[10px] font-bold text-primary-400 uppercase tracking-wider font-['Times_New_Roman',Times,serif]">{label}</span>
                        <span className={`text-sm font-bold ${accent ? (isTB ? 'text-medical-critical' : 'text-medical-low') : 'text-primary-800'} font-['Times_New_Roman',Times,serif]`}>{value}</span>
                      </div>
                    ))}
                  </div>
                </div>
                {/* Risk bar */}
                <div className="px-5 py-3 border-b border-primary-100">
                  <div className="flex justify-between text-[10px] font-bold text-primary-400 mb-1.5 uppercase tracking-wider font-['Times_New_Roman',Times,serif]">
                    <span>Risk Level Indicator</span>
                    <span className={isTB ? 'text-medical-critical' : 'text-medical-low'}>{riskPercentFormatted}%</span>
                  </div>
                  <div className="w-full bg-primary-100 rounded-full h-2">
                    <div className={`h-2 rounded-full transition-all duration-700 ${isTB || riskPercent > 70 ? 'bg-medical-critical' : riskPercent > 30 ? 'bg-medical-urgent' : 'bg-medical-low'}`} style={{ width: `${riskPercentFormatted}%` }} />
                  </div>
                  <div className="flex justify-between text-[9px] text-primary-300 mt-1 font-['Times_New_Roman',Times,serif]">
                    <span>Low (0%)</span><span>Moderate (30%)</span><span>High (100%)</span>
                  </div>
                </div>
                {analysisResult?.recommendation && (
                  <div className={`px-5 py-4 ${isTB ? 'bg-red-50' : 'bg-emerald-50'}`}>
                    <p className={`text-[10px] font-bold uppercase tracking-wider mb-2 ${isTB ? 'text-medical-critical' : 'text-medical-low'} font-['Times_New_Roman',Times,serif]`}>{t('clinicalRecommendation')}</p>
                    <p className="text-sm text-primary-700 leading-relaxed font-['Times_New_Roman',Times,serif]">{analysisResult.recommendation}</p>
                  </div>
                )}
              </div>

              {imagePreview && (
                <div className="rounded-xl border border-primary-100 overflow-hidden">
                  <div className="bg-primary-50 px-5 py-3 border-b border-primary-100 flex items-center gap-2">
                    <FontAwesomeIcon icon={faXRay} className="text-primary-400 text-sm" />
                    <h3 className="font-bold text-primary-700 text-sm font-['Times_New_Roman',Times,serif]">{t('chestXray')}</h3>
                  </div>
                  <div className="p-4 bg-slate-700">
                    <img src={imagePreview} alt="X-Ray" className="w-1/2 mx-auto max-h-40 object-contain rounded-lg" />
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'actions' && (
            <div className="p-6 space-y-4">
              <div className="rounded-xl border border-primary-100 overflow-hidden">
                <div className="bg-primary-50 px-5 py-3 border-b border-primary-100 flex items-center gap-2">
                  <FontAwesomeIcon icon={faEnvelope} className="text-primary-400 text-sm" />
                  <h3 className="font-bold text-primary-700 text-sm font-['Times_New_Roman',Times,serif]">{t('sendReportByEmail')}</h3>
                </div>
                <div className="p-5">
                  {patientInfo?.email && !emailSent && (
                    <div className="flex items-center gap-2 mb-2 p-2.5 bg-cyan-50 border border-cyan-200 rounded-xl">
                      <FontAwesomeIcon icon={faEnvelope} className="text-cyan-500 text-xs flex-shrink-0" />
                      <span className="text-xs text-cyan-700 flex-1 truncate font-['Times_New_Roman',Times,serif]">{patientInfo.email}</span>
                      <button onClick={() => setEmailAddr(patientInfo.email)}
                        className="text-[10px] font-bold text-white bg-cyan-500 hover:bg-cyan-600 px-2 py-1 rounded-lg transition-all flex-shrink-0 font-['Times_New_Roman',Times,serif]">
                        Use
                      </button>
                    </div>
                  )}
                  <div className="relative mb-3">
                    <FontAwesomeIcon icon={faEnvelope} className="absolute left-3 top-1/2 -translate-y-1/2 text-primary-300 text-sm" />
                    <input type="email" value={emailAddr} onChange={e => setEmailAddr(e.target.value)} onKeyDown={e => e.key === 'Enter' && sendEmail()} placeholder={t('emailPlaceholder')}
                      className="w-full pl-10 pr-4 py-3 border border-primary-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent font-['Times_New_Roman',Times,serif]" />
                  </div>
                  <button onClick={sendEmail} disabled={sending || !emailAddr}
                    className="w-full py-3 rounded-xl text-sm font-bold text-white flex items-center justify-center gap-2 disabled:opacity-50 transition-all bg-gradient-to-r from-blue-600 to-blue-500 hover:shadow-glow font-['Times_New_Roman',Times,serif]">
                    {sending ? <><FontAwesomeIcon icon={faSpinner} className="animate-spin" /> {t('sending')}…</> : <><FontAwesomeIcon icon={faPaperPlane} /> {t('sendReport')}</>}
                  </button>
                </div>
              </div>
              <div className="rounded-xl border border-primary-100 overflow-hidden">
                <div className="bg-primary-50 px-5 py-3 border-b border-primary-100 flex items-center gap-2">
                  <FontAwesomeIcon icon={faFilePdf} className="text-primary-400 text-sm" />
                  <h3 className="font-bold text-primary-700 text-sm font-['Times_New_Roman',Times,serif]">{t('downloadPdf')}</h3>
                </div>
                <div className="p-5">
                  <div className="bg-primary-50 rounded-xl p-4 mb-4 border border-primary-100 space-y-2">
                    {[[t('reportCode'), reportId, true], [t('patient'), patientInfo?.name || 'N/A', false], [t('condition'), analysisResult?.condition || 'N/A', false], [t('generated'), (() => { const d = new Date(); return `${d.toLocaleDateString('en-US', { month: 'long', day: 'numeric' })} ${d.getFullYear()}`; })(), false]].map(([lbl, val, mono]) => (
                      <div key={lbl} className="flex justify-between text-xs">
                        <span className="text-primary-400 font-['Times_New_Roman',Times,serif]">{lbl}</span>
                        <span className={`font-semibold text-primary-700 ${mono ? 'font-mono' : 'font-[\'Times_New_Roman\',Times,serif]'}`}>{val}</span>
                      </div>
                    ))}
                  </div>
                  <button onClick={handleDownloadPdf} disabled={generatingPdf}
                    className="w-full py-3 rounded-xl text-sm font-bold text-white flex items-center justify-center gap-2 disabled:opacity-80 bg-gradient-to-r from-purple-700 to-purple-500 hover:shadow-md transition-all font-['Times_New_Roman',Times,serif]">
                    {generatingPdf
                      ? <><FontAwesomeIcon icon={faSpinner} className="animate-spin" /> {pdfStep || t('generating')}</>
                      : <><FontAwesomeIcon icon={faDownload} /> {t('downloadPdfReport')}</>}
                  </button>
                </div>
              </div>
              <div className="flex items-center gap-3 p-4 bg-primary-50 rounded-xl border border-primary-100">
                <div className="flex-1">
                  <p className="text-xs text-primary-400 mb-0.5 font-['Times_New_Roman',Times,serif]">{t('reportReferenceId')}</p>
                  <p className="font-mono font-bold text-primary-700 text-sm">{reportId}</p>
                </div>
                <button onClick={() => copyToClipboard(reportId)} className="px-3 py-2 text-xs bg-white border border-primary-200 rounded-lg text-primary-600 hover:bg-primary-50 transition-all font-['Times_New_Roman',Times,serif]">
                  <FontAwesomeIcon icon={faCopy} className="mr-1" /> {t('copy')}
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="flex-shrink-0 border-t border-primary-100 bg-primary-50 px-6 py-3 flex gap-3">
          <button onClick={handlePrint} className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-primary-700 bg-white border border-primary-200 hover:bg-primary-100 flex items-center justify-center gap-2 transition-all font-['Times_New_Roman',Times,serif]">
            <FontAwesomeIcon icon={faPrint} /> {t('print')}
          </button>
          <button onClick={handleDownloadPdf} disabled={generatingPdf}
            className="flex-1 py-2.5 rounded-xl text-sm font-bold text-white flex items-center justify-center gap-2 disabled:opacity-80 bg-gradient-to-r from-purple-700 to-purple-500 transition-all font-['Times_New_Roman',Times,serif]">
            {generatingPdf
              ? <><FontAwesomeIcon icon={faSpinner} className="animate-spin" /> {pdfStep || t('generating')}</>
              : <><FontAwesomeIcon icon={faDownload} /> {t('downloadPdf')}</>}
          </button>
        </div>
      </div>
    </div>
  );
};

// ============================================
// HISTORY MODAL
// ============================================
const HistoryModal = ({ historyData, onDelete, onClose, t }) => {
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const handleDelete = (id) => {
    if (confirmDeleteId === id) { onDelete(id); setConfirmDeleteId(null); }
    else setConfirmDeleteId(id);
  };
  return (
    <div className="fixed inset-0 flex items-center justify-center p-4 z-50 bg-slate-800/40 backdrop-blur-sm">
      <div className="bg-white rounded-2xl w-full max-w-5xl max-h-[85vh] flex flex-col overflow-hidden shadow-2xl animate-slide-up">
        <div className="flex items-center justify-between px-6 py-4 border-b bg-primary-50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary-100 flex items-center justify-center">
              <FontAwesomeIcon icon={faHistory} className="text-primary-600" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-primary-900 font-['Times_New_Roman',Times,serif]">{t('analysisHistory')}</h2>
              <p className="text-xs text-primary-400 font-['Times_New_Roman',Times,serif]">{historyData.length} {t('totalRecords')}</p>
            </div>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-lg hover:bg-primary-100 flex items-center justify-center text-primary-400 hover:text-primary-700 transition-colors">
            <FontAwesomeIcon icon={faTimes} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto">
          {historyData.length === 0 ? (
            <div className="text-center py-16">
              <FontAwesomeIcon icon={faHistory} className="text-4xl text-primary-200 mb-3" />
              <p className="text-primary-400 font-['Times_New_Roman',Times,serif]">{t('noHistoryAvailable')}</p>
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-primary-50 border-b">
                <tr>
                  {[t('date'), t('patient'), t('condition'), t('confidence'), t('status'), t('actions')].map(h => (
                    <th key={h} className="px-5 py-3 text-left text-xs font-bold text-primary-400 uppercase tracking-wider font-['Times_New_Roman',Times,serif]">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-primary-50">
                {historyData.map((item, idx) => (
                  <tr key={idx} className="hover:bg-primary-50/50 transition-colors">
                    <td className="px-5 py-3 text-xs text-primary-400 font-['Times_New_Roman',Times,serif]">{new Date(item.created_at).toLocaleString('en-GB', { hour12: false })}</td>
                    <td className="px-5 py-3">
                      <div className="font-semibold text-primary-800 font-['Times_New_Roman',Times,serif]">{item.patient_name}</div>
                      <div className="text-xs font-mono text-primary-400">{item.patient_id}</div>
                    </td>
                    <td className="px-5 py-3">
                      <span className={`px-2.5 py-1 text-xs font-semibold rounded-full ${item.condition === 'TB Positive' ? 'bg-red-100 text-medical-critical' : 'bg-emerald-100 text-medical-low'} font-['Times_New_Roman',Times,serif]`}>
                        {item.condition}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-sm font-semibold text-primary-700 font-['Times_New_Roman',Times,serif]">{item.confidence ? `${parseFloat(item.confidence).toFixed(2)}%` : '—'}</td>
                    <td className="px-5 py-3">
                      <span className="px-2.5 py-1 text-xs font-semibold rounded-full capitalize bg-primary-100 text-primary-600 font-['Times_New_Roman',Times,serif]">{item.status || 'completed'}</span>
                    </td>
                    <td className="px-5 py-3 text-center">
                      {confirmDeleteId === item.analysis_id ? (
                        <div className="flex justify-center gap-1.5">
                          <button onClick={() => handleDelete(item.analysis_id)} className="px-2.5 py-1 bg-medical-critical text-white rounded-lg text-xs font-semibold font-['Times_New_Roman',Times,serif]">{t('confirm')}</button>
                          <button onClick={() => setConfirmDeleteId(null)} className="px-2.5 py-1 bg-primary-100 text-primary-600 rounded-lg text-xs font-semibold font-['Times_New_Roman',Times,serif]">{t('cancel')}</button>
                        </div>
                      ) : (
                        <button onClick={() => handleDelete(item.analysis_id)} className="w-8 h-8 rounded-lg hover:bg-red-50 flex items-center justify-center text-primary-300 hover:text-medical-critical transition-colors mx-auto">
                          <FontAwesomeIcon icon={faTrash} />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        <div className="px-6 py-3 border-t bg-primary-50 text-xs text-primary-400 text-center font-['Times_New_Roman',Times,serif]">
          {t('showing')} {historyData.length} {t('records')}
        </div>
      </div>
    </div>
  );
};

// ============================================
// PENDING PATIENTS MODAL
// ============================================
// ============================================
// CONSULTATION MODAL
// ============================================
// ── TB Consultation constants ────────────────────────────────
const TB_SYMPTOMS = [
  { key: 'cough_2w',        label: 'Cough ≥ 2 weeks',          icon: '🫁', severity: 'high' },
  { key: 'bloody_sputum',   label: 'Bloody Sputum',             icon: '🩸', severity: 'high' },
  { key: 'chest_pain',      label: 'Chest Pain',                icon: '💢', severity: 'high' },
  { key: 'night_sweats',    label: 'Night Sweats',              icon: '🌙', severity: 'medium' },
  { key: 'fever',           label: 'Fever',                     icon: '🌡️', severity: 'medium' },
  { key: 'weight_loss',     label: 'Weight Loss',               icon: '⚖️', severity: 'medium' },
  { key: 'fatigue',         label: 'Fatigue / Weakness',        icon: '😴', severity: 'medium' },
  { key: 'loss_appetite',   label: 'Loss of Appetite',          icon: '🍽️', severity: 'low' },
  { key: 'shortness_breath',label: 'Shortness of Breath',       icon: '😮‍💨', severity: 'medium' },
  { key: 'lymph_nodes',     label: 'Swollen Lymph Nodes',       icon: '🔵', severity: 'medium' },
  { key: 'chills',          label: 'Chills',                    icon: '🥶', severity: 'low' },
  { key: 'hoarseness',      label: 'Hoarseness',                icon: '🗣️', severity: 'low' },
];

const TB_RISK_FACTORS = [
  'Smoking', 'Diabetes', 'HIV/AIDS', 'Malnutrition', 'Close TB Contact',
  'Previous TB', 'Immunosuppression', 'Alcohol Use', 'Overcrowded Living',
  'Elderly (65+)', 'Healthcare Worker', 'Incarceration',
];

const HIV_OPTIONS = ['Negative', 'Positive', 'Unknown', 'Prefer not to say'];

const SEVERITY_STYLE = {
  high:   { chip: 'border-red-300 text-red-700 hover:bg-red-50',   active: 'border-red-500 bg-red-500 text-white',   dot: 'bg-red-400' },
  medium: { chip: 'border-amber-300 text-amber-700 hover:bg-amber-50', active: 'border-amber-500 bg-amber-500 text-white', dot: 'bg-amber-400' },
  low:    { chip: 'border-gray-300 text-gray-600 hover:bg-gray-50', active: 'border-gray-500 bg-gray-600 text-white', dot: 'bg-gray-400' },
};

const SYMPTOM_DURATION_OPTIONS = ['< 2 weeks', '2–4 weeks', '1–3 months', '> 3 months'];

const ConsultationModal = ({ patient, onClose, t }) => {
  const { token } = useAuth();
  const toast = useToast();
  const FONT = "font-['Times_New_Roman',Times,serif]";

  // ── Detect if consultation already saved ─────────────────────────────────
  // Parse medical_history JSON from the patient record
  const parseSavedConsultation = () => {
    const mh = patient?.medical_history;
    if (!mh) return null;
    try {
      const parsed = typeof mh === 'string' ? JSON.parse(mh) : mh;
      // Only treat as saved consultation if it has tb_symptoms key
      if (!parsed || !Array.isArray(parsed.tb_symptoms)) return null;
      return parsed;
    } catch { return null; }
  };

  const savedConsult = parseSavedConsultation();
  const hasExisting  = Boolean(savedConsult);

  // Start in view-only if already saved; editable if new
  const [viewMode, setViewMode] = useState(hasExisting);
  const [step, setStep]         = useState(1);

  // ── Step 1: TB Symptoms ──────────────────────────────────
  const [tbSymptoms, setTbSymptoms]           = useState(savedConsult?.tb_symptoms      || []);
  const [symptomDuration, setSymptomDuration] = useState(savedConsult?.symptom_duration || '');
  const [symptomNotes, setSymptomNotes]       = useState(savedConsult?.symptom_notes    || '');

  // ── Step 2: Risk factors / HIV / history ────────────────
  const [hivStatus, setHivStatus]   = useState(patient?.hiv_status || savedConsult?.hiv_status || '');
  const [tbRiskFactors, setTbRiskFactors] = useState(
    Array.isArray(patient?.risk_factors) ? patient.risk_factors :
    Array.isArray(savedConsult?.tb_risk_factors) ? savedConsult.tb_risk_factors : []
  );
  const [medHistory, setMedHistory] = useState(savedConsult?.free_text_history || '');
  // Vitals
  const savedVitals = savedConsult?.vitals || {};
  const [vitals, setVitals] = useState({
    temp: savedVitals.temp || '', weight: savedVitals.weight || '',
    bp:   savedVitals.bp   || '', spo2:  savedVitals.spo2   || '',
    rr:   savedVitals.rr   || '',
  });

  // ── Step 3: Radiologist ──────────────────────────────────
  const [radiologists, setRadiologists]       = useState([]);
  const [loadingRads, setLoadingRads]         = useState(true);
  const [selectedRad, setSelectedRad]         = useState(null);

  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const fetchRads = async () => {
      try {
        const base = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
        const res  = await fetch(`${base}/users/radiologists`, { headers: { Authorization: `Bearer ${token}` } });
        const data = await res.json().catch(() => ({}));
        setRadiologists(data.radiologists || data.users || []);
      } catch { setRadiologists([]); }
      finally  { setLoadingRads(false); }
    };
    fetchRads();
  }, [token]);

  const toggleSymptom = (key) => {
    if (viewMode) return;
    setTbSymptoms(prev => prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key]);
  };
  const toggleRisk = (factor) => {
    if (viewMode) return;
    setTbRiskFactors(prev => prev.includes(factor) ? prev.filter(f => f !== factor) : [...prev, factor]);
  };
  const updateVital = (k, v) => {
    if (viewMode) return;
    setVitals(prev => ({ ...prev, [k]: v }));
  };

  const highCount   = tbSymptoms.filter(k => TB_SYMPTOMS.find(s => s.key === k)?.severity === 'high').length;
  const riskLevel   = highCount >= 2 ? 'HIGH' : highCount === 1 || tbSymptoms.length >= 3 ? 'MODERATE' : tbSymptoms.length > 0 ? 'LOW' : null;
  const riskColor   = { HIGH: 'text-red-600 bg-red-50 border-red-200', MODERATE: 'text-amber-600 bg-amber-50 border-amber-200', LOW: 'text-green-600 bg-green-50 border-green-200' };

  const handleConfirm = async () => {
    setSaving(true);
    try {
      const base = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
      const res  = await fetch(`${base}/patients/${patient.patient_id}/consultation`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          tb_symptoms: tbSymptoms, symptom_duration: symptomDuration, symptom_notes: symptomNotes,
          hiv_status: hivStatus, tb_risk_factors: tbRiskFactors, medical_history: medHistory,
          vitals, radiologist_id: selectedRad, tb_risk_level: riskLevel,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (data.success || res.ok) {
        toast?.success?.('Consultation saved successfully.');
        onClose();
      } else {
        toast?.error?.(data.message || 'Failed to save consultation.');
      }
    } catch { toast?.error?.('Network error. Please try again.'); }
    finally  { setSaving(false); }
  };

  const STEPS = ['TB Symptoms', 'Risk Factors & History', 'Assign Radiologist'];

  return (
    <div className="fixed inset-0 flex items-center justify-center p-4 z-[60] bg-slate-900/50 backdrop-blur-sm">
      <div className="bg-white rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden flex flex-col" style={{ maxHeight: '92vh' }}>

        {/* ── Header ── */}
        <div className={`flex items-center justify-between px-6 py-4 border-b flex-shrink-0 ${viewMode ? 'bg-gradient-to-r from-emerald-50 to-teal-50' : 'bg-gradient-to-r from-cyan-50 to-teal-50'}`}>
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${viewMode ? 'bg-emerald-100' : 'bg-cyan-100'}`}>
              <FontAwesomeIcon icon={faStethoscope} className={viewMode ? 'text-emerald-600' : 'text-cyan-600'} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className={`text-base font-bold text-primary-900 ${FONT}`}>Patient Consultation</h2>
                {hasExisting && (
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${viewMode ? 'bg-emerald-100 text-emerald-700 border border-emerald-300' : 'bg-amber-100 text-amber-700 border border-amber-300'}`}>
                    {viewMode ? '✓ Saved' : '✏️ Editing'}
                  </span>
                )}
              </div>
              <p className={`text-xs text-primary-400 ${FONT}`}>
                {patient.name} &bull; <span className="font-mono">{patient.patient_id}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 mx-4">
            {/* Step pills — hidden in view mode */}
            {!viewMode && (
              <div className="flex items-center gap-1.5">
                {STEPS.map((label, i) => {
                  const s = i + 1;
                  return (
                    <div key={s} className="flex items-center gap-1">
                      <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold transition-all ${step > s ? 'bg-teal-500 text-white' : step === s ? 'bg-cyan-500 text-white' : 'bg-gray-100 text-gray-400'}`}>
                        {step > s ? <FontAwesomeIcon icon={faCheck} className="text-[8px]" /> : <span>{s}</span>}
                        {step === s && <span className="hidden sm:inline">{label}</span>}
                      </div>
                      {s < 3 && <div className={`w-4 h-0.5 rounded ${step > s ? 'bg-teal-400' : 'bg-gray-200'}`} />}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Edit / View toggle button */}
            {hasExisting && (
              <button
                onClick={() => { setViewMode(v => !v); setStep(1); }}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition-all ${FONT}
                  ${viewMode
                    ? 'border-amber-400 text-amber-700 bg-amber-50 hover:bg-amber-100'
                    : 'border-emerald-400 text-emerald-700 bg-emerald-50 hover:bg-emerald-100'
                  }`}
              >
                <FontAwesomeIcon icon={viewMode ? faPen : faEye} className="text-[10px]" />
                {viewMode ? 'Edit' : 'View Only'}
              </button>
            )}
          </div>

          <button onClick={onClose} className="w-8 h-8 rounded-lg hover:bg-cyan-100 flex items-center justify-center text-primary-400 hover:text-primary-700 transition-colors flex-shrink-0">
            <FontAwesomeIcon icon={faTimes} />
          </button>
        </div>

        {/* ── Scrollable body ── */}
        <div className="flex-1 overflow-y-auto">

          {/* ── View-only banner ── */}
          {viewMode && (
            <div className="flex items-center gap-3 px-6 py-3 bg-emerald-50 border-b border-emerald-200">
              <FontAwesomeIcon icon={faCheckCircle} className="text-emerald-500 flex-shrink-0" />
              <div className="flex-1 min-w-0">
                <p className={`text-xs font-semibold text-emerald-700 ${FONT}`}>
                  Consultation already saved.
                </p>
                <p className={`text-[10px] text-emerald-500 ${FONT}`}>
                  Click <strong>Edit</strong> in the header to make changes and re-save.
                </p>
              </div>
            </div>
          )}

          {/* ════ STEP 1: TB SYMPTOMS ════ */}
          {step === 1 && (
            <div className="p-6 space-y-5">

              {/* Risk badge */}
              {riskLevel && (
                <div className={`flex items-center gap-2 px-4 py-2.5 rounded-xl border text-xs font-bold ${riskColor[riskLevel]}`}>
                  <FontAwesomeIcon icon={faExclamationTriangle} />
                  TB Suspicion Level: <span className="ml-1">{riskLevel}</span>
                  <span className="ml-auto font-normal opacity-70">{tbSymptoms.length} symptom(s) selected</span>
                </div>
              )}

              {/* Symptom chips grouped by severity */}
              {['high', 'medium', 'low'].map(sev => {
                const group = TB_SYMPTOMS.filter(s => s.severity === sev);
                const sevLabel = { high: '🔴 High-risk Symptoms', medium: '🟡 Common Symptoms', low: '⚪ Other Symptoms' }[sev];
                return (
                  <div key={sev}>
                    <p className={`text-[10px] font-bold uppercase tracking-widest mb-2 ${sev === 'high' ? 'text-red-500' : sev === 'medium' ? 'text-amber-500' : 'text-gray-400'}`}>{sevLabel}</p>
                    <div className="flex flex-wrap gap-2">
                      {group.map(sym => {
                        const active = tbSymptoms.includes(sym.key);
                        const st = SEVERITY_STYLE[sev];
                        return (
                          <button
                            key={sym.key}
                            onClick={() => toggleSymptom(sym.key)}
                            disabled={viewMode}
                            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-all ${FONT}
                              ${viewMode
                                ? active ? `${st.active} opacity-90 cursor-default` : 'border-gray-200 text-gray-400 cursor-default bg-gray-50'
                                : active ? st.active : st.chip
                              }`}
                          >
                            <span>{sym.icon}</span>
                            {sym.label}
                            {active && <FontAwesomeIcon icon={faCheck} className="text-[9px] ml-0.5" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}

              {/* Duration */}
              <div>
                <p className={`text-xs font-bold text-primary-700 uppercase tracking-wider mb-2 ${FONT}`}>
                  <FontAwesomeIcon icon={faClock} className="mr-1.5 text-cyan-500" />
                  Symptom Duration
                </p>
                <div className="flex flex-wrap gap-2">
                  {SYMPTOM_DURATION_OPTIONS.map(d => (
                    <button key={d}
                      onClick={() => { if (!viewMode) setSymptomDuration(prev => prev === d ? '' : d); }}
                      disabled={viewMode}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-all ${FONT}
                        ${symptomDuration === d
                          ? 'border-cyan-500 bg-cyan-500 text-white' + (viewMode ? ' cursor-default opacity-90' : '')
                          : viewMode ? 'border-gray-200 text-gray-300 cursor-default bg-gray-50' : 'border-gray-300 text-gray-600 hover:border-cyan-400 hover:bg-cyan-50'
                        }`}>
                      {d}
                    </button>
                  ))}
                </div>
              </div>

              {/* Symptom free notes */}
              <div>
                <p className={`text-xs font-bold text-primary-700 uppercase tracking-wider mb-2 ${FONT}`}>
                  <FontAwesomeIcon icon={faClipboard} className="mr-1.5 text-cyan-500" />
                  Additional Symptom Notes
                </p>
                <textarea value={symptomNotes} onChange={e => !viewMode && setSymptomNotes(e.target.value)} rows={2}
                  readOnly={viewMode}
                  placeholder={viewMode ? '(none recorded)' : 'Describe other symptoms, onset, progression...'}
                  className={`w-full px-4 py-2.5 border rounded-xl text-sm focus:outline-none resize-none ${FONT}
                    ${viewMode ? 'border-gray-100 bg-gray-50 text-gray-500 cursor-default' : 'border-gray-200 bg-gray-50 focus:ring-2 focus:ring-cyan-400'}`} />
              </div>

              {/* Vitals */}
              <div>
                <p className={`text-xs font-bold text-primary-700 uppercase tracking-wider mb-3 ${FONT}`}>
                  <FontAwesomeIcon icon={faChartLine} className="mr-1.5 text-cyan-500" />
                  Fill Vitals Results..
                </p>
                <div className="grid grid-cols-5 gap-2">
                  {[
                    { key: 'temp',   label: 'Temp (°C)',   placeholder: '37.5' },
                    { key: 'weight', label: 'Weight (kg)', placeholder: '70' },
                    { key: 'bp',     label: 'BP (mmHg)',   placeholder: '120/80' },
                    { key: 'spo2',   label: 'SpO₂ (%)',    placeholder: '98' },
                    { key: 'rr',     label: 'RR (/min)',   placeholder: '18' },
                  ].map(v => (
                    <div key={v.key}>
                      <label className={`block text-[10px] text-gray-500 mb-1 ${FONT}`}>{v.label}</label>
                      <input type="text" value={vitals[v.key]}
                        onChange={e => !viewMode && updateVital(v.key, e.target.value)}
                        readOnly={viewMode}
                        placeholder={viewMode && !vitals[v.key] ? '—' : v.placeholder}
                        className={`w-full px-2 py-2 border rounded-lg text-xs text-center focus:outline-none ${FONT}
                          ${viewMode ? 'border-gray-100 bg-gray-50 text-gray-500 cursor-default' : 'border-gray-200 bg-gray-50 focus:ring-2 focus:ring-cyan-400'}`} />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ════ STEP 2: RISK FACTORS & HISTORY ════ */}
          {step === 2 && (
            <div className="p-6 space-y-6">

              {/* HIV Status */}
              <div className="border border-amber-200 rounded-xl p-4 bg-amber-50/50">
                <div className="flex items-center gap-2 mb-3">
                  <FontAwesomeIcon icon={faShieldAlt} className="text-amber-500" />
                  <span className={`text-sm font-bold text-amber-800 ${FONT}`}>
                    HIV Status <span className="font-normal text-amber-600 text-xs">(Confidential)</span>
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {HIV_OPTIONS.map(opt => (
                    <button key={opt}
                      onClick={() => { if (!viewMode) setHivStatus(prev => prev === opt ? '' : opt); }}
                      disabled={viewMode}
                      className={`px-4 py-1.5 rounded-lg border text-xs font-semibold transition-all ${FONT}
                        ${hivStatus === opt
                          ? 'border-amber-500 bg-amber-500 text-white shadow-sm' + (viewMode ? ' cursor-default opacity-90' : '')
                          : viewMode ? 'border-gray-200 text-gray-300 cursor-default' : 'border-amber-300 text-amber-700 hover:bg-amber-100'
                        }`}>
                      {opt}
                    </button>
                  ))}
                </div>
              </div>

              {/* TB Risk Factors */}
              <div>
                <div className="flex items-center gap-2 mb-3">
                  <FontAwesomeIcon icon={faLungs} className="text-teal-500" />
                  <span className={`text-xs font-bold text-primary-700 uppercase tracking-wider ${FONT}`}>TB Risk Factors</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {TB_RISK_FACTORS.map(factor => (
                    <button key={factor} onClick={() => toggleRisk(factor)} disabled={viewMode}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-all ${FONT}
                        ${tbRiskFactors.includes(factor)
                          ? 'border-teal-500 bg-teal-500 text-white shadow-sm' + (viewMode ? ' cursor-default opacity-90' : '')
                          : viewMode ? 'border-gray-200 text-gray-300 cursor-default bg-gray-50' : 'border-gray-300 text-gray-600 hover:border-teal-400 hover:bg-teal-50'
                        }`}>
                      {factor}
                    </button>
                  ))}
                </div>
              </div>

              {/* Medical History */}
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <FontAwesomeIcon icon={faLock} className="text-primary-400" />
                  <span className={`text-xs font-bold text-primary-700 uppercase tracking-wider ${FONT}`}>Medical History &amp; Notes</span>
                </div>
                <textarea value={medHistory} onChange={e => !viewMode && setMedHistory(e.target.value)} rows={4}
                  readOnly={viewMode}
                  placeholder={viewMode ? '(none recorded)' : 'Previous illnesses, surgeries, chronic conditions, medications, allergies...'}
                  className={`w-full px-4 py-3 border rounded-xl text-sm focus:outline-none resize-none ${FONT}
                    ${viewMode ? 'border-gray-100 bg-gray-50 text-gray-500 cursor-default' : 'border-gray-200 bg-gray-50 focus:ring-2 focus:ring-cyan-400'}`} />
              </div>
            </div>
          )}

          {/* ════ STEP 3: ASSIGN RADIOLOGIST ════ */}
          {step === 3 && (
            <div className="p-6 space-y-4">
              <div className="border border-amber-200 rounded-xl p-4 bg-amber-50/40">
                <div className="flex items-center gap-2">
                  <FontAwesomeIcon icon={faXRay} className="text-amber-500" />
                  <span className={`text-sm font-bold text-amber-800 uppercase tracking-wider ${FONT}`}>Radiologist</span>
                  <span className={`text-xs text-amber-600 ${FONT}`}>— select if radiology is needed</span>
                </div>
              </div>

              {loadingRads ? (
                <div className="flex justify-center py-10"><FontAwesomeIcon icon={faSpinner} className="animate-spin text-2xl text-primary-400" /></div>
              ) : radiologists.length === 0 ? (
                <div className={`text-center py-10 text-gray-400 text-sm ${FONT}`}>No radiologists available.</div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  {radiologists.map(rad => {
                    const rid = rad.id || rad._id;
                    const isSelected = selectedRad === rid;
                    return (
                      <button key={rid}
                        onClick={() => { if (!viewMode) setSelectedRad(prev => prev === rid ? null : rid); }}
                        disabled={viewMode}
                        className={`flex items-center gap-3 p-4 rounded-xl border-2 text-left transition-all
                          ${isSelected
                            ? 'border-amber-500 bg-amber-50 shadow-md' + (viewMode ? ' cursor-default' : '')
                            : viewMode ? 'border-gray-200 bg-gray-50 cursor-default opacity-60' : 'border-gray-200 hover:border-amber-300 hover:bg-amber-50/30'
                          }`}>
                        <div className={`w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 ${isSelected ? 'bg-amber-500' : 'bg-amber-400'}`}>
                          <FontAwesomeIcon icon={faMicroscope} className="text-white text-base" />
                        </div>
                        <div className="min-w-0">
                          <p className={`text-sm font-bold text-primary-800 truncate ${FONT}`}>{rad.name || `${rad.first_name || ''} ${rad.last_name || ''}`.trim()}</p>
                          <p className={`text-xs text-gray-500 ${FONT}`}>{rad.role || 'Radiologist'}</p>
                        </div>
                        {isSelected && <FontAwesomeIcon icon={faCheckCircle} className="text-amber-500 ml-auto flex-shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              )}
              {!selectedRad && <p className={`text-xs text-gray-400 text-center pt-1 ${FONT}`}>Select at least one staff member above</p>}
            </div>
          )}
        </div>

        {/* ── Footer ── */}
        <div className="flex items-center justify-between px-6 py-4 border-t bg-gray-50 flex-shrink-0">
          {viewMode ? (
            /* View mode footer: close + edit button */
            <>
              <div />
              <div className="flex items-center gap-3">
                <button onClick={onClose}
                  className={`px-4 py-2 rounded-lg text-xs font-semibold text-gray-500 hover:bg-gray-200 transition-all ${FONT}`}>
                  Close
                </button>
                <button
                  onClick={() => { setViewMode(false); setStep(1); }}
                  className={`flex items-center gap-2 px-5 py-2 bg-gradient-to-r from-amber-500 to-amber-400 text-white text-xs font-semibold rounded-lg hover:shadow-md transition-all ${FONT}`}>
                  <FontAwesomeIcon icon={faPen} className="text-[10px]" />
                  Edit Consultation
                </button>
              </div>
            </>
          ) : (
            /* Edit/New mode footer: back / cancel / next / save */
            <>
              <div>
                {step > 1 && (
                  <button onClick={() => setStep(s => s - 1)}
                    className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-primary-600 hover:bg-primary-100 transition-all ${FONT}`}>
                    <FontAwesomeIcon icon={faChevronLeft} className="text-[10px]" /> Back
                  </button>
                )}
              </div>
              <div className="flex items-center gap-3">
                <button onClick={onClose}
                  className={`px-4 py-2 rounded-lg text-xs font-semibold text-gray-500 hover:bg-gray-200 transition-all ${FONT}`}>
                  Cancel
                </button>
                {step < 3 ? (
                  <button onClick={() => setStep(s => s + 1)}
                    className={`flex items-center gap-2 px-5 py-2 bg-gradient-to-r from-cyan-600 to-cyan-500 text-white text-xs font-semibold rounded-lg hover:shadow-md transition-all ${FONT}`}>
                    {step === 1 ? 'Next: Risk Factors' : 'Next: Assign Radiologist'}
                    <FontAwesomeIcon icon={faChevronRight} className="text-[10px]" />
                  </button>
                ) : (
                  <button onClick={handleConfirm} disabled={saving}
                    className={`flex items-center gap-2 px-5 py-2 bg-gradient-to-r from-blue-600 to-blue-500 text-white text-xs font-semibold rounded-lg hover:shadow-md transition-all disabled:opacity-60 ${FONT}`}>
                    {saving ? <FontAwesomeIcon icon={faSpinner} className="animate-spin" /> : <FontAwesomeIcon icon={faUserCheck} />}
                    {saving ? 'Saving...' : hasExisting ? 'Update Consultation' : 'Confirm Assignment'}
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

const PendingPatientsModal = ({ onClose, onSelectPatient, refreshTrigger, t }) => {
  const toast      = useToast();
  const { token }  = useAuth();
  const [patients, setPatients]         = useState([]);
  const [loading, setLoading]           = useState(true);
  const [search, setSearch]             = useState('');
  const [consultPatient, setConsultPatient] = useState(null);
  const [now, setNow]                   = useState(Date.now());
  const fetchingRef                     = useRef(false);
  const autoRefreshRef                  = useRef(null);

  // Tick every second — keeps wait-time badges live
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1_000);
    return () => clearInterval(id);
  }, []);

  const fetchPending = async (silent = false) => {
    if (fetchingRef.current) return;          // prevent overlapping requests
    fetchingRef.current = true;
    if (!silent) setLoading(true);
    try {
      const base = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
      const res  = await fetch(`${base}/patients/my-pending`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (data.success) setPatients(data.patients || []);
    } catch { if (!silent) toast.error(t('failedToLoadPending')); }
    finally  { setLoading(false); fetchingRef.current = false; }
  };

  // Immediate fetch when refreshTrigger changes (new assignment happened)
  useEffect(() => { fetchPending(false); }, [refreshTrigger, token]);

  // Auto-refresh every 1 s — same cadence as the main dashboard
  useEffect(() => {
    autoRefreshRef.current = setInterval(() => fetchPending(true), 1_000);
    return () => clearInterval(autoRefreshRef.current);
  }, [token]);

  // Sort ascending by assigned_at (the moment the patient was assigned to
  // this doctor/nurse) — oldest assignment = highest priority.
  // Backend already sorts this way; enforce on client as safety net.
  const sorted = [...patients].sort((a, b) => {
    const ta = a.assigned_at ? new Date(a.assigned_at).getTime() : 0;
    const tb = b.assigned_at ? new Date(b.assigned_at).getTime() : 0;
    return ta - tb;
  });

  const filtered = sorted.filter(p =>
    p.name?.toLowerCase().includes(search.toLowerCase()) ||
    p.patient_id?.toLowerCase().includes(search.toLowerCase())
  );

  // Format how long a patient has been waiting since they were assigned
  // assignedAt = the exact moment they were assigned to this doctor/nurse
  const waitTime = (assignedAt) => {
    if (!assignedAt) return null;
    const diffMs = now - new Date(assignedAt).getTime();
    if (diffMs < 0) return null;
    const secs  = Math.floor(diffMs / 1_000);
    const mins  = Math.floor(secs  / 60);
    const hours = Math.floor(mins  / 60);
    const days  = Math.floor(hours / 24);
    if (days  > 0)  return { label: `${days}d ${hours % 24}h ${mins % 60}m`, urgent: true };
    if (hours > 0)  return { label: `${hours}h ${mins % 60}m`,               urgent: hours >= 2 };
    if (mins  > 0)  return { label: `${mins}m ${secs % 60}s`,                urgent: mins  >= 30 };
    return            { label: `${secs}s`,                                    urgent: false };
  };

  const FONT = "font-['Times_New_Roman',Times,serif]";

  return (
    <div className="fixed inset-0 flex items-center justify-center p-4 z-50 bg-slate-800/40 backdrop-blur-sm">
      <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden shadow-2xl animate-slide-up">

        {/* ── Header ── */}
        <div className="flex items-center justify-between px-6 py-4 border-b bg-amber-50 flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-100 flex items-center justify-center">
              <FontAwesomeIcon icon={faHourglassHalf} className="text-medical-urgent" />
            </div>
            <div>
              <h2 className={`text-lg font-bold text-primary-900 ${FONT}`}>{t('pendingPatients')}</h2>
              <p className={`text-xs text-primary-400 ${FONT}`}>
                {t('awaitingAnalysis')}
                {filtered.length > 0 && (
                  <span className="ml-2 px-1.5 py-0.5 bg-amber-200 text-amber-800 rounded-full text-[10px] font-bold">
                    {filtered.length} waiting ·
                  </span>
                )}
              </p>
            </div>
          </div>
          <button onClick={onClose}
            className="w-8 h-8 rounded-lg hover:bg-amber-100 flex items-center justify-center text-primary-400 hover:text-primary-700 transition-colors">
            <FontAwesomeIcon icon={faTimes} />
          </button>
        </div>

        {/* ── Search ── */}
        <div className="px-4 py-3 border-b flex-shrink-0">
          <div className="relative">
            <FontAwesomeIcon icon={faSearch} className="absolute left-3 top-1/2 -translate-y-1/2 text-primary-300 text-sm" />
            <input
              type="text" value={search} onChange={e => setSearch(e.target.value)}
              placeholder={t('searchPatients')}
              className={`w-full pl-9 pr-4 py-2.5 border border-primary-200 rounded-xl text-sm
                focus:outline-none focus:ring-2 focus:ring-amber-400 ${FONT}`} />
          </div>
        </div>

        {/* ── Column headers (only when list visible) ── */}
        {!loading && filtered.length > 0 && (
          <div className="grid grid-cols-[28px_1fr_80px_auto] gap-x-3 px-6 py-2 bg-primary-50 border-b border-primary-100 flex-shrink-0">
            <span className="text-[10px] font-bold uppercase tracking-widest text-primary-400">#</span>
            <span className="text-[10px] font-bold uppercase tracking-widest text-primary-400">Patient</span>
            <span className="text-[10px] font-bold uppercase tracking-widest text-primary-400 text-center">Waiting</span>
            <span className="text-[10px] font-bold uppercase tracking-widest text-primary-400 text-center">Actions</span>
          </div>
        )}

        {/* ── List ── */}
        <div className="flex-1 overflow-y-auto">
          {loading ? (
            <div className="flex justify-center py-12">
              <FontAwesomeIcon icon={faSpinner} className="animate-spin text-2xl text-primary-400" />
            </div>
          ) : filtered.length === 0 ? (
            <div className={`text-center py-12 text-primary-400 ${FONT}`}>{t('noPendingPatients')}</div>
          ) : (
            <div className="divide-y divide-primary-50">
              {filtered.map((p, i) => {
                const wait    = waitTime(p.assigned_at);
                const isFirst = i === 0;
                return (
                  <div
                    key={p.patient_id || i}
                    className={`grid grid-cols-[28px_1fr_80px_auto] gap-x-3 items-center px-6 py-3.5
                      hover:bg-amber-50/40 transition-colors ${isFirst ? 'bg-amber-50/60' : ''}`}
                  >
                    {/* Queue number */}
                    <div className={`w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-bold flex-shrink-0
                      ${i === 0 ? 'bg-amber-400 text-white'
                      : i === 1 ? 'bg-amber-200 text-amber-800'
                      :           'bg-primary-100 text-primary-500'}`}>
                      {i + 1}
                    </div>

                    {/* Patient info */}
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <p className={`font-semibold text-primary-800 text-sm truncate ${FONT}`}>{p.name}</p>
                        {isFirst && (
                          <span className="text-[9px] font-bold px-1.5 py-0.5 bg-amber-400 text-white rounded-full uppercase tracking-wide flex-shrink-0">
                            Next
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-mono text-primary-400">{p.patient_id}</p>
                      {p.assigned_at && (
                        <p className={`text-[10px] text-primary-300 mt-0.5 ${FONT}`}>
                           {new Date(p.assigned_at).toLocaleString('en-GB', {
                            day: '2-digit', month: 'short',
                            hour: '2-digit', minute: '2-digit', hour12: false,
                          })}
                        </p>
                      )}
                      {(p.assigned_radiologist_name || p.radiologist_name) && (
                        <div className="flex items-center gap-1 mt-1">
                          <div className="flex items-center gap-1 px-2 py-0.5 bg-amber-50 border border-amber-200 rounded-full">
                            <FontAwesomeIcon icon={faMicroscope} className="text-amber-500 text-[9px]" />
                            <span className={`text-[10px] font-semibold text-amber-700 ${FONT}`}>
                              {p.assigned_radiologist_name || p.radiologist_name}
                            </span>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Wait-time badge */}
                    <div className="flex justify-center flex-shrink-0">
                      {wait ? (
                        <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold ${FONT}
                          ${wait.urgent
                            ? 'bg-red-100 text-red-600 border border-red-200'
                            : 'bg-emerald-50 text-emerald-600 border border-emerald-200'}`}>
                          <FontAwesomeIcon icon={faClock} className="text-[9px]" />
                          {wait.label}
                        </span>
                      ) : (
                        <span className="text-[10px] text-primary-300">—</span>
                      )}
                    </div>

                    {/* Action buttons */}
                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      <button
                        onClick={() => setConsultPatient(p)}
                        className={`flex items-center gap-1 px-2.5 py-1.5 bg-gradient-to-r from-cyan-600 to-cyan-500
                          text-white text-[11px] font-semibold rounded-lg hover:shadow-md transition-all ${FONT}`}>
                        <FontAwesomeIcon icon={faStethoscope} className="text-[9px]" />
                        Consult
                      </button>
                      <button
                        onClick={() => { onSelectPatient(p.patient_id); onClose(); }}
                        className={`px-2.5 py-1.5 bg-gradient-to-r from-blue-600 to-blue-500
                          text-white text-[11px] font-semibold rounded-lg hover:shadow-glow transition-all ${FONT}`}>
                        {t('analyze')}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {consultPatient && (
        <ConsultationModal
          patient={consultPatient}
          onClose={() => setConsultPatient(null)}
          t={t}
        />
      )}
    </div>
  );
};

// ============================================
// FINISHED PATIENTS MODAL
// ============================================
const FinishedPatientsModal = ({ onClose, t }) => {
  const toast = useToast();
  const { token } = useAuth();
  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchFinished = async () => {
      setLoading(true);
      try {
        const base = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
        const res = await fetch(`${base}/patients/my-finished`, { headers: { Authorization: `Bearer ${token}` } });
        const data = await res.json().catch(() => ({}));
        if (data.success) setPatients(data.patients || []);
      } catch { toast.error(t('failedToLoadFinished')); }
      finally { setLoading(false); }
    };
    fetchFinished();
  }, [token]);

  return (
    <div className="fixed inset-0 flex items-center justify-center p-4 z-50 bg-slate-800/40 backdrop-blur-sm">
      <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[80vh] flex flex-col overflow-hidden shadow-2xl animate-slide-up">
        <div className="flex items-center justify-between px-6 py-4 border-b bg-emerald-50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-100 flex items-center justify-center">
              <FontAwesomeIcon icon={faCheckCircle} className="text-medical-low" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-primary-900 font-['Times_New_Roman',Times,serif]">{t('finishedPatients')}</h2>
              <p className="text-xs text-primary-400 font-['Times_New_Roman',Times,serif]">{t('analysesCompletedToday')}</p>
            </div>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-lg hover:bg-emerald-100 flex items-center justify-center text-primary-400 hover:text-primary-700 transition-colors">
            <FontAwesomeIcon icon={faTimes} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto">
          {loading ? (
            <div className="flex justify-center py-12"><FontAwesomeIcon icon={faSpinner} className="animate-spin text-2xl text-primary-400" /></div>
          ) : patients.length === 0 ? (
            <div className="text-center py-12 text-primary-400 font-['Times_New_Roman',Times,serif]">{t('noFinishedPatientsToday')}</div>
          ) : (
            <div className="divide-y divide-primary-50">
              {patients.map((p, i) => (
                <div key={i} className="flex items-center justify-between px-6 py-4 hover:bg-primary-50 transition-colors">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-emerald-100 flex items-center justify-center">
                      <FontAwesomeIcon icon={faCheckCircle} className="text-medical-low text-sm" />
                    </div>
                    <div>
                      <p className="font-semibold text-primary-800 text-sm font-['Times_New_Roman',Times,serif]">{p.name || p.patient_name}</p>
                      <p className="text-xs font-mono text-primary-400">{p.patient_id}</p>
                    </div>
                  </div>
                  <span className={`px-2.5 py-1 text-xs font-semibold rounded-full ${p.condition === 'TB Positive' ? 'bg-red-100 text-medical-critical' : 'bg-emerald-100 text-medical-low'} font-['Times_New_Roman',Times,serif]`}>
                    {p.condition || t('completed')}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// ============================================
// MONTHLY PATIENTS MODAL
// ============================================
const MonthlyPatientsModal = ({ historyData, onClose, onViewReport, t }) => {
  const now = new Date();
  const [selYear, setSelYear] = useState(now.getFullYear());
  const [selMonth, setSelMonth] = useState(now.getMonth());

  const isCurrentMonth = selYear === now.getFullYear() && selMonth === now.getMonth();

  const prevMonth = () => {
    if (selMonth === 0) { setSelMonth(11); setSelYear(y => y - 1); }
    else setSelMonth(m => m - 1);
  };
  const nextMonth = () => {
    if (isCurrentMonth) return;
    if (selMonth === 11) { setSelMonth(0); setSelYear(y => y + 1); }
    else setSelMonth(m => m + 1);
  };

  const displayDate = new Date(selYear, selMonth, 1);
  const inRange = historyData.filter(a => {
    const d = new Date(a.created_at);
    return d.getMonth() === selMonth && d.getFullYear() === selYear;
  });
  const tbCount = inRange.filter(a => a.condition === 'TB Positive').length;
  const detectionRate = inRange.length > 0 ? ((tbCount / inRange.length) * 100).toFixed(1) : '0';

  return (
    <div className="fixed inset-0 flex items-center justify-center p-4 z-50 bg-slate-800/40 backdrop-blur-sm">
      <div className="bg-white rounded-2xl w-full max-w-3xl max-h-[85vh] flex flex-col overflow-hidden shadow-2xl animate-slide-up">
        <div className="flex items-center justify-between px-6 py-4 border-b bg-primary-50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary-100 flex items-center justify-center">
              <FontAwesomeIcon icon={faCalendar} className="text-primary-600" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-primary-900 font-['Times_New_Roman',Times,serif]">{t('monthlyOverview')}</h2>
              <div className="flex items-center gap-1.5 mt-0.5">
                <button
                  onClick={prevMonth}
                  className="w-5 h-5 rounded-md bg-primary-200 hover:bg-primary-300 flex items-center justify-center text-primary-600 transition-colors"
                >
                  <FontAwesomeIcon icon={faChevronLeft} style={{ width: 8 }} />
                </button>
                <span className="text-xs font-semibold text-primary-600 w-28 text-center font-['Times_New_Roman',Times,serif]">
                  {displayDate.toLocaleString('default', { month: 'long', year: 'numeric' })}
                </span>
                <button
                  onClick={nextMonth}
                  disabled={isCurrentMonth}
                  className="w-5 h-5 rounded-md bg-primary-200 hover:bg-primary-300 flex items-center justify-center text-primary-600 transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                >
                  <FontAwesomeIcon icon={faChevronRight} style={{ width: 8 }} />
                </button>
              </div>
            </div>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-lg hover:bg-primary-100 flex items-center justify-center text-primary-400 hover:text-primary-700 transition-colors">
            <FontAwesomeIcon icon={faTimes} />
          </button>
        </div>
        <div className="p-5 border-b bg-primary-50">
          <div className="grid grid-cols-3 gap-3">
            <div className="bg-white rounded-xl p-4 text-center border border-primary-100">
              <p className="text-2xl font-bold text-primary-900 font-['Times_New_Roman',Times,serif]">{inRange.length}</p>
              <p className="text-xs text-primary-400 mt-1 font-['Times_New_Roman',Times,serif]">{t('totalAnalyses')}</p>
            </div>
            <div className="bg-white rounded-xl p-4 text-center border border-red-100">
              <p className="text-2xl font-bold text-medical-critical font-['Times_New_Roman',Times,serif]">{tbCount}</p>
              <p className="text-xs text-primary-400 mt-1 font-['Times_New_Roman',Times,serif]">{t('tbPositive')}</p>
            </div>
            <div className="bg-white rounded-xl p-4 text-center border border-primary-100">
              <p className="text-2xl font-bold text-medical-urgent font-['Times_New_Roman',Times,serif]">{detectionRate}%</p>
              <p className="text-xs text-primary-400 mt-1 font-['Times_New_Roman',Times,serif]">{t('detectionRate')}</p>
            </div>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto">
          {inRange.length === 0 ? (
            <div className="text-center py-12 text-primary-400 font-['Times_New_Roman',Times,serif]">{t('noAnalysesThisMonth')}</div>
          ) : (
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-primary-50 border-b">
                <tr>
                  {[t('date'), t('patient'), t('condition'), t('confidence'), ''].map(h => (
                    <th key={h} className="px-5 py-3 text-left text-xs font-bold text-primary-400 uppercase tracking-wider font-['Times_New_Roman',Times,serif]">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-primary-50">
                {inRange.map((item, idx) => (
                  <tr key={idx} className="hover:bg-primary-50/50 transition-colors">
                    <td className="px-5 py-3 text-xs text-primary-400 font-['Times_New_Roman',Times,serif]">{(() => { const d = new Date(item.created_at); return `${d.toLocaleDateString('en-US', { month: 'long', day: 'numeric' })} ${d.getFullYear()}`; })()}</td>
                    <td className="px-5 py-3">
                      <div className="font-semibold text-primary-800 font-['Times_New_Roman',Times,serif]">{item.patient_name}</div>
                      <div className="text-xs font-mono text-primary-400">{item.patient_id}</div>
                    </td>
                    <td className="px-5 py-3">
                      <span className={`px-2.5 py-1 text-xs font-semibold rounded-full ${item.condition === 'TB Positive' ? 'bg-red-100 text-medical-critical' : 'bg-emerald-100 text-medical-low'} font-['Times_New_Roman',Times,serif]`}>
                        {item.condition}
                      </span>
                    </td>
                    <td className="px-5 py-3 font-semibold text-primary-700 font-['Times_New_Roman',Times,serif]">{item.confidence ? `${parseFloat(item.confidence).toFixed(2)}%` : '—'}</td>
                    <td className="px-5 py-3">
                      <button onClick={() => onViewReport(item)} className="text-xs text-primary-500 hover:text-primary-700 hover:underline font-medium font-['Times_New_Roman',Times,serif]">
                        {t('view')} →
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};

// ============================================
// XRAY NOTIFICATION BELL
// Polls /api/notifications/xray-ready and shows
// a badge + dropdown for Doctor / Nurse roles.
// ============================================
const XRayNotificationBell = ({ token, userRole, onNewXray }) => {
  const [notifications, setNotifications]   = useState([]);
  const [unreadCount, setUnreadCount]       = useState(0);
  const [open, setOpen]                     = useState(false);
  const [loading, setLoading]               = useState(false);
  const [ringing, setRinging]               = useState(false);
  const [newIds, setNewIds]                 = useState(new Set());
  const dropdownRef                         = useRef(null);
  const prevCountRef                        = useRef(0);
  const prevIdsRef                          = useRef(new Set());
  const audioCtxRef                         = useRef(null);

  // Only relevant for doctor / nurse roles
  const isRelevantRole = ['doctor', 'nurse'].includes((userRole || '').toLowerCase());

  // Request browser notification permission on mount
  useEffect(() => {
    if (!isRelevantRole) return;
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }
  }, [isRelevantRole]);

  // Play a soft chime using Web Audio API (no external files needed)
  // Respects the 'tbai_sound_enabled' preference set in Settings
  const playChime = useCallback(() => {
    try {
      const soundEnabled = JSON.parse(localStorage.getItem('tbai_sound_enabled') ?? 'true');
      if (!soundEnabled) return;
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      audioCtxRef.current = ctx;
      const freqs = [523.25, 659.25, 783.99]; // C5, E5, G5
      freqs.forEach((freq, i) => {
        const osc  = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.type = 'sine';
        osc.frequency.value = freq;
        const start = ctx.currentTime + i * 0.18;
        gain.gain.setValueAtTime(0, start);
        gain.gain.linearRampToValueAtTime(0.18, start + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.5);
        osc.start(start);
        osc.stop(start + 0.55);
      });
    } catch { /* ignore if AudioContext blocked */ }
  }, []);

  // Fire a browser (OS-level) notification
  const fireBrowserNotif = useCallback((notif) => {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    try {
      const n = new Notification('🩻 New X-Ray Ready', {
        body: `${notif.patient_name} (${notif.patient_id}) — ${notif.xray_type || 'PA Chest'}`,
        icon: '/favicon.ico',
        tag: `xray-${notif.xray_id}`,
        requireInteraction: false,
      });
      setTimeout(() => n.close(), 6000);
    } catch { /* ignore */ }
  }, []);

  const fetchNotifications = useCallback(async (silent = false) => {
    if (!isRelevantRole || !token) return;
    if (!silent) setLoading(true);
    try {
      const base = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
      const res  = await fetch(`${base}/notifications/xray-ready`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (data.success) {
        const incoming = data.notifications || [];
        const newCount = data.count ?? incoming.length;

        // Replace list entirely — removes analyzed items automatically
        setNotifications(incoming.slice(0, 50));

        if (prevCountRef.current === -1) {
          // First load — set badge to current count, no alert
          setUnreadCount(newCount);
          prevIdsRef.current = new Set(incoming.map(n => n.xray_id));
        } else {
          // Find truly NEW notifications (IDs not seen before)
          const newlyArrived = incoming.filter(n => !prevIdsRef.current.has(n.xray_id));
          if (newlyArrived.length > 0) {
            // Update badge
            setUnreadCount(c => c + newlyArrived.length);
            // Highlight new items
            setNewIds(prev => new Set([...prev, ...newlyArrived.map(n => n.xray_id)]));
            // Ring bell animation
            setRinging(true);
            setTimeout(() => setRinging(false), 1200);
            // Play chime
            playChime();
            // Browser notification for each new X-ray
            newlyArrived.forEach(n => fireBrowserNotif(n));
            // Trigger parent page refresh so stats update immediately
            if (onNewXray) onNewXray();
          }
          if (newCount < prevCountRef.current) {
            // X-rays were analyzed/removed — shrink badge proportionally
            setUnreadCount(c => Math.max(0, c - (prevCountRef.current - newCount)));
          }
          // Update known IDs
          prevIdsRef.current = new Set(incoming.map(n => n.xray_id));
        }
        prevCountRef.current = newCount;
      }
    } catch { /* silently ignore network errors */ }
    finally { if (!silent) setLoading(false); }
  }, [token, isRelevantRole, playChime, fireBrowserNotif, onNewXray]);

  // Initialize
  useEffect(() => {
    if (!isRelevantRole) return;
    prevCountRef.current = -1; // sentinel for first load
    fetchNotifications(false);
  }, [isRelevantRole]);

  // Poll every 3 seconds (was 1s — chime+IDs makes 1s too chatty)
  useEffect(() => {
    if (!isRelevantRole) return;
    const interval = setInterval(() => fetchNotifications(true), 3000);
    return () => clearInterval(interval);
  }, [fetchNotifications, isRelevantRole]);

  // Immediate refresh when tab regains focus or becomes visible
  useEffect(() => {
    if (!isRelevantRole) return;
    const onFocus = () => fetchNotifications(true);
    const onVisible = () => { if (document.visibilityState === 'visible') fetchNotifications(true); };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [fetchNotifications, isRelevantRole]);

  // Close on outside click
  useEffect(() => {
    const handler = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    if (open) document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  const handleOpen = () => {
    setOpen(v => !v);
    if (!open) {
      // Mark as read when opening
      setUnreadCount(0);
      setNewIds(new Set());
    }
  };

  const clearAll = () => {
    setNotifications([]);
    setUnreadCount(0);
    setOpen(false);
  };

  if (!isRelevantRole) return null;

  const formatTime = (iso) => {
    if (!iso) return '';
    try {
      const d = new Date(iso);
      const now = new Date();
      const diff = Math.floor((now - d) / 1000);
      if (diff < 60)  return 'just now';
      if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
      if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
      return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
    } catch { return ''; }
  };

  const getPriorityColor = (priority) => {
    if (!priority) return 'bg-gray-100 text-gray-600';
    const p = priority.toLowerCase();
    if (p === 'critical' || p === 'urgent') return 'bg-red-100 text-red-700';
    if (p === 'high') return 'bg-amber-100 text-amber-700';
    return 'bg-blue-100 text-blue-700';
  };

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Bell Button */}
      <button
        onClick={handleOpen}
        className={`relative flex items-center justify-center w-9 h-9 rounded-xl transition-all duration-200 border ${
          ringing
            ? 'bg-red-50 border-red-400 text-red-600 shadow-lg ring-2 ring-red-400 ring-offset-1 animate-pulse'
            : open
            ? 'bg-cyan-50 border-cyan-200 text-cyan-600'
            : 'bg-white border-gray-200 text-gray-500 hover:bg-cyan-50 hover:border-cyan-200 hover:text-cyan-600'
        } shadow-sm`}
        title="X-Ray Notifications"
      >
        <FontAwesomeIcon
          icon={faBell}
          className={`text-sm ${ringing ? 'animate-bounce' : unreadCount > 0 ? 'animate-bounce' : ''}`}
          style={{ animationIterationCount: ringing ? 'infinite' : 2 }}
        />
        {unreadCount > 0 && (
          <span className={`absolute -top-1 -right-1 min-w-[18px] h-[18px] flex items-center justify-center bg-red-500 text-white text-[9px] font-black rounded-full px-1 shadow-sm border border-white ${ringing ? 'animate-ping' : 'animate-pulse'}`}>
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {/* Dropdown */}
      {open && (
        <AnimatePresence>
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.96 }}
            transition={{ duration: 0.15 }}
            className="absolute right-0 top-full mt-2 w-80 bg-white rounded-2xl shadow-2xl border border-gray-100 z-50 overflow-hidden"
            style={{ maxHeight: '420px', display: 'flex', flexDirection: 'column' }}
          >
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-3 bg-gradient-to-r from-cyan-600 to-blue-700 flex-shrink-0">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-white/20 flex items-center justify-center">
                  <FontAwesomeIcon icon={faXRay} className="text-white text-sm" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <p className="text-white font-bold text-xs">Notification X-Ray Ready</p>
                    {ringing && (
                      <span className="px-1.5 py-0.5 rounded-md bg-red-400 text-white text-[8px] font-black animate-pulse tracking-wide">NEW</span>
                    )}
                  </div>
                  <p className="text-white/70 text-[9px]">
                    {notifications.length === 0 ? 'No new uploads' : `${notifications.length} pending review`}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                {loading && <FontAwesomeIcon icon={faSpinner} className="animate-spin text-white/60 text-xs" />}
                {notifications.length > 0 && (
                  <button
                    onClick={clearAll}
                    className="text-white/70 hover:text-white text-[9px] font-semibold transition-colors"
                  >
                    Clear all
                  </button>
                )}
              </div>
            </div>

            {/* Notification List */}
            <div className="flex-1 overflow-y-auto">
              {notifications.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-10 text-center px-4">
                  <div className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center mb-3">
                    <FontAwesomeIcon icon={faBell} className="text-gray-300 text-xl" />
                  </div>
                  <p className="text-xs font-semibold text-gray-500">No pending X-rays</p>
                  <p className="text-[10px] text-gray-400 mt-1">
                    You'll be notified when a radiologist uploads an X-ray for your patients.
                  </p>
                </div>
              ) : (
                notifications.map((notif, idx) => (
                  <motion.div
                    key={notif.xray_id || idx}
                    initial={{ opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: idx * 0.04 }}
                    className={`flex items-start gap-3 px-4 py-3 border-b border-gray-50 hover:bg-cyan-50/40 transition-colors cursor-pointer group ${newIds.has(notif.xray_id) ? 'bg-cyan-50 border-l-2 border-l-cyan-500' : ''}`}
                  >
                    {/* Icon */}
                    <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center flex-shrink-0 shadow-sm mt-0.5">
                      <FontAwesomeIcon icon={faXRay} className="text-white text-sm" />
                    </div>

                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 mb-0.5">
                        <p className="text-xs font-bold text-gray-800 truncate">
                          {notif.patient_name}
                        </p>
                        <span className="px-1.5 py-0.5 rounded-md text-[8px] font-bold flex-shrink-0 bg-emerald-100 text-emerald-700">
                          UPLOADED
                        </span>
                      </div>
                      <p className="text-[10px] text-gray-500 font-mono mb-1">
                        {notif.patient_id}
                      </p>
                      <div className="flex items-center gap-1 flex-wrap">
                        <span className="text-[10px] text-cyan-600 font-medium flex items-center gap-1">
                          <FontAwesomeIcon icon={faMicroscope} className="text-[8px]" />
                          {notif.radiologist_name}
                        </span>
                        <span className="text-[9px] text-gray-300">·</span>
                        <span className="text-[10px] text-gray-400">
                          {notif.xray_type || 'PA Chest'}
                        </span>
                      </div>
                    </div>

                    {/* Time */}
                    <div className="flex flex-col items-end gap-1 flex-shrink-0">
                      <span className="text-[9px] text-gray-400 whitespace-nowrap">
                        {formatTime(notif.uploaded_at)}
                      </span>
                      <div className={`w-2 h-2 rounded-full ${newIds.has(notif.xray_id) ? 'bg-red-500 animate-ping' : 'bg-cyan-500 group-hover:bg-cyan-600'} transition-colors`} />
                    </div>
                  </motion.div>
                ))
              )}
            </div>

            {/* Footer */}
            {notifications.length > 0 && (
              <div className="flex-shrink-0 px-4 py-2.5 bg-gray-50 border-t border-gray-100">
                <p className="text-[9px] text-gray-400 text-center">
                  Go to <span className="font-semibold text-cyan-600">New Analysis</span> → search patient → select X-ray to analyze
                </p>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      )}
    </div>
  );
};

// ============================================
// MAIN DASHBOARD PAGE
// ============================================
// Resolves avatar URL — makes relative /profile/... paths absolute to Flask server
const resolveAvatar = (url) => {
  if (!url) return null;
  if (url.startsWith('http') || url.startsWith('blob') || url.startsWith('data')) return url;
  const origin = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/api\/?$/, '');
  return `${origin}${url}`;
};

const DashboardPage = () => {
  const toast = useToast();
  const navigate = useNavigate();
  const { user, logout, token, updateUser } = useAuth();
  const { t, language: lang, setLanguage } = useLanguage();
  const [showLangDropdown, setShowLangDropdown] = useState(false);

  const [activeMenu, setActiveMenu] = useState('dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const [patientInfo, setPatientInfo] = useState({ name: '', id: '', age: '', gender: '', clinicalNotes: '', insurance_type: '', insurance_number: '', email: '' });
  const [patientSearchId, setPatientSearchId] = useState('');
  const [patientSearching, setPatientSearching] = useState(false);
  const [patientSearchError, setPatientSearchError] = useState('');
  const [patientLoaded, setPatientLoaded] = useState(false);

  const [patientXrays, setPatientXrays] = useState([]);
  const [patientXraysLoading, setPatientXraysLoading] = useState(false);
  const [selectedXrayId, setSelectedXrayId] = useState(null);
  const [selectedXrayUrl, setSelectedXrayUrl] = useState(null);

  const [selectedFile, setSelectedFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [analyzing, setAnalyzing] = useState(false);
  const [analyzeProgress, setAnalyzeProgress] = useState(0);
  const [analysisResult, setAnalysisResult] = useState(null);
  const [aiRecommendation, setAiRecommendation] = useState(null);   // AI clinical rec from chatbot
  const [loadingAiRec, setLoadingAiRec] = useState(false);          // fetching AI rec

  const [historyData, setHistoryData] = useState([]);
  const [statistics, setStatistics] = useState({ totalTBPositive: 0, totalNormal: 0, totalAnalyses: 0, avgConfidence: 0 });
  const [statsLoading, setStatsLoading] = useState(true);
  const [myStats, setMyStats] = useState({ pending: 0, finished: 0, total: 0 });
  const [myStatsLoading, setMyStatsLoading] = useState(true);
  const [dbStats, setDbStats] = useState(null);
  const [dbStatsLoading, setDbStatsLoading] = useState(false);

  const [showReportModal, setShowReportModal] = useState(false);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [showPendingModal, setShowPendingModal] = useState(false);
  const [showFinishedModal, setShowFinishedModal] = useState(false);
  const [showMonthlyModal, setShowMonthlyModal] = useState(false);
  const [showRecentAnalyses, setShowRecentAnalyses] = useState(false);
  const [pendingRefreshKey, setPendingRefreshKey] = useState(0);

  const [chatOpen, setChatOpen] = useState(false);
  const [chatMinimized, setChatMinimized] = useState(false);

  const [autoRefresh, setAutoRefresh] = useState(true);
  const [lastRefreshed, setLastRefreshed] = useState(new Date());
  const autoRefreshIntervalRef = useRef(null);

  const [currentTime, setCurrentTime] = useState(new Date());
  useEffect(() => {
    const clockTimer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(clockTimer);
  }, []);

  const [historySearch, setHistorySearch] = useState('');
  const [historyFilter, setHistoryFilter] = useState('all');

  useEffect(() => { loadHistory(); loadMyStats(); }, []);
  useEffect(() => { if (activeMenu === 'statistics') fetchDbStats(); }, [activeMenu]);

  const computeStats = (analyses) => {
    const total = analyses.length;
    const tbPositive = analyses.filter(a => a.condition === 'TB Positive').length;
    const normal = analyses.filter(a => a.condition === 'Normal').length;
    const avgConf = total > 0 ? analyses.reduce((s, a) => s + (a.confidence || 0), 0) / total : 0;
    setStatistics({ totalTBPositive: tbPositive, totalNormal: normal, totalAnalyses: total, avgConfidence: avgConf });
  };

  const loadHistory = async (silent = false) => {
    if (!silent) setStatsLoading(true);
    try {
      const response = await analysisService.getAnalyses(50);
      const analyses = response.success ? (response.analyses || []) : [];
      setHistoryData(analyses);
      computeStats(analyses);
    } catch { computeStats([]); }
    finally { if (!silent) setStatsLoading(false); }
  };

  const loadMyStats = async (silent = false) => {
    if (!silent) setMyStatsLoading(true);
    try {
      const base = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
      const res = await fetch(`${base}/patients/my-stats`, { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json().catch(() => ({}));
      if (data.success && data.stats) setMyStats(data.stats);
    } catch { console.error('Failed to load my stats'); }
    finally { if (!silent) setMyStatsLoading(false); }
  };

  const fetchDbStats = async () => {
    setDbStatsLoading(true);
    try {
      const base = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
      const res = await fetch(`${base}/analysis/statistics`, { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json().catch(() => ({}));
      if (data.success && data.statistics) setDbStats(data.statistics);
    } catch { console.error('Failed to load db statistics'); }
    finally { setDbStatsLoading(false); }
  };

  const startAutoRefresh = useCallback(() => {
    if (autoRefreshIntervalRef.current) clearInterval(autoRefreshIntervalRef.current);
    if (autoRefresh) {
      autoRefreshIntervalRef.current = setInterval(async () => {
        await Promise.all([loadHistory(true), loadMyStats(true)]);
        setLastRefreshed(new Date());
      }, 1000);
    }
  }, [autoRefresh]);

  const toggleAutoRefresh = () => {
    setAutoRefresh(prev => !prev);
    toast.info(autoRefresh ? t('autoRefreshDisabled') : t('autoRefreshEnabled'));
  };

  const handleManualRefresh = async () => {
    await Promise.all([loadHistory(false), loadMyStats(false)]);
    setLastRefreshed(new Date());
    toast.success(t('dashboardRefreshed'));
  };

  useEffect(() => {
    startAutoRefresh();
    return () => { if (autoRefreshIntervalRef.current) clearInterval(autoRefreshIntervalRef.current); };
  }, [startAutoRefresh]);

  // Immediate refresh when window regains focus or tab becomes visible
  useEffect(() => {
    const onFocus = async () => {
      await Promise.all([loadHistory(true), loadMyStats(true)]);
      setLastRefreshed(new Date());
    };
    const onVisible = async () => {
      if (document.visibilityState === 'visible') {
        await Promise.all([loadHistory(true), loadMyStats(true)]);
        setLastRefreshed(new Date());
      }
    };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  const deleteAnalysis = async (analysisId) => {
    try {
      const response = await analysisService.deleteAnalysis(analysisId);
      if (response?.success !== false) {
        const updated = historyData.filter(i => i.analysis_id !== analysisId);
        setHistoryData(updated);
        computeStats(updated);
        toast.success(t('analysisDeleted'));
      } else { toast.error(t('deleteFailed')); }
    } catch { toast.error(t('deleteFailed')); }
  };

  const handleViewReportFromMonthly = async (analysis) => {
    const reportData = { analysis_id: analysis.analysis_id || '', condition: analysis.condition, confidence: analysis.confidence, triage_level: analysis.triage_level, recommendation: analysis.recommendation, processing_time: analysis.processing_time };
    const displayPatientId = analysis.patient_id_str || analysis.patient_id || '';
    const initialPatientData = {
      name: analysis.patient_name || '',
      id: displayPatientId,
      age: analysis.patient_age != null ? String(analysis.patient_age) : '',
      gender: analysis.patient_gender || '',
      clinicalNotes: analysis.clinical_notes || '',
      insurance_type: '',
      insurance_number: '',
      email: '',
    };
    setAnalysisResult(reportData);
    setPatientInfo(initialPatientData);
    setShowMonthlyModal(false);
    setShowReportModal(true);
    const lookupId = analysis.patient_id_str || (String(analysis.patient_id || '').match(/^PT-/) ? analysis.patient_id : null);
    if (lookupId) {
      try {
        const base = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
        const res = await fetch(`${base}/patients/lookup?patient_id=${encodeURIComponent(lookupId)}`, { headers: { Authorization: `Bearer ${token}` } });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.success && data.patient) {
          const p = data.patient;
          setPatientInfo({
            name: p.name || analysis.patient_name || '',
            id: p.patient_id || displayPatientId,
            age: p.age != null ? String(p.age) : (analysis.patient_age != null ? String(analysis.patient_age) : ''),
            gender: p.gender || analysis.patient_gender || '',
            clinicalNotes: p.medical_history || analysis.clinical_notes || '',
            insurance_type: p.insurance_type || '',
            insurance_number: p.insurance_number || '',
            email: p.email || '',
          });
        }
      } catch (err) { console.error('Failed to fetch patient details for report:', err); }
    }
  };

  const fetchPatientXrays = async (pid) => {
    setPatientXraysLoading(true);
    setPatientXrays([]);
    setSelectedXrayId(null);
    setSelectedXrayUrl(null);
    try {
      const base = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
      const res = await fetch(`${base}/doctor/patient-xrays/${encodeURIComponent(pid)}`, { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json().catch(() => ({}));
      if (data.success) {
        const xrays = data.xrays || [];
        setPatientXrays(xrays);
        if (xrays.length > 0) {
          toast.success(`${xrays.length} X-ray${xrays.length > 1 ? 's' : ''} ${t('found')}`);
          const pendingXray = xrays.find(x => x.status !== 'analyzed' && x.status !== 'completed');
          if (pendingXray) selectRadiologistXray(pendingXray, true);
        } else {
          toast.info(t('noXrayFound'));
        }
      }
    } catch (error) { console.error('Failed to fetch X-rays:', error); }
    finally { setPatientXraysLoading(false); }
  };

  const selectRadiologistXray = (xray, auto = false) => {
    const base = import.meta.env.VITE_API_URL?.replace('/api', '') || 'http://localhost:5000';
    const url = `${base}${xray.xray_url}`;
    setSelectedXrayId(xray.id);
    setSelectedXrayUrl(url);
    setImagePreview(url);
    setSelectedFile(null);
    if (auto) toast.success(t('autoSelected') + ' — ' + t('readyForAnalysis'));
  };

  const searchPatient = async (overrideId) => {
    const searchId = overrideId || patientSearchId.trim();
    if (!searchId) { setPatientSearchError(t('pleaseEnterPatientId')); return; }
    setPatientSearching(true);
    setPatientSearchError('');
    setPatientLoaded(false);
    setPatientXrays([]);
    setSelectedXrayId(null);
    setSelectedXrayUrl(null);
    setImagePreview(null);
    setSelectedFile(null);
    setAnalysisResult(null);
    try {
      const base = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
      const res = await fetch(`${base}/patients/lookup?patient_id=${encodeURIComponent(searchId)}`, { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success && data.patient) {
        const p = data.patient;
        setPatientInfo({ name: p.name || '', id: p.patient_id || searchId, age: p.age != null ? String(p.age) : '', gender: p.gender || '', clinicalNotes: p.medical_history || '', insurance_type: p.insurance_type || '', insurance_number: p.insurance_number || '', email: p.email || '' });
        setPatientLoaded(true);
        if (!overrideId) setPatientSearchId(p.patient_id || searchId);
        toast.success(`${t('patientFound')}: ${p.name}`);
        fetchPatientXrays(p.patient_id || searchId);
      } else {
        setPatientSearchError(data.message || t('patientNotFound'));
      }
    } catch { setPatientSearchError(t('connectionError')); }
    finally { setPatientSearching(false); }
  };

  const clearPatientSearch = () => {
    setPatientSearchId('');
    setPatientInfo({ name: '', id: '', age: '', gender: '', clinicalNotes: '', insurance_type: '', insurance_number: '', email: '' });
    setPatientLoaded(false);
    setPatientSearchError('');
    setPatientXrays([]);
    setSelectedXrayId(null);
    setSelectedXrayUrl(null);
    setImagePreview(null);
    setSelectedFile(null);
    setAnalysisResult(null);
  };

  const onDrop = useCallback((acceptedFiles) => {
    const file = acceptedFiles[0];
    if (!file) return;
    setSelectedFile(file);
    setSelectedXrayId(null);
    setSelectedXrayUrl(null);
    const reader = new FileReader();
    reader.onload = (e) => setImagePreview(e.target.result);
    reader.readAsDataURL(file);
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'image/*': ['.jpg', '.jpeg', '.png', '.bmp'] },
    maxFiles: 1,
    maxSize: 10 * 1024 * 1024,
  });

  const analyzeImage = async () => {
    if (!patientInfo.name || !patientInfo.id) { toast.error(t('pleaseSearchPatientFirst')); return; }
    if (!imagePreview && !selectedFile && !selectedXrayUrl) { toast.error(t('pleaseUploadXray')); return; }
    setAnalyzing(true);
    setAnalyzeProgress(0);
    setAnalysisResult(null);
    const startTime = Date.now();
    const progressInterval = setInterval(() => {
      setAnalyzeProgress(prev => Math.min(prev + Math.random() * 12, 85));
    }, 400);
    try {
      let data;
      if (selectedXrayId) {
        const base = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
        const res = await fetch(`${base}/doctor/analyze-xray/${selectedXrayId}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ patient_id: patientInfo.id, patient_name: patientInfo.name, clinical_notes: patientInfo.clinicalNotes }),
        });
        data = await res.json().catch(() => ({}));
        if (data.success) {
          const r = data.result || data.analysis || {};
          const pt = ((Date.now() - startTime) / 1000).toFixed(2) + 's';
          const xrayResult = { analysis_id: r.analysis_id || data.analysis_id || '', condition: r.condition || r.prediction || 'Unknown', confidence: typeof r.confidence === 'number' ? r.confidence : parseFloat(r.confidence_percent) || 0, triage_level: r.triage_level || '', recommendation: r.recommendation || '', risk_score: r.risk_score || 0, tb_probability: r.tb_probability || 0, normal_probability: r.normal_probability || 0, additional_findings: r.additional_findings || '', processing_time: r.processing_time || pt };
          setAnalysisResult(xrayResult);
          fetchAiRecommendation(xrayResult, patientInfo);
          toast.success(t('aiAnalysisCompleted'));
          setPatientXrays(prev => prev.map(x => x.id === selectedXrayId ? { ...x, status: 'analyzed' } : x));
          await Promise.all([loadHistory(true), loadMyStats(true)]);
          setPendingRefreshKey(k => k + 1);
          setShowReportModal(true);
        } else { toast.error(data.error || t('analysisFailed')); }
      } else if (selectedFile) {
        const formData = new FormData();
        formData.append('image', selectedFile);
        formData.append('patient_name', patientInfo.name);
        formData.append('patient_id', patientInfo.id);
        if (patientInfo.age) formData.append('age', patientInfo.age);
        if (patientInfo.gender) formData.append('gender', patientInfo.gender);
        if (patientInfo.clinicalNotes) formData.append('clinical_notes', patientInfo.clinicalNotes);
        const response = await analysisService.analyzeImage(formData, (p) => setUploadProgress(p));
        if (response.success) {
          const pt = ((Date.now() - startTime) / 1000).toFixed(2) + 's';
          const uploadResult = { ...response.analysis, analysis_id: response.analysis?.analysis_id || response.analysis_id || '', processing_time: response.analysis.processing_time || pt };
          setAnalysisResult(uploadResult);
          fetchAiRecommendation(uploadResult, patientInfo);
          toast.success(t('analysisCompletedSuccessfully'));
          await Promise.all([loadHistory(true), loadMyStats(true)]);
          setPendingRefreshKey(k => k + 1);
          setShowReportModal(true);
        } else { toast.error(response.error || t('analysisFailed')); }
      }
    } catch (error) { toast.error(error.error || t('analysisFailed')); }
    finally {
      clearInterval(progressInterval);
      setAnalyzeProgress(100);
      setTimeout(() => { setAnalyzing(false); setUploadProgress(0); setAnalyzeProgress(0); }, 300);
    }
  };

  // ── Fetch AI clinical recommendation after analysis ──────────────────────
  const fetchAiRecommendation = async (result, patient) => {
    if (!result || !token) return;
    setLoadingAiRec(true);
    setAiRecommendation(null);
    try {
      const base = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
      const res = await fetch(`${base}/chat/clinical-recommendation`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          analysis: {
            condition:            result.condition,
            confidence:           result.confidence,
            triage_level:         result.triage_level,
            risk_score:           result.risk_score,
            tb_probability:       result.tb_probability,
            normal_probability:   result.normal_probability,
            recommendation:       result.recommendation,
            additional_findings:  result.additional_findings,
            processing_time:      result.processing_time,
          },
          patient: {
            name:          patient?.name || '',
            age:           patient?.age || '',
            gender:        patient?.gender || '',
            hiv_status:    patient?.hiv_status || '',
            clinical_notes: patient?.clinicalNotes || '',
          },
          lang: lang || 'en',
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (data.success && data.recommendation) {
        setAiRecommendation({ text: data.recommendation, source: data.source || 'ai' });
      }
    } catch (err) {
      console.warn('AI recommendation fetch failed:', err);
    } finally {
      setLoadingAiRec(false);
    }
  };

  const resetAnalysis = () => {
    setActiveMenu('dashboard');
    setPatientInfo({ name: '', id: '', age: '', gender: '', clinicalNotes: '', insurance_type: '', insurance_number: '', email: '' });
    setSelectedFile(null);
    setImagePreview(null);
    setAnalysisResult(null);
    setAiRecommendation(null);
    setLoadingAiRec(false);
    setPatientLoaded(false);
    setPatientSearchId('');
    setPatientSearchError('');
    setPatientXrays([]);
    setSelectedXrayId(null);
    setSelectedXrayUrl(null);
    toast.success(t('resetComplete'));
  };

  const handleLogout = () => { 
    logout(); 
  };

  const menuItems = [
    { id: 'dashboard',    label: t('dashboard'),   icon: faTachometerAlt },
    { id: 'new-analysis', label: t('newAnalysis'), icon: faMicroscope },
    { id: 'history',      label: t('history'),     icon: faHistory },
    { id: 'statistics',   label: t('statistics'),  icon: faChartBar },
    { id: 'settings',     label: t('settings') || 'Settings', icon: faGear },
  ];

  const renderDashboard = () => (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between bg-white rounded-2xl px-5 py-3 shadow-soft border border-primary-100">
        <div className="flex items-center gap-2">
          <span className={`w-2 h-2 rounded-full ${autoRefresh ? 'bg-status-active animate-pulse-slow' : 'bg-gray-300'}`} />
          <span className="text-xs text-primary-400 font-medium font-['Times_New_Roman',Times,serif]">
            {autoRefresh ? `${t('live')} · ${t('updatesEvery1s')} · ${t('last')} ${lastRefreshed?.toLocaleTimeString?.('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }) ?? '—'}` : t('autoRefreshPaused')}
          </span>
        </div>
        <button onClick={handleManualRefresh} className="text-xs text-primary-500 hover:text-primary-700 font-semibold flex items-center gap-1.5 transition-colors font-['Times_New_Roman',Times,serif]">
          <FontAwesomeIcon icon={faRedo} className="text-xs" /> {t('refreshNow')}
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        <StatCard title={t('totalAnalyses')}   value={statsLoading ? '…' : statistics.totalAnalyses}             icon={faChartLine}   gradient="bg-gradient-to-br from-primary-600 to-primary-900"   change={`+${historyData.filter(a => new Date(a.created_at) >= new Date(Date.now() - 7*24*60*60*1000)).length} ${t('thisWeek')}`}                   changePositive t={t} />
        <StatCard title={t('tbPositive')}      value={statsLoading ? '…' : statistics.totalTBPositive}           icon={faVirus}       gradient="bg-gradient-to-br from-red-500 to-medical-critical"   change={`${statistics.totalAnalyses > 0 ? ((statistics.totalTBPositive/statistics.totalAnalyses)*100).toFixed(1) : 0}% ${t('detectionRate')}`} t={t} />
        <StatCard title={t('normalCases')}     value={statsLoading ? '…' : statistics.totalNormal}               icon={faCheckCircle} gradient="bg-gradient-to-br from-emerald-500 to-medical-low"    change={`${statistics.totalAnalyses > 0 ? ((statistics.totalNormal/statistics.totalAnalyses)*100).toFixed(1) : 0}% ${t('ofTotal')}`}                  changePositive t={t} />
        <StatCard title={t('avgConfidence')}   value={statsLoading ? '…' : `${parseFloat(statistics.avgConfidence).toFixed(2)}%`} icon={faPercentage}  gradient="bg-gradient-to-br from-purple-500 to-purple-700"   change={`${statistics.totalAnalyses > 0 ? (historyData.filter(a => (a.confidence||0) >= 80).length / statistics.totalAnalyses * 100).toFixed(1) : 0}% ${t('highConfidence')}`}              changePositive t={t} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
        <div className="lg:col-span-2 bg-white rounded-2xl shadow-soft border border-primary-100 overflow-hidden">
          <div className="px-5 py-4 border-b border-primary-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FontAwesomeIcon icon={faCalendar} className="text-primary-400" style={{ width: 14 }} />
              <h3 className="text-sm font-bold text-primary-800 font-['Times_New_Roman',Times,serif]">{t('todayPatients')}</h3>
            </div>
            <span className="text-xs font-mono font-bold tabular-nums text-slate-700 font-['Times_New_Roman',Times,serif]">
              {currentTime.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })}
              {' · '}
              {currentTime.toLocaleDateString('en-US', { month: 'long', day: 'numeric' })} {currentTime.getFullYear()}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-3 p-4">
            {[
              { label: t('pending'),  value: myStats.pending,  bg: 'bg-amber-50',   num: 'text-medical-urgent',   border: 'border-amber-200',   onClick: () => setShowPendingModal(true) },
              { label: t('finished'), value: myStats.finished, bg: 'bg-emerald-50', num: 'text-medical-low',      border: 'border-emerald-200', onClick: () => setShowFinishedModal(true) },
              { label: t('total'),    value: myStats.total,    bg: 'bg-purple-50',  num: 'text-purple-600',       border: 'border-purple-200',  onClick: () => setShowMonthlyModal(true) },
            ].map(({ label, value, bg, num, border, onClick }) => (
              <button key={label} onClick={onClick}
                className={`${bg} ${border} rounded-xl p-3 text-center border hover:shadow-soft hover:-translate-y-0.5 transition-all duration-200`}>
                <div className={`text-2xl font-bold ${num} font-['Times_New_Roman',Times,serif]`}>{myStatsLoading ? '…' : value}</div>
                <div className="text-xs text-primary-400 mt-1 font-medium font-['Times_New_Roman',Times,serif]">{label}</div>
              </button>
            ))}
          </div>
        </div>

        <div className="lg:col-span-3 bg-white rounded-2xl shadow-soft border border-primary-100 overflow-hidden">
          <div className="px-5 py-4 flex items-center justify-between cursor-pointer select-none"
            onClick={() => setShowRecentAnalyses(v => !v)}>
            <div className="flex items-center gap-2">
              <FontAwesomeIcon icon={faClock} className="text-primary-400" style={{ width: 14 }} />
              <h3 className="text-sm font-bold text-primary-800 font-['Times_New_Roman',Times,serif]">{t('recentAnalyses')}</h3>
            </div>
            <div className="flex items-center gap-3">
              {showRecentAnalyses && (
                <button onClick={e => { e.stopPropagation(); setActiveMenu('history'); }}
                  className="text-xs text-primary-500 hover:text-primary-700 font-semibold transition-colors font-['Times_New_Roman',Times,serif]">
                  {t('viewAll')} →
                </button>
              )}
              <FontAwesomeIcon
                icon={showRecentAnalyses ? faChevronUp : faChevronDown}
                className="text-primary-400 transition-transform"
                style={{ width: 12 }}
              />
            </div>
          </div>
          {showRecentAnalyses && (
            <div className="divide-y divide-primary-50 border-t border-primary-100">
              {historyData.slice(0, 5).map((item, idx) => (
                <div key={idx} className="px-5 py-3 hover:bg-primary-50/50 flex items-center justify-between transition-colors">
                  <div className="flex items-center gap-3">
                    <div className={`w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 ${item.condition === 'TB Positive' ? 'bg-red-100' : 'bg-emerald-100'}`}>
                      <FontAwesomeIcon icon={item.condition === 'TB Positive' ? faVirus : faCheckCircle}
                        className={item.condition === 'TB Positive' ? 'text-medical-critical' : 'text-medical-low'} style={{ width: 12 }} />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-primary-800 font-['Times_New_Roman',Times,serif]">{item.patient_name || t('unknown')}</p>
                      <p className="text-xs text-primary-400 font-['Times_New_Roman',Times,serif]">{new Date(item.created_at).toLocaleString('en-GB', { hour12: false })}</p>
                    </div>
                  </div>
                  <span className={`px-2.5 py-1 text-xs font-semibold rounded-full ${item.condition === 'TB Positive' ? 'bg-red-100 text-medical-critical' : 'bg-emerald-100 text-medical-low'} font-['Times_New_Roman',Times,serif]`}>
                    {item.confidence ? `${parseFloat(item.confidence).toFixed(2)}%` : ''} {item.condition}
                  </span>
                </div>
              ))}
              {historyData.length === 0 && (
                <div className="px-5 py-10 text-center text-primary-400">
                  <FontAwesomeIcon icon={faHistory} className="text-3xl mb-2 text-primary-200" />
                  <p className="text-sm font-['Times_New_Roman',Times,serif]">{t('noAnalysesYet')}</p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );

  const renderNewAnalysis = () => (
    <div className="space-y-5 animate-fade-in">
      <div className="bg-white rounded-2xl p-6 shadow-soft border border-primary-100">
        <div className="flex items-center gap-3 pb-4 mb-4 border-b border-primary-100">
          <div className="w-9 h-9 rounded-xl bg-primary-100 flex items-center justify-center">
            <FontAwesomeIcon icon={faSearch} className="text-primary-600" style={{ width: 14 }} />
          </div>
          <div>
            <h2 className="text-base font-bold text-primary-900 font-['Times_New_Roman',Times,serif]">{t('searchPatient')}</h2>
            <p className="text-xs text-primary-400 font-['Times_New_Roman',Times,serif]">{t('searchByPatientIdToLoadRecord')}</p>
          </div>
        </div>
        <div className="flex gap-3">
          <div className="relative flex-1">
            <FontAwesomeIcon icon={faIdBadge} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-primary-300" style={{ width: 14 }} />
            <input type="text" placeholder={t('searchPlaceholder')} value={patientSearchId}
              onChange={e => { setPatientSearchId(e.target.value); setPatientSearchError(''); }}
              onKeyDown={e => e.key === 'Enter' && searchPatient()}
              className="w-full pl-10 pr-4 py-3 border border-primary-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all font-['Times_New_Roman',Times,serif]" />
          </div>
          <button onClick={() => searchPatient()} disabled={patientSearching}
            className="px-6 py-3 bg-gradient-to-r from-blue-600 to-blue-500 text-white rounded-xl font-semibold text-sm disabled:opacity-50 hover:shadow-glow transition-all flex items-center gap-2 font-['Times_New_Roman',Times,serif]">
            {patientSearching ? <><FontAwesomeIcon icon={faSpinner} className="animate-spin" /> {t('searching')}</> : <><FontAwesomeIcon icon={faSearch} style={{ width: 13 }} /> {t('search')}</>}
          </button>
          {patientLoaded && (
            <button onClick={clearPatientSearch} className="px-4 py-3 bg-primary-50 text-primary-600 border border-primary-200 rounded-xl font-semibold text-sm hover:bg-primary-100 transition-all font-['Times_New_Roman',Times,serif]">
              <FontAwesomeIcon icon={faTimes} className="mr-1" /> {t('clear')}
            </button>
          )}
        </div>
        {patientSearchError && (
          <p className="mt-3 text-sm text-medical-critical flex items-center gap-2 animate-shake font-['Times_New_Roman',Times,serif]">
            <FontAwesomeIcon icon={faExclamationCircle} style={{ width: 13 }} /> {patientSearchError}
          </p>
        )}
      </div>

      {patientLoaded && (
        <>
          <div className="bg-white rounded-2xl p-6 shadow-soft border border-primary-100 animate-slide-up">
            <div className="flex items-center gap-3 pb-4 mb-4 border-b border-primary-100">
              <div className="w-9 h-9 rounded-xl bg-primary-100 flex items-center justify-center">
                <FontAwesomeIcon icon={faUserMd} className="text-primary-600" style={{ width: 14 }} />
              </div>
              <div>
                <h2 className="text-base font-bold text-primary-900 font-['Times_New_Roman',Times,serif]">{t('patientInfo')}</h2>
                <p className="text-xs text-primary-400 font-['Times_New_Roman',Times,serif]">{t('loadedFromHospitalRecords')}</p>
              </div>
              <span className="ml-auto px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-medical-low flex items-center gap-1.5 font-['Times_New_Roman',Times,serif]">
                <FontAwesomeIcon icon={faCheckCircle} style={{ width: 11 }} /> {t('verified')}
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[
                { label: t('fullName'), icon: faUser, value: patientInfo.name || '—' },
                { label: t('patientId'), icon: faIdBadge, value: patientInfo.id || '—', mono: true },
                { label: t('age'), icon: faBirthdayCake, value: patientInfo.age ? `${patientInfo.age} ${t('years')}` : '—' },
                { label: t('gender'), icon: faVenusMars, value: patientInfo.gender || '—' },
                ...(patientInfo.insurance_type ? [{
                  label: 'Medical Insurance',
                  icon: faShield,
                  value: (() => {
                    if (patientInfo.insurance_type === 'none') return 'No Insurance';
                    const typeLabel = { rama: 'RAMA', mmi: 'MMI', rssb: 'RSSB', mutuelle: 'Mutuelle de Santé', private: 'Private Insurance' }[patientInfo.insurance_type] || patientInfo.insurance_type;
                    return patientInfo.insurance_number ? `${typeLabel} — ${patientInfo.insurance_number}` : typeLabel;
                  })(),
                }] : []),
              ].map(({ label, icon, value, mono }) => (
                <div key={label} className="flex items-start gap-3 p-3 bg-primary-50 rounded-xl">
                  <div className="w-7 h-7 rounded-lg bg-primary-100 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <FontAwesomeIcon icon={icon} className="text-primary-500" style={{ width: 11 }} />
                  </div>
                  <div>
                    <p className="text-[10px] font-bold text-primary-400 uppercase tracking-wider font-['Times_New_Roman',Times,serif]">{label}</p>
                    <p className={`text-sm font-semibold text-primary-800 mt-0.5 ${mono ? 'font-mono' : 'font-[\'Times_New_Roman\',Times,serif]'}`}>{value}</p>
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-4">
              <label className="text-xs font-bold text-primary-400 uppercase tracking-wider font-['Times_New_Roman',Times,serif]">{t('clinicalNotes')}</label>
              {(() => {
                let parsed = null;
                try { parsed = JSON.parse(patientInfo.clinicalNotes); } catch { parsed = null; }
                if (parsed && typeof parsed === 'object') {
                  const symptoms = Array.isArray(parsed.tb_symptoms)
                    ? parsed.tb_symptoms.map(s => s.replace(/_/g, ' ')).join(', ')
                    : null;
                  const vitals = parsed.vitals || {};
                  const vitalParts = [
                    vitals.temp   && `Temp: ${vitals.temp}°C`,
                    vitals.bp     && `BP: ${vitals.bp}`,
                    vitals.spo2   && `SpO₂: ${vitals.spo2}%`,
                    vitals.rr     && `RR: ${vitals.rr}`,
                    vitals.weight && `Weight: ${vitals.weight} kg`,
                  ].filter(Boolean);
                  const rows = [
                    symptoms                 && { label: 'Symptoms',      value: symptoms },
                    parsed.symptom_duration  && { label: 'Duration',      value: parsed.symptom_duration },
                    parsed.tb_risk_level     && { label: 'TB Risk Level', value: parsed.tb_risk_level },
                    vitalParts.length        && { label: 'Vitals',        value: vitalParts.join('  ·  ') },
                    parsed.symptom_notes     && { label: 'Notes',         value: parsed.symptom_notes },
                    parsed.free_text_history && { label: 'History',       value: parsed.free_text_history },
                  ].filter(Boolean);
                  return (
                    <div className="w-full px-4 py-3 border border-primary-200 rounded-xl mt-2 bg-primary-50 space-y-2">
                      {rows.map(({ label, value }) => (
                        <div key={label} className="flex gap-2 text-sm font-['Times_New_Roman',Times,serif]">
                          <span className="text-primary-400 font-semibold min-w-[100px] flex-shrink-0">{label}:</span>
                          <span className="text-primary-800 leading-relaxed capitalize">{value}</span>
                        </div>
                      ))}
                    </div>
                  );
                }
                return (
                  <textarea name="clinicalNotes" rows="3" value={patientInfo.clinicalNotes}
                    onChange={(e) => setPatientInfo(p => ({ ...p, clinicalNotes: e.target.value }))}
                    placeholder={t('addClinicalNotes')}
                    className="w-full px-4 py-3 border border-primary-200 rounded-xl mt-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent resize-none transition-all font-['Times_New_Roman',Times,serif]" />
                );
              })()}
            </div>
          </div>

          {(patientXraysLoading || patientXrays.length > 0) && (
            <div className="bg-white rounded-2xl p-6 shadow-soft border border-primary-100 animate-slide-up">
              <div className="flex items-center gap-3 pb-4 mb-4 border-b border-primary-100">
                <div className="w-9 h-9 rounded-xl bg-cyan-100 flex items-center justify-center">
                  <FontAwesomeIcon icon={faXRay} className="text-cyan-600" style={{ width: 14 }} />
                </div>
                <div>
                  <h2 className="text-base font-bold text-primary-900 font-['Times_New_Roman',Times,serif]">{t('radiologyXrays')}</h2>
                  <p className="text-xs text-primary-400 font-['Times_New_Roman',Times,serif]">{t('selectXrayFromRadiologySystem')}</p>
                </div>
              </div>
              {patientXraysLoading ? (
                <div className="flex justify-center py-8">
                  <FontAwesomeIcon icon={faSpinner} className="animate-spin text-2xl text-primary-400" />
                </div>
              ) : (
                <div className="flex flex-wrap gap-3">
                  {patientXrays.map((xray) => {
                    const isSelected = selectedXrayId === xray.id;
                    const isAnalyzed = xray.status === 'analyzed' || xray.status === 'completed';
                    const baseUrl = import.meta.env.VITE_API_URL?.replace('/api', '') || 'http://localhost:5000';
                    return (
                      <div key={xray.id} onClick={() => !isAnalyzed && selectRadiologistXray(xray)}
                        style={{ width: 120 }}
                        className={`relative rounded-xl overflow-hidden transition-all cursor-pointer border-2 ${isSelected ? 'border-primary-500 shadow-glow' : isAnalyzed ? 'border-primary-100 opacity-60' : 'border-primary-200 hover:border-primary-400 hover:shadow-soft'}`}>
                        <img src={`${baseUrl}${xray.xray_url}`} alt="X-Ray" className="w-full h-28 object-cover" />
                        <div className="px-2 py-1.5 text-center text-xs font-semibold truncate bg-white text-primary-700 font-['Times_New_Roman',Times,serif]">{xray.xray_type || t('chestXray')}</div>
                        {isAnalyzed && (
                          <div className="absolute inset-0 bg-slate-700/50 flex items-center justify-center">
                            <span className="text-white text-xs font-bold font-['Times_New_Roman',Times,serif]">{t('analyzed')}</span>
                          </div>
                        )}
                        {isSelected && !isAnalyzed && (
                          <div className="absolute top-1.5 right-1.5 w-5 h-5 bg-primary-500 rounded-full flex items-center justify-center">
                            <FontAwesomeIcon icon={faCheck} className="text-white text-xs" />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          <div className="bg-white rounded-2xl p-6 shadow-soft border border-primary-100 animate-slide-up">
            <div className="flex items-center gap-3 pb-4 mb-4 border-b border-primary-100">
              <div className="w-9 h-9 rounded-xl bg-emerald-100 flex items-center justify-center">
                <FontAwesomeIcon icon={faCloudUploadAlt} className="text-medical-low" style={{ width: 14 }} />
              </div>
              <div>
                <h2 className="text-base font-bold text-primary-900 font-['Times_New_Roman',Times,serif]">{t('uploadXray')}</h2>
                <p className="text-xs text-primary-400 font-['Times_New_Roman',Times,serif]">{t('uploadChestXrayOrSelectFromRadiology')}</p>
              </div>
            </div>

            {!imagePreview ? (
              <div {...getRootProps()} className={`rounded-2xl p-10 text-center cursor-pointer transition-all border-2 border-dashed ${isDragActive ? 'border-primary-500 bg-primary-50' : 'border-primary-200 hover:border-primary-400 hover:bg-primary-50/50'}`}>
                <input {...getInputProps()} />
                <div className="w-14 h-14 rounded-2xl bg-primary-100 flex items-center justify-center mx-auto mb-4">
                  <FontAwesomeIcon icon={faFileMedicalAlt} className="text-primary-500 text-2xl" />
                </div>
                <p className="text-sm font-semibold text-primary-700 font-['Times_New_Roman',Times,serif]">{t('dragDrop')}</p>
                <p className="text-xs text-primary-400 mt-1.5 font-['Times_New_Roman',Times,serif]">JPG, PNG, BMP · {t('maxFileSize')}</p>
              </div>
            ) : (
              <div>
                <div className="rounded-2xl overflow-hidden border-2 border-primary-400 shadow-soft">
                  <img src={imagePreview} alt="X-Ray Preview" className="w-full h-auto max-h-80 object-contain bg-slate-700" />
                </div>
                {selectedXrayId && (
                  <div className="mt-3 flex justify-between items-center">
                    <span className="text-xs text-primary-500 flex items-center gap-1.5 font-['Times_New_Roman',Times,serif]">
                      <FontAwesomeIcon icon={faCheckCircle} className="text-medical-low" style={{ width: 12 }} /> {t('usingXrayFromRadiologySystem')}
                    </span>
                    <button onClick={() => { setSelectedXrayId(null); setSelectedXrayUrl(null); setImagePreview(null); setSelectedFile(null); }}
                      className="text-xs text-medical-critical hover:underline font-medium font-['Times_New_Roman',Times,serif]">
                      <FontAwesomeIcon icon={faTimes} className="mr-1" /> {t('clear')}
                    </button>
                  </div>
                )}
              </div>
            )}

            {imagePreview && !analyzing && !analysisResult && (
              <button onClick={analyzeImage}
                className="mt-5 w-full py-4 bg-gradient-to-r from-blue-600 to-blue-500 text-white rounded-xl font-bold text-sm hover:shadow-glow transition-all flex items-center justify-center gap-2.5 hover:-translate-y-0.5 font-['Times_New_Roman',Times,serif]">
                <FontAwesomeIcon icon={faMicroscope} />
                {t('analyzeImage')}
              </button>
            )}

            {analyzing && (
              <div className="mt-5 p-5 bg-primary-50 rounded-2xl border border-primary-100">
                <div className="flex items-center gap-3 mb-3">
                  <FontAwesomeIcon icon={faSpinner} className="animate-spin text-primary-600" />
                  <span className="text-sm font-semibold text-primary-700 font-['Times_New_Roman',Times,serif]">{t('processing')}</span>
                  <span className="ml-auto text-sm font-bold text-primary-600 font-['Times_New_Roman',Times,serif]">{Math.round(analyzeProgress)}%</span>
                </div>
                <div className="w-full bg-primary-200 rounded-full h-2.5">
                  <div className="h-2.5 rounded-full bg-gradient-to-r from-[#0d9488] to-teal-400 transition-all duration-300" style={{ width: `${analyzeProgress}%` }} />
                </div>
              </div>
            )}

            {analysisResult && (
              <div className="mt-5">
                <AnalysisResultCard analysisResult={analysisResult} patientInfo={patientInfo} onViewReport={() => setShowReportModal(true)} t={t} aiRecommendation={aiRecommendation} loadingAiRec={loadingAiRec} />
              </div>
            )}

            <button onClick={resetAnalysis}
              className="mt-4 w-full py-3 bg-primary-50 text-primary-600 border border-primary-200 rounded-xl font-semibold text-sm hover:bg-primary-100 transition-all flex items-center justify-center gap-2 font-['Times_New_Roman',Times,serif]">
              <FontAwesomeIcon icon={faRedo} style={{ width: 13 }} /> {t('startNew')}
            </button>
          </div>
        </>
      )}
    </div>
  );

  const renderHistory = () => {
    const filtered = historyData.filter(item => {
      const matchSearch = !historySearch || item.patient_name?.toLowerCase().includes(historySearch.toLowerCase()) || item.patient_id?.toLowerCase().includes(historySearch.toLowerCase());
      const matchFilter = historyFilter === 'all' || (historyFilter === 'tb' && item.condition === 'TB Positive') || (historyFilter === 'normal' && item.condition === 'Normal');
      return matchSearch && matchFilter;
    });

    return (
      <div className="animate-fade-in">
        <div className="bg-white rounded-2xl shadow-soft border border-primary-100 overflow-hidden">
          <div className="px-6 py-4 border-b border-primary-100 bg-primary-50 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-primary-100 flex items-center justify-center">
                <FontAwesomeIcon icon={faHistory} className="text-primary-600" style={{ width: 14 }} />
              </div>
              <div>
                <h2 className="text-base font-bold text-primary-900 font-['Times_New_Roman',Times,serif]">{t('analysisHistory')}</h2>
                <p className="text-xs text-primary-400 font-['Times_New_Roman',Times,serif]">{historyData.length} {t('totalRecords')}</p>
              </div>
            </div>
            <button onClick={() => setShowHistoryModal(true)} className="text-sm text-primary-500 hover:text-primary-700 font-semibold transition-colors font-['Times_New_Roman',Times,serif]">
              {t('Full History')}
            </button>
          </div>

          <div className="px-6 py-3 border-b border-primary-100 flex gap-3 flex-wrap items-center">
            <div className="relative flex-1 min-w-48">
              <FontAwesomeIcon icon={faSearch} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-primary-300" style={{ width: 13 }} />
              <input type="text" placeholder={t('searchPatients')} value={historySearch} onChange={e => setHistorySearch(e.target.value)}
                className="w-full pl-9 pr-4 py-2 border border-primary-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 transition-all font-['Times_New_Roman',Times,serif]" />
            </div>
            <div className="flex gap-2">
              {[['all', t('all')], ['tb', t('tbPositive')], ['normal', t('normal')]].map(([val, label]) => (
                <button key={val} onClick={() => setHistoryFilter(val)}
                  className={`px-3 py-2 rounded-xl text-xs font-semibold transition-all ${historyFilter === val ? 'bg-gradient-to-r from-blue-600 to-blue-500 text-white' : 'bg-primary-50 text-primary-600 border border-primary-200 hover:bg-primary-100'} font-['Times_New_Roman',Times,serif]`}>
                  {label}
                </button>
              ))}
            </div>
            {(historySearch || historyFilter !== 'all') && (
              <button onClick={() => { setHistorySearch(''); setHistoryFilter('all'); }}
                className="text-xs text-primary-400 hover:text-primary-600 font-medium transition-colors font-['Times_New_Roman',Times,serif]">
                {t('clearFilters')}
              </button>
            )}
            <span className="text-xs text-primary-400 ml-auto font-['Times_New_Roman',Times,serif]">
              {t('showingRecords')} {filtered.length} {t('of')} {historyData.length} {t('records')}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-primary-50 border-b border-primary-100">
                <tr>
                  {[t('date'), t('patient'), t('condition'), t('confidence'), t('status')].map(h => (
                    <th key={h} className="px-5 py-3 text-left text-xs font-bold text-primary-400 uppercase tracking-wider font-['Times_New_Roman',Times,serif]">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-primary-50">
                {filtered.slice(0, 10).map((item, idx) => (
                  <tr key={idx} className="hover:bg-primary-50/50 transition-colors">
                    <td className="px-5 py-3.5 text-xs text-primary-400 font-['Times_New_Roman',Times,serif]">{new Date(item.created_at).toLocaleString('en-GB', { hour12: false })}</td>
                    <td className="px-5 py-3.5">
                      <div className="font-semibold text-primary-800 text-sm font-['Times_New_Roman',Times,serif]">{item.patient_name || '—'}</div>
                      <div className="text-xs font-mono text-primary-400">{item.patient_id}</div>
                    </td>
                    <td className="px-5 py-3.5">
                      <span className={`px-2.5 py-1 text-xs font-semibold rounded-full ${item.condition === 'TB Positive' ? 'bg-red-100 text-medical-critical' : 'bg-emerald-100 text-medical-low'} font-['Times_New_Roman',Times,serif]`}>
                        {item.condition}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 font-semibold text-primary-700 text-sm font-['Times_New_Roman',Times,serif]">{item.confidence ? `${parseFloat(item.confidence).toFixed(2)}%` : '—'}</td>
                    <td className="px-5 py-3.5">
                      <span className="px-2.5 py-1 text-xs font-semibold rounded-full capitalize bg-primary-100 text-primary-600 font-['Times_New_Roman',Times,serif]">
                        {item.status || 'completed'}
                      </span>
                    </td>
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-5 py-16 text-center text-primary-400">
                      <FontAwesomeIcon icon={faHistory} className="text-4xl mb-3 text-primary-200" />
                      <p className="text-sm font-['Times_New_Roman',Times,serif]">{t('noData')}</p>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  };

  const renderStatistics = () => {
    const totalAnalyses  = dbStats?.totalAnalyses  ?? statistics.totalAnalyses;
    const totalTBPos     = dbStats?.totalTBPositive ?? statistics.totalTBPositive;
    const totalNormal    = dbStats?.totalNormal     ?? statistics.totalNormal;
    const avgConf        = dbStats?.avgConfidence   ?? statistics.avgConfidence;
    const tbRate         = totalAnalyses > 0 ? (totalTBPos  / totalAnalyses) * 100 : 0;
    const normalRate     = totalAnalyses > 0 ? (totalNormal / totalAnalyses) * 100 : 0;

    const DEFAULT_AGE_GROUPS = ['0-14', '15-24', '25-34', '35-44', '45-54', '55-64', '65+'];
    const agd            = dbStats?.age_group_data;
    const ageGroups      = agd?.age_groups ?? DEFAULT_AGE_GROUPS;
    const femaleData     = agd?.female     ?? Array(DEFAULT_AGE_GROUPS.length).fill(0);
    const maleData       = agd?.male       ?? Array(DEFAULT_AGE_GROUPS.length).fill(0);
    const bothData       = agd?.both       ?? Array(DEFAULT_AGE_GROUPS.length).fill(0);
    const totalWithAge   = agd?.total_with_age ?? 0;
    const hasAgeData     = totalWithAge > 0;
    const maxAgeVal      = Math.max(...femaleData, ...maleData, ...bothData, 1);
    const chartMax       = Math.ceil(maxAgeVal / 50) * 50 || 50;
    const yStep          = chartMax <= 100 ? 25 : chartMax <= 300 ? 50 : chartMax <= 600 ? 100 : 200;
    const yTicks         = [];
    for (let v = 0; v <= chartMax; v += yStep) yTicks.push(v);

    return (
      <div className="space-y-6 animate-fade-in">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          <StatCard title={t('totalAnalyses')} value={dbStatsLoading ? '…' : totalAnalyses}                        icon={faChartLine}   gradient="bg-gradient-to-br from-primary-600 to-primary-900" t={t} />
          <StatCard title={t('tbPositive')}    value={dbStatsLoading ? '…' : totalTBPos}                           icon={faVirus}       gradient="bg-gradient-to-br from-red-500 to-medical-critical" t={t} />
          <StatCard title={t('normal')}         value={dbStatsLoading ? '…' : totalNormal}                          icon={faCheckCircle} gradient="bg-gradient-to-br from-emerald-500 to-medical-low" t={t} />
          <StatCard title={t('avgConfidence')} value={dbStatsLoading ? '…' : `${parseFloat(avgConf).toFixed(2)}%`} icon={faPercentage}  gradient="bg-gradient-to-br from-purple-500 to-purple-700" t={t} />
        </div>

        <div className="bg-white rounded-2xl p-6 shadow-soft border border-primary-100">
          <div className="flex items-start justify-between mb-1">
            <h3 className="text-sm font-bold text-primary-800 flex items-center gap-2 font-['Times_New_Roman',Times,serif]">
              <FontAwesomeIcon icon={faChartBar} className="text-primary-400" style={{ width: 14 }} />
              {t('detectionRateOverview')}
            </h3>
            <span className="text-[10px] text-primary-300 font-medium bg-primary-50 px-2 py-1 rounded-lg flex items-center gap-1 font-['Times_New_Roman',Times,serif]">
              <span className={`w-1.5 h-1.5 rounded-full ${dbStatsLoading ? 'bg-amber-400 animate-pulse' : 'bg-emerald-400'}`} />
              {dbStatsLoading ? t('loading') : `${totalAnalyses} ${t('totalAnalyses')}`}
            </span>
          </div>
          <p className="text-xs text-primary-400 mb-5 font-['Times_New_Roman',Times,serif]">{t('tbVsNormalAcrossSystem')}</p>
          {dbStatsLoading ? (
            <div className="flex justify-center py-8">
              <FontAwesomeIcon icon={faSpinner} className="animate-spin text-2xl text-primary-300" />
            </div>
          ) : (
            <div className="space-y-5">
              {[
                { label: t('tbPositiveRate'), rate: tbRate,    color: 'bg-gradient-to-r from-red-500 to-medical-critical', textColor: 'text-medical-critical', bg: 'bg-red-50',     count: totalTBPos },
                { label: t('normalRate'),      rate: normalRate, color: 'bg-gradient-to-r from-emerald-500 to-medical-low',  textColor: 'text-medical-low',       bg: 'bg-emerald-50', count: totalNormal },
              ].map(({ label, rate, color, textColor, bg, count }) => (
                <div key={label} className={`p-4 rounded-xl ${bg}`}>
                  <div className="flex justify-between text-sm mb-2.5">
                    <span className="font-semibold text-primary-700 font-['Times_New_Roman',Times,serif]">{label}</span>
                    <div className="flex items-center gap-3">
                      <span className="text-xs text-primary-400 font-['Times_New_Roman',Times,serif]">{count} {t('cases')}</span>
                      <span className={`font-bold text-base ${textColor} font-['Times_New_Roman',Times,serif]`}>{rate.toFixed(1)}%</span>
                    </div>
                  </div>
                  <div className="w-full bg-white/70 rounded-full h-3.5 overflow-hidden">
                    <div className={`${color} h-3.5 rounded-full transition-all duration-700`} style={{ width: `${rate}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-2xl p-6 shadow-soft border border-primary-100">
          <div className="flex items-start justify-between mb-1">
            <h3 className="text-sm font-bold text-primary-800 flex items-center gap-2 font-['Times_New_Roman',Times,serif]">
              <FontAwesomeIcon icon={faChartLine} className="text-blue-500" style={{ width: 14 }} />
              {t('tbByAgeGroup')}
            </h3>
            <span className="text-[10px] text-primary-300 font-medium bg-primary-50 px-2 py-1 rounded-lg flex items-center gap-1 font-['Times_New_Roman',Times,serif]">
              <span className={`w-1.5 h-1.5 rounded-full ${dbStatsLoading ? 'bg-amber-400 animate-pulse' : hasAgeData ? 'bg-emerald-400' : 'bg-gray-300'}`} />
              {dbStatsLoading ? t('loading') : hasAgeData ? `${totalWithAge} ${t('matchedRecords')}` : t('noAgeDataYet')}
            </span>
          </div>
          <p className="text-xs text-primary-400 mb-4 font-['Times_New_Roman',Times,serif]">{t('tbPositiveCasesByAgeGroup')}</p>

          <div className="flex items-center gap-5 mb-4 flex-wrap">
            {[
              { label: t('female'), color: 'bg-red-500'  },
              { label: t('male'),   color: 'bg-sky-400'  },
              { label: t('both'),   color: 'bg-blue-700' },
            ].map(({ label, color }) => (
              <div key={label} className="flex items-center gap-1.5">
                <span className={`w-3.5 h-1.5 rounded-full ${color}`} />
                <span className="text-xs text-primary-600 font-medium font-['Times_New_Roman',Times,serif]">{label}</span>
              </div>
            ))}
          </div>

          {dbStatsLoading ? (
            <div className="flex justify-center py-10">
              <FontAwesomeIcon icon={faSpinner} className="animate-spin text-2xl text-primary-300" />
            </div>
          ) : !hasAgeData ? (
            <div className="flex flex-col items-center justify-center py-10 text-primary-300">
              <FontAwesomeIcon icon={faChartBar} className="text-4xl mb-3" />
              <p className="text-sm font-medium text-primary-400 font-['Times_New_Roman',Times,serif]">{t('noAgeDataAvailableYet')}</p>
              <p className="text-xs text-primary-300 mt-1 font-['Times_New_Roman',Times,serif]">{t('ageDataWillAppearHere')}</p>
            </div>
          ) : (() => {
            const chartH = 160;
            const toY = (v) => chartH - (v / chartMax) * chartH;
            const n = ageGroups.length;
            const series = [
              { data: femaleData, stroke: '#ef4444', fill: '#ef4444' },
              { data: maleData,   stroke: '#38bdf8', fill: '#38bdf8' },
              { data: bothData,   stroke: '#1d4ed8', fill: '#1d4ed8' },
            ];

            return (
              <div className="relative">
                <div className="flex">
                  <div className="flex flex-col justify-between pr-2 text-right" style={{ height: chartH }}>
                    {[...yTicks].reverse().map(t => (
                      <span key={t} className="text-[10px] text-primary-300 leading-none font-['Times_New_Roman',Times,serif]">{t}</span>
                    ))}
                  </div>
                  <div className="flex-1 relative" style={{ height: chartH }}>
                    <svg width="100%" height={chartH} viewBox={`0 0 600 ${chartH}`} preserveAspectRatio="none" className="overflow-visible">
                      {yTicks.map(t => (
                        <line key={t} x1="0" y1={toY(t)} x2="600" y2={toY(t)} stroke="#e2e8f0" strokeWidth="1" />
                      ))}
                      {series.map(({ data, stroke }, si) => {
                        const pts = data.map((v, i) => `${(i / (n - 1)) * 600},${toY(v)}`).join(' ');
                        return <polyline key={si} points={pts} fill="none" stroke={stroke} strokeWidth={si === 1 ? 2.5 : 2} strokeLinejoin="round" strokeLinecap="round" />;
                      })}
                      {series.map(({ data, fill }, si) =>
                        data.map((v, i) => {
                          const cx = (i / (n - 1)) * 600;
                          const cy = toY(v);
                          return (
                            <g key={`${si}-${i}`}>
                              <circle cx={cx} cy={cy} r="4" fill={fill} stroke="white" strokeWidth="1.5" />
                              {v > 0 && (
                                <text x={cx} y={si === 1 ? cy - 8 : cy + 14} textAnchor="middle" fontSize="9" fill={fill} fontWeight="600" fontFamily="'Times New Roman',Times,serif">{v}</text>
                              )}
                            </g>
                          );
                        })
                      )}
                    </svg>
                  </div>
                </div>
                <div className="flex pl-8 mt-2">
                  {ageGroups.map(ag => (
                    <div key={ag} className="flex-1 text-center text-[10px] text-primary-400 font-medium font-['Times_New_Roman',Times,serif]">{ag}</div>
                  ))}
                </div>
                <p className="text-[10px] text-primary-300 text-center mt-1 font-['Times_New_Roman',Times,serif]">{t('ageInYears')}</p>
              </div>
            );
          })()}
          <p className="text-[10px] text-primary-300 mt-3 text-right font-['Times_New_Roman',Times,serif]">
            {t('sourceLiveSystem')} · {t('tbPositiveCasesOnly')}
          </p>
        </div>
      </div>
    );
  };

  // ============================================
  // SETTINGS PAGE
  // ============================================
  const renderSettings = () => {
    return (
      <SettingsPage
        user={user}
        token={token}
        t={t}
        toast={toast}
        updateUser={updateUser}
        autoRefresh={autoRefresh}
        setAutoRefresh={setAutoRefresh}
        currentLanguage={lang}
        setLanguage={setLanguage}
      />
    );
  };

  const renderContent = () => {
    switch (activeMenu) {
      case 'dashboard':    return renderDashboard();
      case 'new-analysis': return renderNewAnalysis();
      case 'history':      return renderHistory();
      case 'statistics':   return renderStatistics();
      case 'settings':     return renderSettings();
      default:             return renderDashboard();
    }
  };

  // Language switcher component inline
  const LanguageSelector = () => {
    const { language, setLanguage, availableLanguages } = useLanguage();
    return (
      <div className="relative">
        <button
          onClick={() => setShowLangDropdown(!showLangDropdown)}
          className="flex items-center gap-2 px-2 py-1 text-xs font-bold transition-all duration-200 bg-transparent border-none text-slate-600 hover:text-slate-900 font-['Times_New_Roman',Times,serif]"
        >
          <img
            src={`https://flagcdn.com/w40/${language === 'en' ? 'gb' : language === 'fr' ? 'fr' : 'rw'}.png`}
            width="22" height="15"
            alt={language}
            style={{ borderRadius: 2, flexShrink: 0, display: 'block', objectFit: 'cover' }}
          />
          <span>{{ en: 'English', fr: 'Français', rw: 'Kinyarwanda' }[language]}</span>
          <FontAwesomeIcon icon={faChevronDown} className="text-[9px] text-teal-600/50" />
        </button>

        {showLangDropdown && (
          <>
            <div className="fixed inset-0 z-40" onClick={() => setShowLangDropdown(false)} />
            <div className="absolute right-0 top-full mt-1 z-50 bg-white rounded-xl shadow-lg border border-gray-100 py-1 min-w-[150px]">
              {[
                { code: 'en', flag: 'gb', label: 'English' },
                { code: 'fr', flag: 'fr', label: 'Français' },
                // { code: 'rw', flag: 'rw', label: 'Kinyarwanda' },
              ].map(({ code, flag, label }) => (
                <button
                  key={code}
                  onClick={() => { setLanguage(code); setShowLangDropdown(false); }}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs hover:bg-gray-50 transition-colors ${language === code ? 'font-bold text-cyan-600' : 'text-gray-700'}`}
                >
                  <img
                    src={`https://flagcdn.com/w40/${flag}.png`}
                    width="20" height="14"
                    alt={code}
                    style={{ borderRadius: 2, objectFit: 'cover' }}
                  />
                  {label}
                  {language === code && <FontAwesomeIcon icon={faCheck} className="ml-auto text-cyan-500 text-[10px]" />}
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-primary-50 font-['Times_New_Roman',Times,serif]">
      <div className={`fixed left-0 top-0 h-full bg-[#134e4a] shadow-2xl transition-all duration-300 z-30 flex flex-col ${sidebarCollapsed ? 'w-16' : 'w-64'}`}>
        <div className={`flex items-center ${sidebarCollapsed ? 'justify-center' : 'justify-between'} p-4 border-b border-[#115e59]`}>
          {!sidebarCollapsed && (
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-teal-400 to-[#0d9488] flex items-center justify-center flex-shrink-0 shadow-glow">
                <FontAwesomeIcon icon={faStethoscope} className="text-white" style={{ width: 16 }} />
              </div>
              <div>
                <h1 className="text-sm font-bold text-white tracking-tight font-['Times_New_Roman',Times,serif]">{t('appName')}</h1>
                <p className="text-[10px] text-primary-400 font-['Times_New_Roman',Times,serif]">{t('appSub')}</p>
              </div>
            </div>
          )}
          {sidebarCollapsed && (
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-teal-400 to-[#0d9488] flex items-center justify-center shadow-glow">
              <FontAwesomeIcon icon={faStethoscope} className="text-white" style={{ width: 16 }} />
            </div>
          )}
          <button onClick={() => setSidebarCollapsed(!sidebarCollapsed)} className="text-primary-400 hover:text-white transition-colors p-1">
            <FontAwesomeIcon icon={sidebarCollapsed ? faChevronRight : faChevronLeft} style={{ width: 12 }} />
          </button>
        </div>

        <nav className="flex-1 py-5 px-3 space-y-1 overflow-y-auto">
          {menuItems.map(item => (
            <MenuItem key={item.id} icon={item.icon} label={item.label} active={activeMenu === item.id} onClick={() => setActiveMenu(item.id)} collapsed={sidebarCollapsed} t={t} />
          ))}
        </nav>

        <div className="p-3 border-t border-[#115e59]">
          <div className={`flex items-center ${sidebarCollapsed ? 'justify-center' : 'gap-3'}`}>
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#0d9488] to-teal-400 flex items-center justify-center flex-shrink-0 overflow-hidden">
              {user?.avatar
                ? <img src={resolveAvatar(user.avatar)} alt="avatar" className="w-full h-full object-cover" />
                : <FontAwesomeIcon icon={faUserMd} className="text-white" style={{ width: 14 }} />}
            </div>
            {!sidebarCollapsed && (
              <>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-white truncate font-['Times_New_Roman',Times,serif]">{(() => { const parts = (user?.name || t('doctor')).split(' '); const prefixes = ['Dr','Mr','Mrs','Ms','Prof']; return prefixes.includes(parts[0]) ? `${parts[0]} ${parts[1] || ''}`.trim() : parts[0]; })()}</p>
                  <p className="text-[10px] text-primary-400 truncate uppercase tracking-wide font-['Times_New_Roman',Times,serif]">{user?.role || t('user')}</p>
                </div>
                <button onClick={handleLogout} className="w-7 h-7 rounded-lg hover:bg-red-400/20 flex items-center justify-center text-primary-400 hover:text-red-400 transition-colors">
                  <FontAwesomeIcon icon={faSignOutAlt} style={{ width: 12 }} />
                </button>
              </>
            )}
          </div>
          {sidebarCollapsed && (
            <button onClick={handleLogout} className="mt-2 w-full py-2 flex justify-center text-primary-400 hover:text-red-400 transition-colors">
              <FontAwesomeIcon icon={faSignOutAlt} style={{ width: 14 }} />
            </button>
          )}
        </div>
      </div>

      <header className={`fixed top-0 right-0 bg-white/90 backdrop-blur-xs border-b border-primary-100 z-20 transition-all duration-300 shadow-soft ${sidebarCollapsed ? 'left-16' : 'left-64'}`}>
        <div className="flex items-center justify-between px-6 py-3.5">
          <div>
            <h1 className="text-base font-bold text-primary-900 tracking-tight font-['Times_New_Roman',Times,serif]">
              {menuItems.find(m => m.id === activeMenu)?.label || t('dashboard')}
            </h1>
            <p className="text-xs font-['Times_New_Roman',Times,serif]">
              <span className="text-slate-700 font-medium">{t('welcomeBack')}, </span>
              <span className="text-primary-600 font-bold">{user?.name || t('doctor')}</span>
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={toggleAutoRefresh}
              className="flex items-center gap-1.5 px-2 py-1 text-xs font-bold transition-all duration-200 text-slate-600 hover:text-slate-900 bg-transparent border-none font-['Times_New_Roman',Times,serif]"
            >
              <FontAwesomeIcon icon={faSync} className={autoRefresh ? 'animate-spin-slow' : ''} style={{ width: 11, color: autoRefresh ? '#10b981' : undefined }} />
              {t('auto')} {autoRefresh ? 'ON' : 'OFF'}
              {autoRefresh && <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />}
            </button>

            {/* X-Ray Ready Notification Bell — visible to Doctor / Nurse */}
            <XRayNotificationBell token={token} userRole={user?.role} onNewXray={() => { loadHistory(true); loadMyStats(true); setLastRefreshed(new Date()); }} />

            <LanguageSelector />

            <button
              onClick={handleLogout}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold bg-red-500 text-white hover:bg-red-600 shadow-sm transition-all duration-200 font-['Times_New_Roman',Times,serif]"
            >
              <FontAwesomeIcon icon={faSignOutAlt} style={{ width: 11 }} />
              {t('logout')}
            </button>
          </div>
        </div>
      </header>

      <main className={`pt-[72px] px-6 pb-8 transition-all duration-300 ${sidebarCollapsed ? 'ml-16' : 'ml-64'}`}>
        <div className="max-w-7xl mx-auto py-6">
          {renderContent()}
        </div>
      </main>

      {showReportModal && (
        <ReportModal analysisResult={analysisResult} patientInfo={patientInfo} imagePreview={imagePreview} lang={lang} onClose={() => setShowReportModal(false)} />
      )}
      {showHistoryModal && (
        <HistoryModal historyData={historyData} onDelete={deleteAnalysis} onClose={() => setShowHistoryModal(false)} t={t} />
      )}
      {showPendingModal && (
        <PendingPatientsModal onClose={() => setShowPendingModal(false)} onSelectPatient={(pid) => { setActiveMenu('new-analysis'); searchPatient(pid); }} refreshTrigger={pendingRefreshKey} t={t} />
      )}
      {showFinishedModal && (
        <FinishedPatientsModal onClose={() => setShowFinishedModal(false)} t={t} />
      )}
      {showMonthlyModal && (
        <MonthlyPatientsModal historyData={historyData} onClose={() => setShowMonthlyModal(false)} onViewReport={handleViewReportFromMonthly} t={t} />
      )}

      <AIChatBot 
        isOpen={chatOpen}
        onOpen={() => setChatOpen(true)}
        onClose={() => setChatOpen(false)}
        isMinimized={chatMinimized}
        onMinimize={() => setChatMinimized(!chatMinimized)}
        user={user}
        token={token}
        t={t}
        lang={lang}
      />
    </div>
  );
};

export default DashboardPage;