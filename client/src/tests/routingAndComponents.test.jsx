import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from '../components/ProtectedRoute.jsx';
import { SeverityBadge, StatusBadge, VerificationBadge } from '../components/Badge.jsx';

let mockAuthState = {
  user: null,
  loading: false,
  isAuthenticated: false,
  isAdmin: false,
};

vi.mock('../context/AuthContext.jsx', () => ({
  useAuth: () => mockAuthState,
}));

describe('ProtectedRoute & Badge Components', () => {
  it('redirects unauthenticated users to login', () => {
    mockAuthState = { user: null, loading: false, isAuthenticated: false, isAdmin: false };
    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <Routes>
          <Route path="/login" element={<div>Login Screen</div>} />
          <Route element={<ProtectedRoute />}>
            <Route path="/dashboard" element={<div>Secret Dashboard</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText('Login Screen')).toBeInTheDocument();
    expect(screen.queryByText('Secret Dashboard')).not.toBeInTheDocument();
  });

  it('redirects investigators away from administrator-only routes', () => {
    mockAuthState = {
      user: { id: '1', name: 'Inv', role: 'investigator' },
      loading: false,
      isAuthenticated: true,
      isAdmin: false,
    };
    render(
      <MemoryRouter initialEntries={['/admin/users']}>
        <Routes>
          <Route path="/unauthorized" element={<div>Unauthorized Page</div>} />
          <Route element={<ProtectedRoute requiredRole="administrator" />}>
            <Route path="/admin/users" element={<div>Admin Users</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText('Unauthorized Page')).toBeInTheDocument();
  });

  it('renders severity, status, and verification badges accurately', () => {
    render(
      <div>
        <SeverityBadge severity="Critical" />
        <StatusBadge status="Investigating" />
        <VerificationBadge status="verified" />
        <VerificationBadge status="mismatch" />
      </div>
    );

    expect(screen.getByText('Critical')).toBeInTheDocument();
    expect(screen.getByText('Investigating')).toBeInTheDocument();
    expect(screen.getByText('Hash Verified')).toBeInTheDocument();
    expect(screen.getByText('Hash Mismatch')).toBeInTheDocument();
  });
});
