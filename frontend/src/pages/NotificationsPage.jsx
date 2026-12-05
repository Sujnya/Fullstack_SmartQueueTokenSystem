import { Bell, CheckCheck, CircleDot } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import EmptyState from '../components/EmptyState';
import LoadingSpinner from '../components/LoadingSpinner';
import { useSocket } from '../hooks/useSocket';
import { useToast } from '../hooks/useToast';
import DashboardLayout from '../layouts/DashboardLayout';
import { extractErrorMessage } from '../services/api';
import { notificationService } from '../services/notificationService';

export const NotificationsPage = () => {
  const { socket, setUnreadNotifications } = useSocket();
  const { toast } = useToast();

  const [notifications, setNotifications] = useState([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);

  const loadNotifications = useCallback(async () => {
    try {
      const params = filter === 'unread' ? { unreadOnly: true } : {};
      const res = await notificationService.getAll(params);
      setNotifications(res.data || []);
      setUnreadNotifications(res.unreadCount || 0);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to load notifications.'));
    } finally {
      setLoading(false);
    }
  }, [filter, setUnreadNotifications, toast]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  useEffect(() => {
    if (!socket) return undefined;
    const onNew = () => loadNotifications();
    socket.on('notification:new', onNew);
    return () => socket.off('notification:new', onNew);
  }, [socket, loadNotifications]);

  const handleMarkRead = async (id) => {
    try {
      await notificationService.markAsRead(id);
      loadNotifications();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not mark notification as read.'));
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await notificationService.markAllAsRead();
      toast.success('All notifications marked as read.');
      loadNotifications();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to mark all read.'));
    }
  };

  return (
    <DashboardLayout title="Notifications">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div className="inline-flex bg-white border border-slate-200 rounded-xl p-1 shadow-xs">
          {['all', 'unread'].map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`px-4 py-1.5 rounded-lg text-xs font-semibold capitalize transition-all ${
                filter === tab
                  ? 'bg-brand-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={handleMarkAllRead}
          className="btn-secondary text-xs py-2"
        >
          <CheckCheck className="h-4 w-4 text-emerald-600" />
          Mark All Read
        </button>
      </div>

      {loading ? (
        <LoadingSpinner label="Loading notifications..." />
      ) : notifications.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="You're all caught up"
          description="Real-time alerts for token generation, approaching turn, counter calls, and transfers will appear here."
        />
      ) : (
        <div className="space-y-3">
          {notifications.map((n) => (
            <div
              key={n._id}
              className={`card-surface p-5 flex items-start justify-between gap-4 transition-colors ${
                !n.isRead ? 'border-brand-300 bg-brand-50/30' : ''
              }`}
            >
              <div className="flex items-start gap-3">
                <CircleDot
                  className={`h-4 w-4 mt-1 shrink-0 ${
                    !n.isRead ? 'text-brand-600' : 'text-slate-300'
                  }`}
                />
                <div>
                  <p className="text-sm font-bold text-slate-900">{n.title}</p>
                  <p className="text-sm text-slate-600 mt-1">{n.message}</p>
                  <p className="text-[11px] text-slate-400 mt-2">
                    {new Date(n.createdAt).toLocaleString()} &bull;{' '}
                    <span className="capitalize">{n.type.replace('_', ' ')}</span>
                  </p>
                </div>
              </div>

              {!n.isRead && (
                <button
                  type="button"
                  onClick={() => handleMarkRead(n._id)}
                  className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 shrink-0"
                >
                  Mark Read
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </DashboardLayout>
  );
};

export default NotificationsPage;
