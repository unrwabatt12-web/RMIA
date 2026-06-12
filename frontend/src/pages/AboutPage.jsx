import React from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Activity, ArrowLeft, Shield, Zap, BarChart3, Users } from 'lucide-react';
import LanguageSwitcher from '../components/LanguageSwitcher';
import { useLanguage } from '../context/LanguageContext';

const AboutPage = () => {
  const navigate = useNavigate();
  const { t } = useLanguage();

  // Highlights now use t() so titles/descriptions re-render on language change
  const highlights = [
    {
      icon: Zap,
      title: t('aboutFeature1Title'),
      accent: '#0ea5e9',
      description: t('aboutFeature1Desc'),
    },
    {
      icon: Shield,
      title: t('aboutFeature2Title'),
      accent: '#10b981',
      description: t('aboutFeature2Desc'),
    },
    {
      icon: BarChart3,
      title: t('aboutFeature3Title'),
      accent: '#8b5cf6',
      description: t('aboutFeature3Desc'),
    },
    {
      icon: Users,
      title: t('aboutFeature4Title'),
      accent: '#f59e0b',
      description: t('aboutFeature4Desc'),
    },
  ];

  return (
    <div
      style={{
        minHeight: '100vh',
        background: '#f8fafc',
        fontFamily: "'Times New Roman', Times, serif",
      }}
    >
      {/* ── Nav bar ─────────────────────────────────────────── */}
      <nav
        style={{
          background: '#0a0e14',
          borderBottom: '1px solid rgba(56,189,248,0.1)',
          padding: '0 48px',
          height: 64,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          position: 'sticky',
          top: 0,
          zIndex: 50,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div
            style={{
              width: 32,
              height: 32,
              borderRadius: 8,
              background: 'linear-gradient(135deg,#0ea5e9,#2563eb)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Activity size={15} color="#fff" />
          </div>
          <span style={{ fontWeight: 700, fontSize: '1.05rem', color: '#fff' }}>
            {t('tbDetection')} <span style={{ color: '#38bdf8' }}>{t('ai')}</span>
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <LanguageSwitcher theme="dark" />
          <button
            onClick={() => navigate('/')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              background: 'rgba(255,255,255,0.07)',
              border: '1px solid rgba(255,255,255,0.12)',
              color: '#cbd5e1',
              borderRadius: 8,
              padding: '7px 16px',
              fontSize: '0.9rem',
              cursor: 'pointer',
              transition: 'background 0.2s',
            }}
            onMouseEnter={e => (e.currentTarget.style.background = 'rgba(255,255,255,0.13)')}
            onMouseLeave={e => (e.currentTarget.style.background = 'rgba(255,255,255,0.07)')}
          >
            <ArrowLeft size={14} /> {t('backToHome')}
          </button>
        </div>
      </nav>

      {/* ── Hero ────────────────────────────────────────────── */}
      <div
        style={{
          background: 'linear-gradient(135deg, #0f1a2e 0%, #0a1628 60%, #0b2444 100%)',
          padding: '80px 48px 90px',
          textAlign: 'center',
        }}
      >
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
        >
          <p
            style={{
              fontSize: '0.82rem',
              fontWeight: 600,
              letterSpacing: '0.18em',
              textTransform: 'uppercase',
              color: '#38bdf8',
              marginBottom: 12,
            }}
          >
            {t('aboutSystem')}
          </p>
          <h1
            style={{
              fontSize: 'clamp(2rem, 5vw, 3.4rem)',
              fontWeight: 800,
              color: '#fff',
              lineHeight: 1.2,
              marginBottom: 18,
              letterSpacing: '-0.03em',
            }}
          >
            {t('aboutHeroTitle')}
          </h1>
          <p
            style={{
              fontSize: '1.1rem',
              color: 'rgba(255,255,255,0.72)',
              maxWidth: 560,
              margin: '0 auto',
              lineHeight: 1.8,
            }}
          >
            {t('aboutHeroSubtitle')}
          </p>
        </motion.div>
      </div>

      {/* ── Highlights grid ─────────────────────────────────── */}
      <div style={{ maxWidth: 1100, margin: '0 auto', padding: '80px 32px 100px' }}>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
            gap: 24,
          }}
        >
          {highlights.map((h, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: i * 0.08 }}
              viewport={{ once: true }}
              style={{
                background: '#fff',
                borderRadius: 16,
                padding: '32px 26px',
                boxShadow: '0 1px 3px rgba(0,0,0,0.07)',
                border: '1px solid #e2e8f0',
              }}
            >
              <div
                style={{
                  width: 46,
                  height: 46,
                  borderRadius: 12,
                  background: `${h.accent}18`,
                  border: `1px solid ${h.accent}30`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: 18,
                }}
              >
                <h.icon size={20} color={h.accent} />
              </div>
              <h3
                style={{
                  fontWeight: 700,
                  fontSize: '1.1rem',
                  color: '#0f172a',
                  marginBottom: 10,
                }}
              >
                {h.title}
              </h3>
              <p style={{ fontSize: '0.96rem', color: '#64748b', lineHeight: 1.75 }}>
                {h.description}
              </p>
            </motion.div>
          ))}
        </div>

        {/* ── Contact strip ───────────────────────────────── */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          viewport={{ once: true }}
          style={{
            marginTop: 64,
            background: 'linear-gradient(135deg,#0f1a2e,#0a2444)',
            borderRadius: 20,
            padding: '48px 40px',
            textAlign: 'center',
            color: '#fff',
          }}
        >
          <h2 style={{ fontWeight: 700, fontSize: '1.8rem', marginBottom: 12 }}>
            {t('contactTitle')}
          </h2>
          <p style={{ color: 'rgba(255,255,255,0.7)', fontSize: '1rem', marginBottom: 24 }}>
            {t('contactSubtitle')}
          </p>
          <div
            style={{
              display: 'flex',
              gap: 20,
              justifyContent: 'center',
              flexWrap: 'wrap',
              fontSize: '0.95rem',
              color: '#38bdf8',
            }}
          >
            <span>info@hospital.rw</span>
            <span style={{ color: 'rgba(255,255,255,0.3)' }}>·</span>
            <span>+250 788 882 690</span>
            <span style={{ color: 'rgba(255,255,255,0.3)' }}>·</span>
            <span>{t('southernProvinceRwanda')}</span>
          </div>
        </motion.div>
      </div>

      {/* ── Footer ──────────────────────────────────────────── */}
      <footer
        style={{
          background: '#0a0e14',
          borderTop: '1px solid rgba(56,189,248,0.1)',
          padding: '18px 48px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div
            style={{
              width: 26,
              height: 26,
              borderRadius: 6,
              background: 'linear-gradient(135deg,#0ea5e9,#2563eb)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Activity size={12} color="#fff" />
          </div>
          <span style={{ fontWeight: 700, fontSize: '0.95rem', color: '#fff' }}>
            {t('tbDetection')} <span style={{ color: '#38bdf8' }}>{t('ai')}</span>
          </span>
        </div>
        <p style={{ fontSize: '0.82rem', color: 'rgba(56,173,223,0.65)', margin: 0 }}>
          © {new Date().getFullYear()} · {t('southernProvinceRwanda')}
        </p>
      </footer>
    </div>
  );
};

export default AboutPage;