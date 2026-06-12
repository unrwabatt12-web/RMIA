import React from 'react';
import { toast, Toaster } from 'react-hot-toast';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faCheckCircle,
  faTimesCircle,
  faExclamationTriangle,
  faInfoCircle,
  faSpinner,
  faTimes,
} from '@fortawesome/free-solid-svg-icons';

// ─── Why this file was changed ────────────────────────────────────────────────
// The original used <i className="ti ti-*"> Tabler icon classes which require
// https://cdn.jsdelivr.net/npm/@tabler/icons-webfont — a CDN URL that browsers
// with Enhanced Tracking Prevention (Edge, Firefox) block, causing:
//   "Tracking Prevention blocked access to storage for https://cdn.jsdelivr.net/…"
// and leaving every toast with a broken/missing icon.
//
// Fix: replaced every Tabler <i> with a <FontAwesomeIcon> from @fortawesome/
// free-solid-svg-icons, which is already a project dependency and is bundled
// locally by Vite — no CDN, no network request, no tracking-prevention block.
// ─────────────────────────────────────────────────────────────────────────────

/* ── Inject keyframes once ─────────────────────────────────────────────── */
const STYLE_ID = 'custom-toast-kf';
if (typeof document !== 'undefined' && !document.getElementById(STYLE_ID)) {
  const s = document.createElement('style');
  s.id = STYLE_ID;
  s.textContent = `
    @keyframes toastIn   { from{opacity:0;transform:translateY(12px)} to{opacity:1;transform:translateY(0)} }
    @keyframes toastGone { from{opacity:1;max-height:90px;margin-bottom:10px} to{opacity:0;max-height:0;margin-bottom:0} }
    @keyframes barShrink { from{transform:scaleX(1)} to{transform:scaleX(0)} }
    .ct-x:hover { background: #f3f4f6 !important; color: #111827 !important; }
    @keyframes spin { from{transform:rotate(0deg)} to{transform:rotate(360deg)} }
    .ct-spin { animation: spin 1s linear infinite; display:inline-block; }
  `;
  document.head.appendChild(s);
}

/* ── Variant config ─────────────────────────────────────────────────────────
   icon: FontAwesome icon object (imported above) — no CDN needed.
   ─────────────────────────────────────────────────────────────────────────── */
const TYPE_CFG = {
  success: { bar: '#22c55e', iconBg: '#dcfce7', iconColor: '#16a34a', icon: faCheckCircle,        spin: false },
  error:   { bar: '#ef4444', iconBg: '#fee2e2', iconColor: '#dc2626', icon: faTimesCircle,         spin: false },
  warning: { bar: '#f59e0b', iconBg: '#fef3c7', iconColor: '#d97706', icon: faExclamationTriangle, spin: false },
  info:    { bar: '#3b82f6', iconBg: '#dbeafe', iconColor: '#2563eb', icon: faInfoCircle,          spin: false },
  loading: { bar: '#9ca3af', iconBg: '#f3f4f6', iconColor: '#6b7280', icon: faSpinner,             spin: true  },
  default: { bar: '#22c55e', iconBg: '#dcfce7', iconColor: '#16a34a', icon: faCheckCircle,        spin: false },
};

/* ── Toast card ─────────────────────────────────────────────────────────── */
export function CustomToast({ t, title, description, type = 'default', duration = 4000 }) {
  const cfg  = TYPE_CFG[type] ?? TYPE_CFG.default;
  const anim = t.visible
    ? 'toastIn 0.26s cubic-bezier(0.16,1,0.3,1) both'
    : 'toastGone 0.2s ease-in forwards';
  const [paused, setPaused] = React.useState(false);

  return (
    <div
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      style={{
        display: 'flex', alignItems: 'center', gap: 10,
        background: '#ffffff',
        border: '0.5px solid rgba(0,0,0,0.08)',
        borderRadius: 10,
        padding: '10px 10px 16px 10px',
        width: 260,
        position: 'relative', overflow: 'hidden',
        boxShadow: '0 4px 20px rgba(0,0,0,0.08), 0 1px 4px rgba(0,0,0,0.04)',
        animation: anim,
      }}
    >
      {/* Icon badge */}
      <div style={{
        width: 28, height: 28, borderRadius: '50%',
        background: cfg.iconBg,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        flexShrink: 0, fontSize: 13,
      }}>
        <FontAwesomeIcon
          icon={cfg.icon}
          className={cfg.spin ? 'ct-spin' : ''}
          aria-hidden="true"
          style={{ color: cfg.iconColor }}
        />
      </div>

      {/* Text */}
      <div style={{ flex: 1, minWidth: 0, paddingTop: 1 }}>
        <p style={{ margin: '0 0 2px', fontSize: 12, fontWeight: 500, color: '#111827', lineHeight: 1.3 }}>
          {title}
        </p>
        {description && (
          <p style={{ margin: 0, fontSize: 11, color: '#6b7280', lineHeight: 1.5 }}>
            {description}
          </p>
        )}
      </div>

      {/* Dismiss button */}
      <button
        className="ct-x"
        onClick={() => toast.dismiss(t.id)}
        aria-label="Dismiss"
        style={{
          background: 'none', border: 'none', cursor: 'pointer',
          color: '#9ca3af', display: 'flex', alignItems: 'center',
          justifyContent: 'center', width: 24, height: 24,
          borderRadius: 6, padding: 0, flexShrink: 0,
          fontSize: 12, transition: 'background 0.12s, color 0.12s',
        }}
      >
        <FontAwesomeIcon icon={faTimes} aria-hidden="true" />
      </button>

      {/* Progress bar */}
      <div style={{
        position: 'absolute', bottom: 0, left: 0,
        height: 3, width: '100%',
        background: cfg.bar,
        transformOrigin: 'left center',
        animation: `barShrink ${duration}ms linear forwards`,
        animationPlayState: paused ? 'paused' : 'running',
      }} />
    </div>
  );
}

/* ── CustomToaster — place once in App.jsx ──────────────────────────────────
 *
 *  import { CustomToaster } from './components/CustomToast';
 *
 *  function App() {
 *    return (
 *      <>
 *        <YourRoutes />
 *        <CustomToaster />
 *      </>
 *    );
 *  }
 * ─────────────────────────────────────────────────────────────────────────── */
export function CustomToaster() {
  return (
    <Toaster
      position="bottom-right"
      gutter={10}
      toastOptions={{
        duration: 4000,
        style: {
          background: 'transparent',
          boxShadow: 'none',
          padding: 0,
          maxWidth: '360px',
        },
      }}
    />
  );
}