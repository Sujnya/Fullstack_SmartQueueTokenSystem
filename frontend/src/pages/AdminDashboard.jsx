import {
  Activity,
  Ban,
  Building2,
  CheckCircle2,
  Clock,
  Layers,
  Search,
  ShieldCheck,
  Ticket,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import LoadingSpinner from '../components/LoadingSpinner';
import StatCard from '../components/StatCard';
import StatusBadge from '../components/StatusBadge';
import UserAvatar from '../components/UserAvatar';
import { useSocket } from '../hooks/useSocket';
import { useToast } from '../hooks/useToast';
import DashboardLayout from '../layouts/DashboardLayout';
import { adminService } from '../services/adminService';
import { extractErrorMessage } from '../services/api';
import { centerService } from '../services/centerService';
import { queueService } from '../services/queueService';

export const AdminDashboard = () => {
  const { socket } = useSocket();
  const { toast } = useToast();

  const [centers, setCenters] = useState([]);
  const [selectedCenter, setSelectedCenter] = useState('');
  const [stats, setStats] = useState(null);
  const [tokens, setTokens] = useState([]);
  const [users, setUsers] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [userSearch, setUserSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const loadAdminData = useCallback(async () => {
    try {
      const params = selectedCenter ? { serviceCenterId: selectedCenter } : {};
      const tokenParams = {
        ...params,
        ...(statusFilter ? { status: statusFilter } : {}),
      };

      const [centersRes, statsRes, tokensRes, usersRes] = await Promise.all([
        centerService.getAll(),
        adminService.getStats(params),
        adminService.getTokens(tokenParams),
        adminService.getUsers(),
      ]);

      setCenters(centersRes.data || []);
      setStats(statsRes.data);
      setTokens(tokensRes.data || []);
      setUsers(usersRes.data || []);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to load admin analytics.'));
    } finally {
      setLoading(false);
    }
  }, [selectedCenter, statusFilter, toast]);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  useEffect(() => {
    if (!socket) return undefined;
    const refresh = () => loadAdminData();
    socket.on('queue:updated', refresh);
    return () => socket.off('queue:updated', refresh);
  }, [socket, loadAdminData]);

  const handleTogglePriorityUser = async (userObj) => {
    try {
      await adminService.updateUser(userObj._id, {
        isPriorityEligible: !userObj.isPriorityEligible,
      });
      toast.success(
        `${userObj.name} priority authorization ${
          !userObj.isPriorityEligible ? 'enabled' : 'disabled'
        }.`
      );
      loadAdminData();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to update user priority access.'));
    }
  };

  const handleUpgradePriority = async (tokenId, priority) => {
    try {
      await queueService.updatePriority(tokenId, {
        priority,
        priorityReason: 'Admin authorized priority',
      });
      toast.success(`Token priority set to ${priority}.`);
      loadAdminData();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not update token priority.'));
    }
  };

  const overview = stats?.overview || {};
  const filteredUsers = users.filter((u) => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      u.name?.toLowerCase().includes(q) ||
      u.email?.toLowerCase().includes(q) ||
      u.role?.toLowerCase().includes(q)
    );
  });

  return (
    <DashboardLayout title="Administrator Dashboard">
      {loading ? (
        <LoadingSpinner label="Loading system analytics..." />
      ) : (
        <div className="space-y-6">
          {/* Top Action & Filter Bar */}
          <div className="card-surface p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <select
                value={selectedCenter}
                onChange={(e) => setSelectedCenter(e.target.value)}
                className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white font-medium focus:outline-none focus:border-brand-500"
              >
                <option value="">All Service Centers</option>
                {centers.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name} ({c.code})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap gap-2">
              <Link to="/admin/services" className="btn-primary text-xs py-2">
                Manage Services & Centers
              </Link>
              <Link to="/admin/counters" className="btn-secondary text-xs py-2">
                Manage Counters & Operators
              </Link>
            </div>
          </div>

          {/* KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              title="Today's Total Tokens"
              value={overview.totalTodayTokens ?? 0}
              subtitle={`${overview.activeQueueCount ?? 0} active in queue`}
              icon={Ticket}
              color="brand"
            />
            <StatCard
              title="Completed Today"
              value={overview.completed ?? 0}
              subtitle={`Avg service: ${overview.averageServiceMinutes ?? 0} min`}
              icon={CheckCircle2}
              color="emerald"
            />
            <StatCard
              title="Skipped / Cancelled"
              value={(overview.skipped ?? 0) + (overview.cancelled ?? 0)}
              subtitle={`${overview.skipped ?? 0} skipped · ${overview.cancelled ?? 0} cancelled`}
              icon={Ban}
              color="rose"
            />
            <StatCard
              title="Active Infrastructure"
              value={`${overview.openCounters ?? 0}/${overview.totalCounters ?? 0}`}
              subtitle={`${overview.totalCenters ?? 0} centers · ${overview.totalServices ?? 0} services`}
              icon={Building2}
              color="indigo"
            />
          </div>

          {/* Daily Queue Sessions */}
          <div className="card-surface p-6">
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2 mb-4">
              <Layers className="h-5 w-5 text-brand-600" />
              Active Daily Queue Sessions ({stats?.sessionDate})
            </h2>
            {!stats?.sessions?.length ? (
              <p className="text-sm text-slate-500">No queue sessions created today yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                      <th className="py-2.5 pr-4">Center</th>
                      <th className="py-2.5 pr-4">Service</th>
                      <th className="py-2.5 pr-4">Total</th>
                      <th className="py-2.5 pr-4">Completed</th>
                      <th className="py-2.5 pr-4">Skipped</th>
                      <th className="py-2.5 pr-4">Cancelled</th>
                      <th className="py-2.5">Avg Time</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {stats.sessions.map((s) => (
                      <tr key={s._id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3 pr-4 font-medium text-slate-900">
                          {s.serviceCenter?.name}
                        </td>
                        <td className="py-3 pr-4 text-slate-700">
                          {s.service?.name} ({s.service?.code})
                        </td>
                        <td className="py-3 pr-4 font-bold tabular-nums">{s.totalTokens}</td>
                        <td className="py-3 pr-4 text-emerald-600 font-semibold tabular-nums">
                          {s.completedTokens}
                        </td>
                        <td className="py-3 pr-4 text-orange-600 tabular-nums">{s.skippedTokens}</td>
                        <td className="py-3 pr-4 text-rose-600 tabular-nums">{s.cancelledTokens}</td>
                        <td className="py-3 text-slate-600 tabular-nums">
                          {s.averageServiceMinutes} min
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* All Tokens Table */}
          <div className="card-surface p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <h2 className="text-lg font-bold text-slate-900">Queue & Token Explorer</h2>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-medium bg-white"
              >
                <option value="">All Statuses</option>
                <option value="waiting">Waiting</option>
                <option value="called">Called</option>
                <option value="serving">Serving</option>
                <option value="completed">Completed</option>
                <option value="skipped">Skipped</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>

            {tokens.length === 0 ? (
              <p className="text-sm text-slate-500">No tokens matching current filters.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 uppercase">
                      <th className="py-2.5 pr-3">Token</th>
                      <th className="py-2.5 pr-3">Customer</th>
                      <th className="py-2.5 pr-3">Service</th>
                      <th className="py-2.5 pr-3">Counter</th>
                      <th className="py-2.5 pr-3">Priority</th>
                      <th className="py-2.5 pr-3">Status</th>
                      <th className="py-2.5">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {tokens.slice(0, 30).map((t) => (
                      <tr key={t._id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-2.5 pr-3 font-mono font-bold text-slate-900">
                          {t.tokenNumber}
                        </td>
                        <td className="py-2.5 pr-3 text-slate-700">{t.customer?.name}</td>
                        <td className="py-2.5 pr-3 text-slate-600">
                          {t.serviceCenter?.code} / {t.service?.code}
                        </td>
                        <td className="py-2.5 pr-3 text-slate-600">
                          {t.counter?.counterNumber || '—'}
                        </td>
                        <td className="py-2.5 pr-3">
                          <StatusBadge status={t.priority} />
                        </td>
                        <td className="py-2.5 pr-3">
                          <StatusBadge status={t.status} />
                        </td>
                        <td className="py-2.5">
                          {['waiting', 'skipped'].includes(t.status) && t.priority === 'normal' && (
                            <button
                              type="button"
                              onClick={() => handleUpgradePriority(t._id, 'priority')}
                              className="text-brand-600 hover:underline font-semibold"
                            >
                              Authorize Priority
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* User Priority Authorization & Roles */}
            <div className="card-surface p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-brand-600" />
                  User & Priority Access ({filteredUsers.length})
                </h3>
                <div className="relative">
                  <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-2" />
                  <input
                    type="text"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Filter users..."
                    className="pl-8 pr-2.5 py-1.5 rounded-xl border border-slate-200 text-xs bg-white focus:outline-none focus:border-brand-500 w-40"
                  />
                </div>
              </div>
              <div className="space-y-2.5 max-h-80 overflow-y-auto">
                {filteredUsers.map((u) => (
                  <div
                    key={u._id}
                    className="p-3 rounded-xl border border-slate-200/80 flex items-center justify-between gap-3 hover:bg-slate-50/60 transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <UserAvatar user={u} size="sm" />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 truncate">{u.name}</p>
                        <p className="text-xs text-slate-500 truncate">
                          {u.email} &bull; <span className="capitalize font-medium">{u.role}</span>
                          {u.authProvider && u.authProvider !== 'local' && (
                            <span className="ml-1.5 px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[10px] font-semibold">
                              Google
                            </span>
                          )}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleTogglePriorityUser(u)}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold shrink-0 border transition-colors ${
                        u.isPriorityEligible
                          ? 'bg-purple-50 border-purple-200 text-purple-700'
                          : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {u.isPriorityEligible ? 'Priority Authorized' : 'Grant Priority'}
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Recent Activity Logs */}
            <div className="card-surface p-6">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2 mb-4">
                <Activity className="h-4 w-4 text-emerald-600" />
                Recent System Activity Logs
              </h3>
              <div className="space-y-2.5 max-h-80 overflow-y-auto">
                {(stats?.recentLogs || []).map((log) => (
                  <div
                    key={log._id}
                    className="p-3 rounded-xl bg-slate-50 border border-slate-200/60 flex items-start justify-between gap-3"
                  >
                    <div>
                      <p className="text-xs font-bold text-slate-800">{log.action}</p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        By {log.actor?.name || 'System'} ({log.actorRole})
                      </p>
                    </div>
                    <span className="text-[11px] text-slate-400 flex items-center gap-1 shrink-0">
                      <Clock className="h-3 w-3" />
                      {new Date(log.createdAt).toLocaleTimeString()}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
};

export default AdminDashboard;
