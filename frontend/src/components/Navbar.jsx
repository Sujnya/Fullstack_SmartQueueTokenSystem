import { Bell, Menu, PlusCircle, Radio } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useSocket } from '../hooks/useSocket';
import UserAvatar from './UserAvatar';

export const Navbar = ({ title, onOpenSidebar }) => {
  const { user } = useAuth();
  const { unreadNotifications } = useSocket();

  const todayLabel = new Date().toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });

  return (
    <header className="sticky top-0 z-30 h-16 bg-white/85 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenSidebar}
          className="lg:hidden p-2 rounded-xl text-slate-600 hover:bg-slate-100 transition-colors"
          aria-label="Open navigation"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="min-w-0">
          <h1 className="text-lg sm:text-xl font-bold text-slate-900 truncate leading-tight">
            {title}
          </h1>
          <p className="hidden sm:block text-[11px] text-slate-400 font-medium">{todayLabel}</p>
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-3">
        {user?.role === 'customer' && (
          <Link
            to="/generate-token"
            className="hidden md:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-brand-50 hover:bg-brand-100 text-brand-700 text-xs font-semibold transition-colors"
          >
            <PlusCircle className="h-3.5 w-3.5" />
            New Token
          </Link>
        )}

        <Link
          to="/live-queue"
          className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 text-xs font-semibold transition-colors"
        >
          <Radio className="h-3.5 w-3.5 text-emerald-500" />
          Live Board
        </Link>

        <Link
          to="/notifications"
          className="relative p-2 rounded-xl text-slate-600 hover:bg-slate-100 transition-colors"
          aria-label="Notifications"
        >
          <Bell className="h-5 w-5" />
          {unreadNotifications > 0 && (
            <span className="absolute top-0.5 right-0.5 h-4 min-w-4 px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-white tabular-nums">
              {unreadNotifications > 9 ? '9+' : unreadNotifications}
            </span>
          )}
        </Link>

        <Link
          to="/profile"
          className="hidden sm:flex items-center gap-2.5 pl-3 border-l border-slate-200 hover:opacity-85 transition-opacity"
        >
          <UserAvatar user={user} size="sm" />
          <div className="text-left leading-tight">
            <p className="text-xs font-semibold text-slate-900 max-w-[140px] truncate">
              {user?.name}
            </p>
            <p className="text-[11px] text-slate-500 capitalize">{user?.role}</p>
          </div>
        </Link>
      </div>
    </header>
  );
};

export default Navbar;
