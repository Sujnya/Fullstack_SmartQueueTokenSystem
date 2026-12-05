import {
  ArrowRight,
  BellRing,
  Building2,
  CheckCircle2,
  Clock,
  MonitorCheck,
  QrCode,
  Radio,
  ShieldCheck,
  Sparkles,
  Ticket,
  Users,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { centerService } from '../services/centerService';

export const LandingPage = () => {
  const { isAuthenticated, user } = useAuth();
  const [centers, setCenters] = useState([]);

  useEffect(() => {
    centerService
      .getAll({ activeOnly: true })
      .then((res) => setCenters(res.data || []))
      .catch(() => {});
  }, []);

  const dashboardPath =
    user?.role === 'admin' ? '/admin' : user?.role === 'operator' ? '/operator' : '/dashboard';

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 bg-white/85 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5 group">
            <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-brand-500 to-indigo-600 flex items-center justify-center font-display font-extrabold text-white shadow-sm shadow-brand-600/20 group-hover:scale-105 transition-transform">
              SQ
            </div>
            <span className="font-display font-bold text-lg text-slate-900">Smart Queue</span>
          </Link>

          <nav className="flex items-center gap-2 sm:gap-3">
            <Link
              to="/live-queue"
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-100 transition-colors"
            >
              <Radio className="h-4 w-4 text-emerald-500" />
              Live Queues
            </Link>

            {isAuthenticated ? (
              <Link to={dashboardPath} className="btn-primary">
                Go to Dashboard
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
                >
                  Sign In
                </Link>
                <Link to="/register" className="btn-primary">
                  Get Started
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-slate-950 text-white py-16 sm:py-24 bg-grid-slate">
        {/* Ambient Glows */}
        <div className="pointer-events-none absolute -top-32 left-1/4 h-96 w-96 rounded-full bg-brand-600/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 right-10 h-96 w-96 rounded-full bg-indigo-500/20 blur-3xl" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-7">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-brand-500/15 border border-brand-400/30 text-brand-200 text-xs font-semibold mb-6">
                <Sparkles className="h-3.5 w-3.5 text-brand-300" />
                Real-Time MERN Queue & Token Orchestration
              </div>
              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.08]">
                Eliminate Physical Crowds with{' '}
                <span className="bg-gradient-to-r from-brand-300 via-indigo-200 to-emerald-300 bg-clip-text text-transparent">
                  Smart Digital Tokens.
                </span>
              </h1>
              <p className="mt-6 text-base sm:text-lg text-slate-300 leading-relaxed max-w-2xl">
                Book digital tokens online or sign in instantly with Google for hospitals, banks,
                campuses, and citizen centers. Track live counter progress, dynamic waiting times,
                and QR-verified calls in real time.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <Link
                  to={isAuthenticated ? '/generate-token' : '/register'}
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-gradient-to-r from-brand-600 to-indigo-600 hover:from-brand-500 hover:to-indigo-500 text-white font-semibold shadow-lg shadow-brand-600/30 transition-all"
                >
                  {isAuthenticated ? 'Generate a Token' : 'Create Free Account'}
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  to="/live-queue"
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-white/10 hover:bg-white/15 text-white font-semibold border border-white/15 backdrop-blur-sm transition-all"
                >
                  <Radio className="h-4 w-4 text-emerald-400" />
                  View Live Queue Display
                </Link>
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-6 text-xs text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  1-Click Google Sign-In
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  Socket.IO Live Sync
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  QR Pass Verification
                </span>
              </div>
            </div>

            {/* Interactive Live Board Mock Preview */}
            <div className="lg:col-span-5">
              <div className="rounded-3xl bg-slate-900/90 border border-white/10 p-6 shadow-2xl backdrop-blur-md space-y-5">
                <div className="flex items-center justify-between border-b border-white/10 pb-4">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-emerald-400 animate-ping" />
                    <span className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                      Live Queue Board
                    </span>
                  </div>
                  <span className="text-xs font-mono text-slate-400">City General OPD</span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="p-4 rounded-2xl bg-brand-500/15 border border-brand-400/30">
                    <p className="text-[11px] uppercase tracking-wider text-brand-200 font-semibold">
                      Counter 1 &bull; Serving
                    </p>
                    <p className="text-3xl font-extrabold font-mono text-white mt-1.5">OPD-014</p>
                    <p className="text-[11px] text-slate-300 mt-1">General Consultation</p>
                  </div>
                  <div className="p-4 rounded-2xl bg-emerald-500/15 border border-emerald-400/30">
                    <p className="text-[11px] uppercase tracking-wider text-emerald-200 font-semibold">
                      Counter 2 &bull; Calling
                    </p>
                    <p className="text-3xl font-extrabold font-mono text-white mt-1.5">OPD-015</p>
                    <p className="text-[11px] text-slate-300 mt-1">Priority Desk</p>
                  </div>
                </div>

                <div className="rounded-2xl bg-slate-950/70 border border-white/10 p-4 space-y-2.5">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span className="font-semibold text-slate-200">Up Next in Queue</span>
                    <span className="inline-flex items-center gap-1 text-amber-300 font-semibold">
                      <Clock className="h-3.5 w-3.5" /> ~4 min/token
                    </span>
                  </div>
                  {[
                    { num: 'OPD-016', pos: '#1', eta: '~4 min', priority: true },
                    { num: 'OPD-017', pos: '#2', eta: '~8 min', priority: false },
                  ].map((row) => (
                    <div
                      key={row.num}
                      className="flex items-center justify-between px-3 py-2 rounded-xl bg-white/5 border border-white/5"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-brand-500/20 text-brand-300">
                          {row.pos}
                        </span>
                        <span className="font-mono font-bold text-sm text-white">{row.num}</span>
                        {row.priority && (
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-200">
                            Priority
                          </span>
                        )}
                      </div>
                      <span className="text-xs font-medium text-slate-300">{row.eta}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="py-14 bg-white border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-xl mx-auto mb-10">
            <span className="text-xs font-bold uppercase tracking-widest text-brand-600">
              Simple 3-Step Flow
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1.5">
              From Sign-In to Counter in Minutes
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                step: '01',
                icon: Ticket,
                title: 'Select Center & Service',
                desc: 'Sign in with Google or email, pick your service center, and inspect live queue lengths.',
              },
              {
                step: '02',
                icon: QrCode,
                title: 'Receive QR Digital Pass',
                desc: 'Get a daily-scoped token with scannable QR verification and rolling wait-time ETA.',
              },
              {
                step: '03',
                icon: Users,
                title: 'Arrive Right On Time',
                desc: 'Watch real-time Socket.IO counter updates and receive alerts when your turn approaches.',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.step}
                  className="p-6 rounded-2xl bg-slate-50/80 border border-slate-200/80 relative"
                >
                  <div className="flex items-center justify-between mb-4">
                    <div className="h-11 w-11 rounded-xl bg-brand-600 text-white flex items-center justify-center shadow-sm shadow-brand-600/20">
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="text-2xl font-display font-extrabold text-slate-200">
                      {item.step}
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-slate-900">{item.title}</h3>
                  <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Core Capabilities */}
      <section className="py-16 sm:py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <h2 className="text-3xl font-extrabold text-slate-900">
            Built for Every Role in the Queue
          </h2>
          <p className="text-slate-600 mt-3">
            Seamless real-time coordination between customers, counter operators, and center
            administrators.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[
            {
              icon: QrCode,
              title: 'QR-Verified Digital Tokens',
              desc: 'Unique daily scoped tokens with scannable QR codes and instant duplicate prevention.',
              color: 'bg-brand-50 text-brand-600 ring-brand-100',
            },
            {
              icon: Radio,
              title: 'Live Socket.IO Updates',
              desc: 'Zero-refresh queue screens update instantly when counters call, serve, skip, or transfer tokens.',
              color: 'bg-emerald-50 text-emerald-600 ring-emerald-100',
            },
            {
              icon: Clock,
              title: 'Dynamic Wait Estimation',
              desc: 'Estimates adapt automatically using rolling completed service durations and open counter counts.',
              color: 'bg-amber-50 text-amber-600 ring-amber-100',
            },
            {
              icon: BellRing,
              title: 'Approaching & Call Alerts',
              desc: 'Instant in-app and Nodemailer email notifications when your turn is approaching or called.',
              color: 'bg-indigo-50 text-indigo-600 ring-indigo-100',
            },
            {
              icon: MonitorCheck,
              title: 'Atomic Counter Operations',
              desc: 'Prevents two operators from calling the same token concurrently, with skip, recall & transfer.',
              color: 'bg-purple-50 text-purple-600 ring-purple-100',
            },
            {
              icon: ShieldCheck,
              title: 'Authorized Priority & RBAC',
              desc: 'Role-protected dashboards and authorized priority lanes for medical, senior, or urgent cases.',
              color: 'bg-rose-50 text-rose-600 ring-rose-100',
            },
          ].map((feat) => {
            const Icon = feat.icon;
            return (
              <div key={feat.title} className="card-interactive p-6">
                <div
                  className={`h-11 w-11 rounded-xl flex items-center justify-center ring-1 ${feat.color}`}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="text-lg font-bold text-slate-900 mt-4">{feat.title}</h3>
                <p className="text-sm text-slate-600 mt-2 leading-relaxed">{feat.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Active Service Centers Preview */}
      {centers.length > 0 && (
        <section className="py-14 bg-white border-t border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
              <div>
                <h2 className="text-2xl font-extrabold text-slate-900">Active Service Centers</h2>
                <p className="text-sm text-slate-500 mt-1">
                  Live centers currently accepting digital queue tokens.
                </p>
              </div>
              <Link
                to="/live-queue"
                className="text-sm font-semibold text-brand-600 hover:text-brand-700 inline-flex items-center gap-1"
              >
                Explore live queues <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
              {centers.slice(0, 4).map((center) => (
                <div key={center._id} className="card-interactive p-5 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold uppercase bg-brand-50 text-brand-700 border border-brand-100">
                        {center.type}
                      </span>
                      <span className="text-xs font-mono text-slate-400">{center.code}</span>
                    </div>
                    <h3 className="font-bold text-slate-900 mt-3 flex items-start gap-2">
                      <Building2 className="h-4 w-4 text-slate-400 shrink-0 mt-1" />
                      <span>{center.name}</span>
                    </h3>
                    <p className="text-xs text-slate-500 mt-1.5">{center.city}</p>
                  </div>
                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
                    <span className="flex items-center gap-1 font-medium">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                      {center.servicesCount || 0} Services
                    </span>
                    <span>{center.countersCount || 0} Counters</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      <footer className="mt-auto bg-slate-950 text-slate-400 py-8 border-t border-slate-900">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-2 text-slate-300 font-semibold">
            <span className="h-6 w-6 rounded-lg bg-brand-600 text-white flex items-center justify-center text-[10px] font-bold">
              SQ
            </span>
            Smart Queue Token System &copy; {new Date().getFullYear()}
          </div>
          <div className="flex items-center gap-5">
            <Link to="/live-queue" className="hover:text-white transition-colors">
              Live Board
            </Link>
            <Link to="/login" className="hover:text-white transition-colors">
              Sign In
            </Link>
            <Link to="/register" className="hover:text-white transition-colors">
              Register
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default LandingPage;
