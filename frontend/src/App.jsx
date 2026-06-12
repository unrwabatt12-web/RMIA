import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { LanguageProvider } from './context/LanguageContext';
import ProtectedRoute from './components/ProtectedRoute';
import { CustomToaster } from './components/CustomToast'; // ← replaces <Toaster>

// Pages
import HomePage from './pages/HomePage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import DashboardPage from './pages/DashboardPage';
import AdminDashboard from './pages/AdminDashboard';
import ReceptionistDashboard from './pages/ReceptionistDashboard';
import RadiologistDashboard from './pages/RadiologistDashboard';
import CompleteProfilePage from './pages/CompleteProfilePage';
// HomePage footer navigates to /about — create this page in src/pages/AboutPage.jsx
import AboutPage from './pages/AboutPage';

function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <Router
          future={{
            v7_startTransition: true,
            v7_relativeSplatPath: true,
          }}
        >
          <div className="min-h-screen bg-gray-50">
            <Routes>
              {/* ── Public routes ──────────────────────────────── */}
              <Route path="/" element={<HomePage />} />

              {/*
                /login, /register, /forgot-password are kept for direct URL access.
                HomePage uses its own inline modals (?openLogin, ?openRegister,
                ?openForgot query params) — those are handled inside HomePage itself.
              */}
              <Route path="/login"           element={<LoginPage />} />
              <Route path="/register"        element={<RegisterPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />

              {/* About page — linked from the HomePage footer */}
              <Route path="/about" element={<AboutPage />} />

              {/* ── Protected: Doctor / Nurse ───────────────────── */}
              <Route
                path="/dashboard"
                element={
                  <ProtectedRoute allowedRoles={['doctor', 'nurse', 'admin']}>
                    <DashboardPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/doctor/dashboard"
                element={
                  <ProtectedRoute allowedRoles={['doctor', 'nurse', 'admin']}>
                    <DashboardPage />
                  </ProtectedRoute>
                }
              />

              {/* ── Protected: Admin ────────────────────────────── */}
              <Route
                path="/admin/dashboard"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <AdminDashboard />
                  </ProtectedRoute>
                }
              />

              {/* ── Protected: Receptionist ─────────────────────── */}
              <Route
                path="/receptionist/dashboard"
                element={
                  <ProtectedRoute allowedRoles={['receptionist', 'admin']}>
                    <ReceptionistDashboard />
                  </ProtectedRoute>
                }
              />

              {/* ── Protected: Radiologist ──────────────────────── */}
              {/*
                LoginModal in HomePage routes role "radiologist" → /radiologist
                allowedRoles must include 'radiologist' (and 'admin' for superadmin access)
              */}
              <Route
                path="/radiologist"
                element={
                  <ProtectedRoute allowedRoles={['radiologist', 'admin']}>
                    <RadiologistDashboard />
                  </ProtectedRoute>
                }
              />

              {/* ── Protected: Profile completion (any role) ────── */}
              <Route
                path="/complete-profile"
                element={
                  <ProtectedRoute>
                    <CompleteProfilePage />
                  </ProtectedRoute>
                }
              />

              {/* ── Catch-all → home ────────────────────────────── */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </div>

          {/*
            CustomToaster handles all toast rendering.
            Position, card style, progress bar, and animations are all
            defined inside CustomToast.jsx — nothing to configure here.
          */}
          <CustomToaster />
        </Router>
      </AuthProvider>
    </LanguageProvider>
  );
}

export default App;