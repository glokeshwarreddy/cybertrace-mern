import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import { ToastProvider } from './context/ToastContext.jsx';
import { ProtectedRoute } from './components/ProtectedRoute.jsx';
import { AppLayout } from './layouts/AppLayout.jsx';
import { LandingPage } from './pages/LandingPage.jsx';
import { LoginPage } from './pages/LoginPage.jsx';
import { RegisterPage } from './pages/RegisterPage.jsx';
import { DashboardPage } from './pages/DashboardPage.jsx';
import { IncidentsPage } from './pages/IncidentsPage.jsx';
import { CreateIncidentPage } from './pages/CreateIncidentPage.jsx';
import { IncidentDetailPage } from './pages/IncidentDetailPage.jsx';
import { EvidenceVaultPage } from './pages/EvidenceVaultPage.jsx';
import { EvidenceDetailPage } from './pages/EvidenceDetailPage.jsx';
import { ChainOfCustodyPage } from './pages/ChainOfCustodyPage.jsx';
import { ReportsPage } from './pages/ReportsPage.jsx';
import { AdminUsersPage } from './pages/AdminUsersPage.jsx';
import { SettingsPage } from './pages/SettingsPage.jsx';
import { UnauthorizedPage } from './pages/UnauthorizedPage.jsx';
import { NotFoundPage } from './pages/NotFoundPage.jsx';
import { ROLES } from './utils/constants.js';

export function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            {/* Public routes */}
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/unauthorized" element={<UnauthorizedPage />} />

            {/* Protected workspace routes */}
            <Route element={<ProtectedRoute />}>
              <Route element={<AppLayout pageTitle="Security Operations Dashboard" />}>
                <Route path="/dashboard" element={<DashboardPage />} />
              </Route>
              <Route element={<AppLayout pageTitle="Incident Management" />}>
                <Route path="/incidents" element={<IncidentsPage />} />
                <Route path="/incidents/new" element={<CreateIncidentPage />} />
                <Route path="/incidents/:id" element={<IncidentDetailPage />} />
              </Route>
              <Route element={<AppLayout pageTitle="Digital Evidence Vault" />}>
                <Route path="/evidence" element={<EvidenceVaultPage />} />
                <Route path="/evidence/:id" element={<EvidenceDetailPage />} />
              </Route>
              <Route element={<AppLayout pageTitle="Chain of Custody" />}>
                <Route path="/chain-of-custody" element={<ChainOfCustodyPage />} />
              </Route>
              <Route element={<AppLayout pageTitle="Reports & Exports" />}>
                <Route path="/reports" element={<ReportsPage />} />
              </Route>
              <Route element={<AppLayout pageTitle="Profile & Settings" />}>
                <Route path="/settings" element={<SettingsPage />} />
              </Route>
            </Route>

            {/* Admin-only routes */}
            <Route element={<ProtectedRoute requiredRole={ROLES.ADMIN} />}>
              <Route element={<AppLayout pageTitle="Administration" />}>
                <Route path="/admin/users" element={<AdminUsersPage />} />
              </Route>
            </Route>

            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  );
}

export default App;
