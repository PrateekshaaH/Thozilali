import { Routes, Route, Navigate } from 'react-router-dom';
import { Login } from './pages/Login';
import { Layout } from './components/Layout';
import { ProtectedRoute } from './components/ProtectedRoute';
import { Dashboard } from './pages/Dashboard';
import { Users } from './pages/Users';
import { Providers } from './pages/Providers';
import { Bookings } from './pages/Bookings';
import { Categories } from './pages/Categories';
import { Support } from './pages/Support';
import { CallLogs } from './pages/CallLogs';
import { CallNumbers } from './pages/CallNumbers';

export default function App() {
  return (
    <Routes>
      {/* Public Route */}
      <Route path="/login" element={<Login />} />

      {/* Protected Admin Routes */}
      <Route element={<ProtectedRoute />}>
        <Route element={<Layout />}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/users" element={<Users />} />
          <Route path="/providers" element={<Providers />} />
          <Route path="/bookings" element={<Bookings />} />
          <Route path="/categories" element={<Categories />} />
          <Route path="/support" element={<Support />} />
          <Route path="/calls" element={<CallLogs />} />
          <Route path="/call-numbers" element={<CallNumbers />} />
          <Route path="/twilio-numbers" element={<CallNumbers />} />
        </Route>
      </Route>

      {/* Default Redirection */}
      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}
