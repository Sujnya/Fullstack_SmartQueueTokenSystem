import { Navigate, Route, Routes } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute';
import ToastContainer from './components/ToastContainer';
import { AuthProvider } from './context/AuthContext';
import { SocketProvider } from './context/SocketContext';
import { ToastProvider } from './context/ToastContext';
import AdminDashboard from './pages/AdminDashboard';
import CounterManagementPage from './pages/CounterManagementPage';
import CustomerDashboard from './pages/CustomerDashboard';
import GenerateTokenPage from './pages/GenerateTokenPage';
import LandingPage from './pages/LandingPage';
import LiveQueuePage from './pages/LiveQueuePage';
import LoginPage from './pages/LoginPage';
import MyTokensPage from './pages/MyTokensPage';
import NotificationsPage from './pages/NotificationsPage';
import OperatorDashboard from './pages/OperatorDashboard';
import ProfilePage from './pages/ProfilePage';
import RegisterPage from './pages/RegisterPage';
import ServiceManagementPage from './pages/ServiceManagementPage';

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <SocketProvider>
          <Routes>
            {/* Public Routes */}
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/live-queue" element={<LiveQueuePage />} />

            {/* Customer & Authenticated Routes */}
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute allowedRoles={['customer', 'admin']}>
                  <CustomerDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/generate-token"
              element={
                <ProtectedRoute allowedRoles={['customer', 'operator', 'admin']}>
                  <GenerateTokenPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/my-tokens"
              element={
                <ProtectedRoute allowedRoles={['customer', 'operator', 'admin']}>
                  <MyTokensPage />
                </ProtectedRoute>
              }
            />

            {/* Operator Routes */}
            <Route
              path="/operator"
              element={
                <ProtectedRoute allowedRoles={['operator', 'admin']}>
                  <OperatorDashboard />
                </ProtectedRoute>
              }
            />

            {/* Admin Routes */}
            <Route
              path="/admin"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/services"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <ServiceManagementPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/counters"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <CounterManagementPage />
                </ProtectedRoute>
              }
            />

            {/* Shared Authenticated Routes */}
            <Route
              path="/notifications"
              element={
                <ProtectedRoute>
                  <NotificationsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/profile"
              element={
                <ProtectedRoute>
                  <ProfilePage />
                </ProtectedRoute>
              }
            />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          <ToastContainer />
        </SocketProvider>
      </AuthProvider>
    </ToastProvider>
  );
}
