import { ShieldCheck, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { formatDateTime } from '../utils/formatters.js';

export const SettingsPage = () => {
  const { user } = useAuth();

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-white">Profile & Settings</h2>
        <p className="text-sm text-slate-400">View your authenticated account profile and security posture.</p>
      </div>

      <div className="glass-panel rounded-2xl p-6">
        <div className="flex items-center gap-4 border-b border-slate-800 pb-5">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-cyan-500/30 bg-cyan-500/10 text-cyan-300">
            <User className="h-7 w-7" />
          </div>
          <div>
            <h3 className="text-lg font-semibold text-white">{user?.name}</h3>
            <p className="text-sm text-slate-400">{user?.email}</p>
          </div>
        </div>

        <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs text-slate-500">Assigned Role</dt>
            <dd className="mt-1 capitalize text-cyan-300">{user?.role}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Account Status</dt>
            <dd className="mt-1 capitalize text-emerald-400">{user?.status}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Created At</dt>
            <dd className="mt-1 text-slate-200">{formatDateTime(user?.createdAt)}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Authentication Method</dt>
            <dd className="mt-1 flex items-center gap-1.5 text-slate-200">
              <ShieldCheck className="h-4 w-4 text-cyan-400" />
              HTTP-Only JWT Cookie + CSRF
            </dd>
          </div>
        </dl>
      </div>

      <div className="rounded-xl border border-slate-800 bg-[#111827]/60 p-5 text-xs leading-relaxed text-slate-400">
        <h4 className="mb-1 text-sm font-semibold text-slate-200">Security Notes</h4>
        <ul className="list-disc space-y-1 pl-5">
          <li>Sessions automatically expire after the configured JWT lifetime.</li>
          <li>All state-changing API requests are validated with a double-submit CSRF token.</li>
          <li>Password hashes are stored using bcrypt and are never returned by the API.</li>
          <li>Contact an administrator to change account role or deactivate your account.</li>
        </ul>
      </div>
    </div>
  );
};
