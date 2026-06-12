// src/components/LanguageSwitcher.jsx
import React, { useState, useRef, useEffect } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faGlobe, faChevronDown, faCheck } from '@fortawesome/free-solid-svg-icons';
import { useLanguage } from '../context/LanguageContext';

/**
 * Inline SVG flags — zero dependencies, zero network requests.
 * Works in every browser and OS including Windows (no emoji rendering issues).
 */
const FLAG_SVGS = {
  // United Kingdom
  GB: (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 30">
      <clipPath id="gb-a"><path d="M0 0v30h60V0z"/></clipPath>
      <clipPath id="gb-b"><path d="M30 15h30v15zv15H0zH0V0zV0h30z"/></clipPath>
      <g clipPath="url(#gb-a)">
        <path d="M0 0v30h60V0z" fill="#012169"/>
        <path d="M0 0l60 30m0-30L0 30" stroke="#fff" strokeWidth="6"/>
        <path d="M0 0l60 30m0-30L0 30" clipPath="url(#gb-b)" stroke="#C8102E" strokeWidth="4"/>
        <path d="M30 0v30M0 15h60" stroke="#fff" strokeWidth="10"/>
        <path d="M30 0v30M0 15h60" stroke="#C8102E" strokeWidth="6"/>
      </g>
    </svg>
  ),
  // France
  FR: (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 3 2">
      <rect width="3" height="2" fill="#ED2939"/>
      <rect width="2" height="2" fill="#fff"/>
      <rect width="1" height="2" fill="#002395"/>
    </svg>
  ),
  // Rwanda — blue top band, yellow stripe, green bottom band, golden sun with 24 rays
  RW: (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 600">
      <rect width="900" height="600" fill="#20603D"/>
      <rect width="900" height="375" fill="#FAD201"/>
      <rect width="900" height="300" fill="#00A1DE"/>
      <circle cx="717" cy="150" r="55" fill="#FAD201"/>
      {[0,15,30,45,60,75,90,105,120,135,150,165,180,195,210,225,240,255,270,285,300,315,330,345].map(deg => (
        <polygon key={deg} transform={`translate(717,150) rotate(${deg})`} points="0,-58 -4.5,-82 4.5,-82" fill="#FAD201"/>
      ))}
    </svg>
  ),
};

const LANG_TO_COUNTRY = {
  en: 'GB',
  fr: 'FR',
  rw: 'RW',
};

const FlagImg = ({ langCode, size = 20 }) => {
  const code = LANG_TO_COUNTRY[langCode] ?? langCode.toUpperCase();
  const svg = FLAG_SVGS[code];
  if (!svg) return null;
  return (
    <span
      style={{
        display: 'inline-flex',
        width: size,
        height: Math.round(size * 0.67),
        borderRadius: 2,
        overflow: 'hidden',
        flexShrink: 0,
        boxShadow: '0 0 0 1px rgba(0,0,0,0.08)',
      }}
    >
      {React.cloneElement(svg, {
        style: { width: '100%', height: '100%' },
      })}
    </span>
  );
};

/**
 * LanguageSwitcher
 *
 * Props
 * ─────
 * variant  'dropdown' (default) | 'buttons'
 * theme    'light' (default) | 'dark'
 */
const LanguageSwitcher = ({ variant = 'dropdown', theme = 'light' }) => {
  const { language, setLanguage, availableLanguages } = useLanguage();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const currentLang = availableLanguages.find(l => l.code === language);
  const isDark = theme === 'dark';

  // ── buttons variant ───────────────────────────────────────────────────────
  if (variant === 'buttons') {
    return (
      <div className="flex gap-2">
        {availableLanguages.map(lang => (
          <button
            key={lang.code}
            onClick={() => setLanguage(lang.code)}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all flex items-center gap-2 ${
              language === lang.code
                ? isDark
                  ? 'bg-white/25 text-white shadow-md ring-1 ring-white/30'
                  : 'bg-gradient-to-r from-[#0f4c75] to-[#1565c0] text-white shadow-md'
                : isDark
                  ? 'bg-white/10 text-white/75 hover:bg-white/20 hover:text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            <FlagImg langCode={lang.code} size={18} />
            <span>{lang.nativeName}</span>
          </button>
        ))}
      </div>
    );
  }

  // ── dropdown variant ──────────────────────────────────────────────────────
  return (
    <div className="relative" ref={dropdownRef}>
      {/* Trigger button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-colors ${
          isDark
            ? 'text-white/90 hover:bg-white/15 hover:text-white'
            : 'text-gray-600 hover:bg-gray-100 hover:text-gray-800'
        }`}
      >
        <FontAwesomeIcon icon={faGlobe} style={{ fontSize: 13 }} />
        <span className="text-xs font-semibold hidden sm:inline" style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
          <FlagImg langCode={language} size={14} />
          {currentLang?.name}
        </span>
        <FontAwesomeIcon
          icon={faChevronDown}
          style={{
            fontSize: 9,
            transition: 'transform 0.2s',
            transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
          }}
        />
      </button>

      {/* Dropdown panel */}
      {isOpen && (
        <div
          className="absolute right-0 mt-2 w-44 bg-white rounded-xl shadow-xl border border-gray-100 overflow-hidden z-50"
          style={{ animation: 'fadeDown 0.15s ease-out' }}
        >
          <style>{`
            @keyframes fadeDown {
              from { opacity: 0; transform: translateY(-6px); }
              to   { opacity: 1; transform: translateY(0);    }
            }
          `}</style>

          {availableLanguages.map(lang => {
            const active = language === lang.code;
            return (
              <button
                key={lang.code}
                onClick={() => { setLanguage(lang.code); setIsOpen(false); }}
                className={`w-full px-3 py-2 text-left flex items-center gap-2.5 transition-colors ${
                  active
                    ? 'bg-blue-50 text-blue-700'
                    : 'text-gray-700 hover:bg-gray-50'
                }`}
              >
                <FlagImg langCode={lang.code} size={20} />
                <span className="text-xs font-medium flex-1">{lang.name}</span>
                {active && (
                  <FontAwesomeIcon icon={faCheck} className="text-blue-500" style={{ fontSize: 10 }} />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default LanguageSwitcher;