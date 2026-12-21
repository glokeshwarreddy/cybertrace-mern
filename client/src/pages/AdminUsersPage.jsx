import { useCallback, useEffect, useState } from 'react';
import { userApi } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { LoadingSkeleton } from '../components/LoadingSkeleton.jsx';
import { formatDateTime, getErrorMessage } from '../utils/formatters.js';

export const AdminUsersPage = () => {
  const { user: currentUser } = useAuth();
  const toast = useToast();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await userApi.list();
      setUsers(data.data.users);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load user directory.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const handleRoleChange = async (id, role) => {
    try {
      await userApi.updateRole(id, role);
      toast.success('User role updated.');
      await loadUsers();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Unable to update role.'));
    }
  };

  const handleStatusChange = async (id, status) => {
    try {
      await userApi.updateStatus(id, status);
      toast.success(`User account ${status === 'active' ? 'activated' : 'deactivated'}.`);
      await loadUsers();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Unable to update account status.'));
    }
  };

  if (loading) return <LoadingSkeleton rows={5} />;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-semibold text-white">User Administration</h2>
        <p className="text-sm text-slate-400">
          Manage registered roles and account status. Self-demotion and self-deactivation are
          blocked on the backend.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-200">
          {error}
        </div>
      )}

      <div className="glass-panel overflow-hidden rounded-xl">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-left text-sm">
            <thead className="border-b border-slate-800 bg-[#0d1424] text-xs uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Registered</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {users.map((u) => {
                const isSelf = u.id === currentUser?.id;
                return (
                  <tr key={u.id}>
                    <td className="px-4 py-3 font-medium text-slate-100">
                      {u.name} {isSelf && <span className="text-xs text-cyan-400">(You)</span>}
                    </td>
                    <td className="px-4 py-3 text-slate-300">{u.email}</td>
                    <td className="px-4 py-3">
                      <select
                        value={u.role}
                        disabled={isSelf}
                        onChange={(e) => handleRoleChange(u.id, e.target.value)}
                        className="input-field w-40 py-1.5 text-xs disabled:opacity-50"
                        aria-label={`Role for ${u.email}`}
                      >
                        <option value="investigator">Investigator</option>
                        <option value="administrator">Administrator</option>
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={u.status}
                        disabled={isSelf}
                        onChange={(e) => handleStatusChange(u.id, e.target.value)}
                        className="input-field w-32 py-1.5 text-xs disabled:opacity-50"
                        aria-label={`Status for ${u.email}`}
                      >
                        <option value="active">Active</option>
                        <option value="inactive">Inactive</option>
                      </select>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-400">
                      {formatDateTime(u.createdAt)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
