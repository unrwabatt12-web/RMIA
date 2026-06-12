import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';

/**
 * @typedef {Object} User
 * @property {number|string} id
 * @property {string}        email
 * @property {string}        name
 * @property {string}        [full_name]
 * @property {'admin'|'doctor'|'nurse'|'radiologist'|'receptionist'} role
 * @property {string}        [department]
 * @property {string}        [dashboard]   - Pre-computed redirect URL from backend
 */

/**
 * @typedef {Object} AuthContextType
 * @property {User | null}                user
 * @property {string | null}              token
 * @property {boolean}                    loading
 * @property {() => boolean}              isAuthenticated   - Returns true when token is present & not expired
 * @property {(token: string, user: User) => void} login
 * @property {() => void}                 logout
 * @property {(...roles: string[]) => boolean} hasRole      - hasRole('doctor','nurse')
 * @property {boolean}                    isAdmin
 * @property {boolean}                    isDoctor
 * @property {boolean}                    isNurse
 * @property {boolean}                    isRadiologist
 * @property {boolean}                    isReceptionist
 * @property {number|null}                tokenExpiresAt    - Unix timestamp (ms) when JWT expires
 */

const AuthContext = createContext(/** @type {AuthContextType | null} */ (null));

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
};

/* JWT helpers */

/**
 * Decode the payload of a JWT without verifying signature.
 * Returns null on any parse failure.
 */
const decodeJWT = (token) => {
  try {
    const base64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(base64));
  } catch {
    return null;
  }
};

/**
 * Return the expiry timestamp (ms) from a JWT, or null if absent/invalid.
 */
const getTokenExpiry = (token) => {
  const payload = decodeJWT(token);
  return payload?.exp ? payload.exp * 1000 : null;
};

/**
 * Return true when the token exists and its exp claim is in the future.
 */
const isTokenValid = (token) => {
  if (!token) return false;
  const exp = getTokenExpiry(token);
  if (!exp) return true; // no exp claim → treat as valid
  return Date.now() < exp;
};

/* Role routing (mirrors LoginPage.jsx / app.py) */
export const getRoleRoute = (role) => {
  switch (role) {
    case 'admin':        return '/admin/dashboard';
    case 'receptionist': return '/receptionist/dashboard';
    case 'radiologist':  return '/radiologist';
    case 'doctor':
    case 'nurse':
    default:             return '/dashboard';
  }
};


/* ── Avatar URL resolver ───────────────────────────────────────────────────
   Flask stores and returns the avatar as an absolute URL now, but old
   localStorage snapshots may still carry a relative /profile/... path.
   This ensures every user object always has a fully-qualified avatar URL.
*/
const API_ORIGIN = (
  typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_URL
    ? import.meta.env.VITE_API_URL.replace(/\/api\/?$/, '')
    : 'http://localhost:5000'
);

const resolveAvatarUrl = (avatar) => {
  if (!avatar) return '';
  if (avatar.startsWith('http://') || avatar.startsWith('https://') ||
      avatar.startsWith('blob:')   || avatar.startsWith('data:')) return avatar;
  // Relative path — prefix with Flask origin
  return `${API_ORIGIN}${avatar.startsWith('/') ? '' : '/'}${avatar}`;
};

