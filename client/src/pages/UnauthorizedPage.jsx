import { Link } from 'react-router-dom';
import { ShieldOff } from 'lucide-react';

export const UnauthorizedPage = () => (
  <div className="flex min-h-screen flex-col items-center justify-center bg-[#080D17] px-4 text-center">
    <div className="mb-4 rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-red-400">
      <ShieldOff className="h-10 w-10" />
    </div>
    <h1 className="text-3xl font-bold text-white">Access Denied</h1>
    <p className="mt-2 max-w-md text-sm text-slate-400">
      You do not have permission to access this resource. Contact your CyberTrace administrator if
      you believe this is an error.
    </p>
    <Link to="/dashboard" className="btn-primary mt-6">
      Return to Dashboard
    </Link>
  </div>
);
