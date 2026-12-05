import { ArrowLeft, CheckCircle2, Clock, QrCode, Radio, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';

export const AuthLayout = ({ title, subtitle, children }) => {
  return (
    <div className="min-h-screen bg-slate-950 flex flex-col lg:flex-row relative overflow-hidden">
      {/* Ambient Background Glows */}
      <div className="pointer-events-none absolute -top-40 -left-40 h-96 w-96 rounded-full bg-brand-600/25 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-40 right-1/3 h-96 w-96 rounded-full bg-indigo-500/20 blur-3xl" />

      {/* Left Showcase Panel (Desktop) */}
      <div className="hidden lg:flex lg:w-[46%] xl:w-[48%] relative flex-col justify-between p-10 xl:p-14 text-white bg-grid-slate border-r border-white/10">
        <div>
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-xs font-semibold text-slate-300 hover:text-white transition-colors mb-10"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Home
          </Link>

          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-2xl bg-gradient-to-br from-brand-500 to-indigo-600 flex items-center justify-center font-display font-extrabold text-white text-lg shadow-lg shadow-brand-600/30">
              SQ
            </div>
            <div>
              <p className="font-display font-bold text-xl leading-none">Smart Queue</p>
              <p className="text-xs text-brand-300 mt-1">Real-Time Token Orchestration</p>
            </div>
          </div>

          <h1 className="text-3xl xl:text-4xl font-extrabold tracking-tight leading-tight mt-10">
            Skip the line. <br />
            <span className="bg-gradient-to-r from-brand-300 via-indigo-200 to-emerald-300 bg-clip-text text-transparent">
              Track every turn live.
            </span>
          </h1>
          <p className="mt-4 text-sm text-slate-300 leading-relaxed max-w-md">
            Generate QR-verified queue passes, watch dynamic wait times adjust in real time, and get
            notified the instant your counter calls you.
          </p>

          <div className="mt-8 space-y-3.5 max-w-md">
            {[
              { icon: QrCode, text: 'Instant scannable QR digital passes' },
              { icon: Radio, text: 'Zero-refresh Socket.IO live queue updates' },
              { icon: ShieldCheck, text: 'Secure Google Sign-In & role-protected desks' },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.text} className="flex items-center gap-3 text-sm text-slate-200">
                  <div className="h-8 w-8 rounded-xl bg-white/10 border border-white/10 flex items-center justify-center text-brand-300 shrink-0">
                    <Icon className="h-4 w-4" />
                  </div>
                  <span>{item.text}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Floating Live Ticket Preview */}
        <div className="mt-10 rounded-2xl bg-slate-900/90 border border-white/10 p-5 backdrop-blur-md shadow-2xl max-w-md">
          <div className="flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-400">
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
              Live Counter Feed
            </span>
            <span className="font-mono text-slate-400">Counter 02</span>
          </div>
          <div className="mt-3 flex items-center justify-between">
            <div>
              <p className="text-[11px] uppercase tracking-wider text-slate-400">Now Serving</p>
              <p className="text-3xl font-extrabold font-mono text-white mt-0.5">OPD-014</p>
            </div>
            <div className="text-right">
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 text-xs font-semibold">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Active
              </span>
              <p className="text-xs text-slate-400 mt-1.5 flex items-center justify-end gap-1">
                <Clock className="h-3 w-3" /> ~4 min avg
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Right Auth Form Panel */}
      <div className="flex-1 flex flex-col justify-center py-10 px-4 sm:px-8 lg:px-12 relative z-10 bg-slate-50 lg:rounded-l-[2rem]">
        <div className="sm:mx-auto sm:w-full sm:max-w-md">
          <div className="lg:hidden mb-6">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900 mb-5 transition-colors"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Home
            </Link>
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-brand-500 to-indigo-600 flex items-center justify-center font-display font-bold text-white shadow-md">
                SQ
              </div>
              <div>
                <p className="font-display font-bold text-lg text-slate-900 leading-none">
                  Smart Queue
                </p>
                <p className="text-xs text-slate-500 mt-0.5">Digital Token System</p>
              </div>
            </div>
          </div>

          <div className="mb-6">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              {title}
            </h2>
            {subtitle && <p className="text-sm text-slate-500 mt-1.5">{subtitle}</p>}
          </div>

          <div className="bg-white rounded-2xl shadow-elevated border border-slate-200/80 p-6 sm:p-8">
            {children}
          </div>
        </div>
      </div>
    </div>
  );
};

export default AuthLayout;