/* ─── Provider ────────────────────────────────────────────────────────────── */
export const AuthProvider = ({ children }) => {
  const [user,  setUser]  = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);
  const [tokenExpiresAt, setTokenExpiresAt] = useState(null);

  // Ref to the auto-logout timer so we can clear it on re-login
  const expiryTimerRef = useRef(null);

  /* ── Schedule auto-logout when token will expire ── */
  const scheduleAutoLogout = useCallback((authToken) => {
    if (expiryTimerRef.current) clearTimeout(expiryTimerRef.current);
    const exp = getTokenExpiry(authToken);
    if (!exp) return;

    const msUntilExpiry = exp - Date.now();
    if (msUntilExpiry <= 0) return; // already expired; caller handles it

    expiryTimerRef.current = setTimeout(() => {
      console.warn('[AuthContext] Token expired — logging out automatically');
      localStorage.removeItem('authToken');
      localStorage.removeItem('userData');
      setToken(null);
      setUser(null);
      setTokenExpiresAt(null);
      window.location.href = '/?openLogin=true';
    }, msUntilExpiry);
  }, []);

  /* ── Bootstrap auth state from localStorage ── */
  useEffect(() => {
    const initAuth = () => {
      try {
        const storedToken = localStorage.getItem('authToken');
        const storedUser  = localStorage.getItem('userData');

        if (storedToken && storedUser) {
          if (!isTokenValid(storedToken)) {
            // Token already expired — clear immediately
            localStorage.removeItem('authToken');
            localStorage.removeItem('userData');
          } else {
            const userData = JSON.parse(storedUser);
            // Resolve avatar in case localStorage has an old relative path
            if (userData.avatar) userData.avatar = resolveAvatarUrl(userData.avatar);
            setToken(storedToken);
            setUser(userData);
            setTokenExpiresAt(getTokenExpiry(storedToken));
            scheduleAutoLogout(storedToken);
          }
        }
      } catch (error) {
        console.error('[AuthContext] Failed to initialize auth:', error);
        localStorage.removeItem('authToken');
        localStorage.removeItem('userData');
      } finally {
        setLoading(false);
      }
    };

    initAuth();

    return () => {
      if (expiryTimerRef.current) clearTimeout(expiryTimerRef.current);
    };
  }, [scheduleAutoLogout]);

  /* ── login ── */
  const login = useCallback((authToken, userData) => {
    try {
      // Merge dashboard URL if not already in userData
      const enriched = {
        ...userData,
        dashboard: userData.dashboard ?? getRoleRoute(userData.role),
        // Ensure avatar is always an absolute URL
        avatar: resolveAvatarUrl(userData.avatar || ''),
      };

      localStorage.setItem('authToken', authToken);
      localStorage.setItem('userData', JSON.stringify(enriched));
      setToken(authToken);
      setUser(enriched);
      setTokenExpiresAt(getTokenExpiry(authToken));
      scheduleAutoLogout(authToken);
    } catch (error) {
      console.error('[AuthContext] Failed to save auth data:', error);
      throw error;
    }
  }, [scheduleAutoLogout]);

  /* ── logout ── */
  const logout = useCallback(() => {
    // Clear any scheduled auto-logout timer
    if (expiryTimerRef.current) {
      clearTimeout(expiryTimerRef.current);
      expiryTimerRef.current = null;
    }
    
    // Clear all auth data from localStorage
    localStorage.removeItem('authToken');
    localStorage.removeItem('userData');
    
    // Clear state
    setToken(null);
    setUser(null);
    setTokenExpiresAt(null);
    
    window.location.href = '/?openLogin=true';
  }, []);

  /* ── updateUser ── */
  const updateUser = useCallback((updatedData) => {
    try {
      // Resolve avatar URL if it was updated (e.g. after profile picture save)
      if (updatedData.avatar) updatedData = { ...updatedData, avatar: resolveAvatarUrl(updatedData.avatar) };
      const merged = { ...user, ...updatedData };
      localStorage.setItem('userData', JSON.stringify(merged));
      setUser(merged);
    } catch (error) {
      console.error('[AuthContext] Failed to update user data:', error);
    }
  }, [user]);

  /* ── isAuthenticated ── */
  const isAuthenticated = useCallback(() => {
    return !!token && !!user && isTokenValid(token);
  }, [token, user]);

  /* ── hasRole(...roles) ──
     Returns true when the current user's role matches ANY of the given roles.
     Usage:  hasRole('admin')
             hasRole('doctor', 'nurse')
  */
  const hasRole = useCallback((...roles) => {
    if (!user?.role) return false;
    return roles.includes(user.role);
  }, [user]);

  /* ── convenience booleans ── */
  const isAdmin        = hasRole('admin');
  const isDoctor       = hasRole('doctor');
  const isNurse        = hasRole('nurse');
  const isRadiologist  = hasRole('radiologist');
  const isReceptionist = hasRole('receptionist');

  /* ── needsProfileCompletion ── */
  const needsProfileCompletion = !!user && user.profile_completed === false;

  /* ── Patch stale localStorage snapshots (undefined → true) ── */
  React.useEffect(() => {
    if (user && user.profile_completed === undefined) {
      updateUser({ profile_completed: true });
    }
  }, [user, updateUser]);

  const value = {
    user,
    token,
    loading,
    login,
    logout,
    updateUser,
    isAuthenticated,
    hasRole,
    isAdmin,
    isDoctor,
    isNurse,
    isRadiologist,
    isReceptionist,
    tokenExpiresAt,
    getRoleRoute,
    needsProfileCompletion,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};