import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  LayoutDashboard, Users, FileImage, MessageSquare, ClipboardList,
  Settings, LogOut, Activity, ChevronDown, ChevronUp,
  UserCheck, Microscope, BarChart2, UserPlus,
} from 'lucide-react';

const NAV = {
  admin: [
    { label: 'Dashboard',  icon: LayoutDashboard, path: '/admin/dashboard' },
    { label: 'Analytics',  icon: BarChart2,        path: '/admin/dashboard?tab=analytics' },
    { label: 'Users',      icon: Users,             path: '/admin/dashboard?tab=users' },
    { label: 'Settings',   icon: Settings,          path: '/admin/dashboard?tab=settings' },
  ],
  radiologist: [
    { label: 'Dashboard',    icon: LayoutDashboard, path: '/radiologist' },
    { label: 'X-Ray Queue',  icon: FileImage,        path: '/radiologist?tab=queue' },
    { label: 'AI Chatbot',   icon: MessageSquare,    path: '/radiologist?tab=chat' },
    { label: 'History',      icon: ClipboardList,    path: '/radiologist?tab=history' },
    { label: 'New Analysis', icon: Microscope,       path: '/radiologist?tab=upload' },
  ],
  receptionist: [
    { label: 'Dashboard',         icon: LayoutDashboard, path: '/receptionist/dashboard' },
    { label: 'Patient Queue',     icon: ClipboardList,    path: '/receptionist/dashboard?tab=queue' },
    { label: 'Register Patient',  icon: UserPlus,         path: '/receptionist/dashboard?tab=register' },
  ],
  doctor: [
    { label: 'Dashboard', icon: LayoutDashboard, path: '/dashboard' },
    { label: 'My Analyses', icon: FileImage,     path: '/dashboard?tab=analysis' },
    { label: 'History',   icon: ClipboardList,   path: '/dashboard?tab=history' },
  ],
};

const ROLE_CHIP = {
  admin:        { bg: '#f5f3ff', text: '#6d28d9', label: 'Administrator' },
  radiologist:  { bg: '#ecfeff', text: '#0e7490', label: 'Radiologist'   },
  receptionist: { bg: '#fffbeb', text: '#b45309', label: 'Receptionist'  },
  doctor:       { bg: '#eff6ff', text: '#1d4ed8', label: 'Doctor'        },
  nurse:        { bg: '#f0fdf4', text: '#047857', label: 'Nurse'         },
};

export default function Sidebar() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  const role = user?.role || 'doctor';
  const items = NAV[role] || NAV.doctor;
  const chip = ROLE_CHIP[role] || ROLE_CHIP.doctor;
  const initials = (user?.name || 'U').split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);

  const isActive = (path) => {
    const base = path.split('?')[0];
    return location.pathname === base || (base !== '/' && location.pathname.startsWith(base));
  };

  return (
    <aside style={{
      position: 'fixed', left: 0, top: 0, height: '100%', width: 256,
      background: '#ffffff', borderRight: '1px solid #e2e8f0',
      zIndex: 40, display: 'flex', flexDirection: 'column',
      boxShadow: '1px 0 3px rgba(0,0,0,0.04)',
      fontFamily: "'DM Sans', system-ui, sans-serif",
    }}>
      {/* Logo */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '0 20px', height: 64, borderBottom: '1px solid #f1f5f9' }}>
        <div style={{ width: 36, height: 36, background: '#0891b2', borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 2px 8px rgba(8,145,178,0.3)' }}>
          <Activity style={{ width: 18, height: 18, color: '#ffffff' }} />
        </div>
        <div>
          <div style={{ fontWeight: 600, fontSize: 14, color: '#1e293b' }}>RwandaTB AI</div>
          <div style={{ fontSize: 11, color: '#94a3b8' }}>Triage System</div>
        </div>
      </div>

      {/* Navigation */}
      <nav style={{ flex: 1, padding: '12px 10px', overflowY: 'auto' }}>
        <p style={{ fontSize: 11, fontWeight: 600, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.06em', padding: '4px 10px 8px' }}>Menu</p>
        {items.map(item => {
          const Icon = item.icon;
          const active = isActive(item.path);
          return (
            <Link key={item.path} to={item.path} className={`nav-link${active ? ' active' : ''}`} style={{ marginBottom: 2, display: 'flex' }}>
              <Icon style={{ width: 16, height: 16, flexShrink: 0 }} />
              <span>{item.label}</span>
            </Link>
          );
        })}

        <div style={{ borderTop: '1px solid #f1f5f9', marginTop: 12, paddingTop: 12 }}>
          <p style={{ fontSize: 11, fontWeight: 600, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.06em', padding: '0 10px 8px' }}>Account</p>
          <Link to={`${items[0]?.path.split('?')[0]}?tab=settings`} className="nav-link" style={{ display: 'flex', marginBottom: 2 }}>
            <Settings style={{ width: 16, height: 16 }} /><span>Settings</span>
          </Link>
        </div>
      </nav>

      {/* User profile */}
      <div style={{ borderTop: '1px solid #f1f5f9', padding: 10 }}>
        <button onClick={() => setOpen(!open)} style={{
          width: '100%', display: 'flex', alignItems: 'center', gap: 10,
          padding: '10px 12px', borderRadius: 12, border: 'none', background: 'none',
          cursor: 'pointer', textAlign: 'left', transition: 'background 0.15s',
          fontFamily: "'DM Sans', system-ui, sans-serif",
        }}
          onMouseEnter={e => e.currentTarget.style.background = '#f8fafc'}
          onMouseLeave={e => e.currentTarget.style.background = 'none'}>
          <div style={{ width: 36, height: 36, borderRadius: 10, background: '#0891b2', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: 12, fontWeight: 600, flexShrink: 0, overflow: 'hidden' }}>
            {user?.avatar ? <img src={user.avatar} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : initials}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <p style={{ fontSize: 13, fontWeight: 500, color: '#1e293b', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{user?.name || 'User'}</p>
            <span style={{ fontSize: 11, fontWeight: 500, padding: '1px 6px', borderRadius: 5, background: chip.bg, color: chip.text }}>{chip.label}</span>
          </div>
          {open ? <ChevronUp style={{ width: 14, height: 14, color: '#94a3b8', flexShrink: 0 }} /> : <ChevronDown style={{ width: 14, height: 14, color: '#94a3b8', flexShrink: 0 }} />}
        </button>

        {open && (
          <div style={{ marginTop: 4, animation: 'tbFadeIn 0.15s ease' }}>
            <button onClick={() => { logout(); navigate('/'); }} style={{
              width: '100%', display: 'flex', alignItems: 'center', gap: 10,
              padding: '9px 12px', borderRadius: 10, border: 'none',
              background: 'none', cursor: 'pointer', color: '#dc2626', fontSize: 13, fontWeight: 500,
              fontFamily: "'DM Sans', system-ui, sans-serif",
            }}
              onMouseEnter={e => e.currentTarget.style.background = '#fef2f2'}
              onMouseLeave={e => e.currentTarget.style.background = 'none'}>
              <LogOut style={{ width: 15, height: 15 }} /> Sign Out
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}
