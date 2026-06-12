import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

/**
 * ProtectedRoute
 *
 * Props
 * -----
 * allowedRoles  string[]  (optional) — user.role must be in this list.
 *                                      Omit for routes any authenticated user can visit.
 * children      ReactNode — page to render when all checks pass.
 *
 * Guard order
 * -----------
 * 1. Still loading              → spinner
 * 2. Not logged in              → /login  (preserves intended destination)
 * 3. Profile incomplete         → /complete-profile
 * 4. Role not in allowedRoles   → user's own dashboard
 * 5. All clear                  → render children
 */
const ProtectedRoute = ({ children, allowedRoles }) => {
  const { isAuthenticated, loading, needsProfileCompletion, user, getRoleRoute } = useAuth();
  const location = useLocation();

  // 1. Loading
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-purple-600 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm text-gray-500">Loading…</p>
        </div>
      </div>
    );
  }

  // 2. Not authenticated
  if (!isAuthenticated()) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // 3. First-login profile incomplete
  //    Skip when already on /complete-profile to prevent a redirect loop.
  if (needsProfileCompletion && location.pathname !== '/complete-profile') {
    return <Navigate to="/complete-profile" replace />;
  }

  // 4. Role not allowed — send the user to their own correct dashboard
  if (allowedRoles && allowedRoles.length > 0 && !allowedRoles.includes(user?.role)) {
    return <Navigate to={getRoleRoute(user?.role)} replace />;
  }

  // 5. All clear
  return children;
};

export default ProtectedRoute;