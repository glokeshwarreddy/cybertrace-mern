import { Link } from 'react-router-dom';
import {
  ArrowRight,
  FileCheck2,
  FolderLock,
  History,
  Lock,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

const FEATURES = [
  {
    icon: ShieldAlert,
    title: 'Structured Incident Lifecycle',
    description:
      'Track incidents from Open through Investigating, Contained, Resolved, and Closed with server-enforced workflow transitions.',
  },
  {
    icon: FolderLock,
    title: 'Private Evidence Vault',
    description:
      'Store authorized artifacts inside MongoDB GridFS—never in a public directory—with strict MIME and signature validation.',
  },
  {
    icon: FileCheck2,
    title: 'SHA-256 Integrity Verification',
    description:
      'Automatically hash uploads on the server using Node.js crypto and re-verify bytes on demand to detect tampering or corruption.',
  },
  {
    icon: History,
    title: 'Append-Only Chain of Custody',
    description:
      'Chronological application-level audit trail recording incident creation, status updates, evidence access, downloads, and checks.',
  },
];

export const LandingPage = () => {
  const { isAuthenticated } = useAuth();

  return (
    <div className="min-h-screen bg-[#080D17] text-slate-100">
      <header className="border-b border-slate-800/80 bg-[#080D17]/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-cyan-400/30 bg-cyan-400/10 text-cyan-300">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <span className="text-lg font-bold tracking-tight">
              Cyber<span className="text-cyan-400">Trace</span>
            </span>
          </div>
          <div className="flex items-center gap-3">
            {isAuthenticated ? (
              <Link to="/dashboard" className="btn-primary">
                Open Console <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link to="/login" className="btn-secondary">
                  Sign In
                </Link>
                <Link to="/register" className="btn-primary">
                  Get Started
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main>
        <section className="relative overflow-hidden border-b border-slate-800/70">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(34,211,238,0.12),transparent_45%)]" />
          <div className="mx-auto max-w-6xl px-6 py-20 lg:py-28">
            <div className="max-w-3xl">
              <span className="inline-flex items-center gap-2 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3 py-1 text-xs font-medium text-cyan-300">
                <Lock className="h-3.5 w-3.5" />
                Educational Cybersecurity Incident & Evidence Platform
              </span>
              <h1 className="mt-6 text-4xl font-bold tracking-tight text-white sm:text-5xl lg:text-6xl">
                Centralize incidents. Verify digital evidence with confidence.
              </h1>
              <p className="mt-5 text-lg leading-relaxed text-slate-400">
                Replace scattered spreadsheets and unverified file folders with a structured MERN
                security operations workspace featuring SHA-256 integrity checks, role-based access
                control, and chronological audit logging.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link to={isAuthenticated ? '/dashboard' : '/register'} className="btn-primary">
                  {isAuthenticated ? 'Go to Dashboard' : 'Create Investigator Account'}
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link to="/login" className="btn-secondary">
                  Sign In to Console
                </Link>
              </div>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-6 py-16">
          <h2 className="text-2xl font-bold text-white">Core Security Capabilities</h2>
          <p className="mt-2 max-w-2xl text-sm text-slate-400">
            Designed for small security teams, SOC learners, and digital forensics coursework.
          </p>
          <div className="mt-8 grid gap-5 sm:grid-cols-2">
            {FEATURES.map(({ icon: Icon, title, description }) => (
              <div key={title} className="glass-panel rounded-2xl p-6">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-cyan-500/30 bg-cyan-500/10 text-cyan-300">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-base font-semibold text-white">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">{description}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-800/80 py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-6 text-xs text-slate-500 sm:flex-row">
          <p>CyberTrace — Educational Incident & Evidence Integrity Tool (Not a certified forensic suite).</p>
          <p>Built with MongoDB, Express, React & Node.js</p>
        </div>
      </footer>
    </div>
  );
};
