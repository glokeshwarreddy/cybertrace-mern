import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';

export const NotFoundPage = () => (
  <div className="flex min-h-screen flex-col items-center justify-center bg-[#080D17] px-4 text-center">
    <div className="mb-4 rounded-2xl border border-cyan-500/30 bg-cyan-500/10 p-4 text-cyan-400">
      <Compass className="h-10 w-10" />
    </div>
    <h1 className="text-4xl font-bold text-white">404</h1>
    <p className="mt-2 max-w-md text-sm text-slate-400">
      The page you are looking for does not exist or has been moved.
    </p>
    <Link to="/" className="btn-primary mt-6">
      Go Home
    </Link>
  </div>
);
