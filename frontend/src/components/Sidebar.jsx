import {
  Bell,
  Building2,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  MonitorCheck,
  PlusCircle,
  Radio,
  Settings2,
  Ticket,
  UserCircle2,
  X,
} from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useSocket } from '../hooks/useSocket';
import UserAvatar from './UserAvatar';

const NAV_BY_ROLE = {
  customer: [
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/generate-token', label: 'Generate Token', icon: PlusCircle },
    { to: '/my-tokens', label: 'My Tokens', icon: Ticket },
    { to: '/live-queue', label: 'Live Queue', icon: Radio },
    { to: '/notifications', label: 'Notifications', icon: Bell, badge: true },
    { to: '/profile', label: 'Profile', icon: UserCircle2 },
  ],
  operator: [
    { to: '/operator', label: 'Operator Desk', icon: MonitorCheck },
    { to: '/live-queue', label: 'Live Queue', icon: Radio },
    { to: '/notifications', label: 'Notifications', icon: Bell, badge: true },
    { to: '/profile', label: 'Profile', icon: UserCircle2 },
  ],
  admin: [
    { to: '/admin', label: 'Admin Overview', icon: LayoutDashboard },
    { to: '/admin/services', label: 'Services & Centers', icon: Building2 },
    { to: '/admin/counters', label: 'Counters & Staff', icon: Settings2 },
    { to: '/operator', label: 'Operator Desk', icon: MonitorCheck },
    { to: '/live-queue', label: 'Live Queue Display', icon: Radio },
    { to: '/generate-token', label: 'Issue Token', icon: ClipboardList },
    { to: '/notifications', label: 'Notifications', icon: Bell, badge: true },
    { to: '/profile', label: 'Profile', icon: UserCircle2 },
  ],
};

export const Sidebar = ({ open, onClose }) => {
  const { user, logout } = useAuth();
  const { unreadNotifications, connected } = useSocket();
  const items = NAV_BY_ROLE[user?.role] || NAV_BY_ROLE.customer;

  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/50 backdrop-blur-sm lg:hidden"
          onClick={onClose}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 w-68 bg-slate-950 text-slate-100 flex flex-col border-r border-slate-800/80 transition-transform duration-200 lg:translate-x-0 lg:static lg:z-auto w-64 shrink-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between px-5 h-16 border-b border-slate-800/80">
          <NavLink to="/" className="flex items-center gap-2.5 group">
            <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-brand-500 to-indigo-600 flex items-center justify-center font-display font-extrabold text-white shadow-md shadow-brand-600/25 group-hover:scale-105 transition-transform">
              SQ
            </div>
            <div>
              <p className="font-display font-bold text-sm leading-none text-white">Smart Queue</p>
              <p className="text-[11px] text-slate-400 mt-0.5">Token System</p>
            </div>
          </NavLink>
          <button
            type="button"
            onClick={onClose}
            className="lg:hidden text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-slate-800"
            aria-label="Close sidebar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="px-4 py-4 border-b border-slate-800/80">
          <div className="p-3 rounded-xl bg-slate-900/90 border border-slate-800/80">
            <div className="flex items-center gap-3">
              <UserAvatar user={user} size="md" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-white truncate">{user?.name}</p>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-brand-500/15 text-brand-300 text-[10px] font-semibold uppercase tracking-wider">
                    {user?.role}
                  </span>
                </div>
              </div>
            </div>
            <div className="mt-3 pt-2.5 border-t border-slate-800/80 flex items-center gap-2 text-[11px] text-slate-400">
              <span
                className={`h-2 w-2 rounded-full ${
                  connected ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
                }`}
              />
              <span>{connected ? 'Real-Time Sync Active' : 'Connecting Socket...'}</span>
            </div>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          <p className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-widest text-slate-500">
            Workspace
          </p>
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/admin' || item.to === '/dashboard' || item.to === '/operator'}
                onClick={onClose}
                className={({ isActive }) =>
                  `flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all duration-150 ${
                    isActive
                      ? 'bg-gradient-to-r from-brand-600 to-indigo-600 text-white shadow-md shadow-brand-600/20'
                      : 'text-slate-300 hover:bg-slate-900 hover:text-white'
                  }`
                }
              >
                <span className="flex items-center gap-3">
                  <Icon className="h-4 w-4 shrink-0" />
                  {item.label}
                </span>
                {item.badge && unreadNotifications > 0 && (
                  <span className="px-2 py-0.5 text-[11px] font-bold rounded-full bg-rose-500 text-white tabular-nums">
                    {unreadNotifications}
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-800/80">
          <button
            type="button"
            onClick={logout}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-slate-300 hover:bg-rose-500/10 hover:text-rose-400 transition-colors"
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </button>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
