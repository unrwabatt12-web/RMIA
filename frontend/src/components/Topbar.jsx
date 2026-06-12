import React from 'react';
import { Bell, Search, RefreshCw } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Topbar({ title = 'Dashboard', onRefresh }) {
  const { user } = useAuth();
  const initials = (user?.name || 'U').split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);

  return (
    <header style={{
      position: 'fixed', top: 0, right: 0, left: 256, height: 64,
      background: '#ffffff', borderBottom: '1px solid #e2e8f0',
      zIndex: 30, display: 'flex', alignItems: 'center', padding: '0 24px', gap: 16,
      boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
      fontFamily: "'DM Sans', system-ui, sans-serif",
    }}>
      <div style={{ flex: 1 }}>
        <h1 style={{ fontSize: 15, fontWeight: 600, color: '#1e293b' }}>{title}</h1>
      </div>

      {/* Search */}
      <div style={{ position: 'relative', display: 'none' }} className="md:block">
        <Search style={{ width: 14, height: 14, color: '#94a3b8', position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)' }} />
        <input
          type="text"
          placeholder="Search patients…"
          style={{
            paddingLeft: 32, paddingRight: 14, paddingTop: 7, paddingBottom: 7,
            fontSize: 13, background: '#f8fafc', border: '1px solid #e2e8f0',
            borderRadius: 10, width: 220, outline: 'none', color: '#475569',
            fontFamily: "'DM Sans', system-ui, sans-serif",
          }}
        />
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        {onRefresh && (
          <button onClick={onRefresh} style={{ width: 36, height: 36, borderRadius: 10, border: '1px solid #e2e8f0', background: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b' }}
            onMouseEnter={e => e.currentTarget.style.background = '#f8fafc'}
            onMouseLeave={e => e.currentTarget.style.background = 'none'}>
            <RefreshCw style={{ width: 14, height: 14 }} />
          </button>
        )}
        <button style={{ position: 'relative', width: 36, height: 36, borderRadius: 10, border: '1px solid #e2e8f0', background: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b' }}>
          <Bell style={{ width: 14, height: 14 }} />
          <span style={{ position: 'absolute', top: 6, right: 6, width: 7, height: 7, background: '#dc2626', borderRadius: '50%', border: '1.5px solid #fff' }} />
        </button>
        <div style={{ width: 36, height: 36, borderRadius: 10, background: '#0891b2', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: 12, fontWeight: 600, overflow: 'hidden' }}>
          {user?.avatar ? <img src={user.avatar} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : initials}
        </div>
      </div>
    </header>
  );
}
