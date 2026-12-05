import {
  ArrowRight,
  BellRing,
  Building2,
  CheckCircle2,
  Clock,
  PlusCircle,
  Radio,
  Ticket,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import EmptyState from '../components/EmptyState';
import LoadingSpinner from '../components/LoadingSpinner';
import QRCodeModal from '../components/QRCodeModal';
import StatCard from '../components/StatCard';
import TokenCard from '../components/TokenCard';
import { useAuth } from '../hooks/useAuth';
import { useSocket } from '../hooks/useSocket';
import { useToast } from '../hooks/useToast';
import DashboardLayout from '../layouts/DashboardLayout';
import { extractErrorMessage } from '../services/api';
import { centerService } from '../services/centerService';
import { tokenService } from '../services/tokenService';

export const CustomerDashboard = () => {
  const { user } = useAuth();
  const { socket, joinServiceRoom, leaveServiceRoom } = useSocket();
  const { toast } = useToast();

  const [tokens, setTokens] = useState([]);
  const [centers, setCenters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedQR, setSelectedQR] = useState(null);
  const [cancellingId, setCancellingId] = useState(null);

  const loadData = useCallback(async () => {
    try {
      const [tokensRes, centersRes] = await Promise.all([
        tokenService.getMyTokens(),
        centerService.getAll({ activeOnly: true }),
      ]);
      setTokens(tokensRes.data || []);
      setCenters(centersRes.data || []);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to load dashboard data.'));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Join Socket.IO rooms for all active token services to get real-time position updates
  const activeTokens = tokens.filter((t) => ['waiting', 'called', 'serving'].includes(t.status));
  const calledTokens = activeTokens.filter((t) => ['called', 'serving'].includes(t.status));

  useEffect(() => {
    const serviceIds = [...new Set(activeTokens.map((t) => t.service?._id).filter(Boolean))];
    serviceIds.forEach((id) => joinServiceRoom(id));

    if (!socket) return undefined;

    const handleQueueUpdate = () => {
      loadData();
    };

    socket.on('queue:updated', handleQueueUpdate);
    socket.on('token:called', handleQueueUpdate);
    socket.on('token:statusChanged', handleQueueUpdate);

    return () => {
      serviceIds.forEach((id) => leaveServiceRoom(id));
      socket.off('queue:updated', handleQueueUpdate);
      socket.off('token:called', handleQueueUpdate);
      socket.off('token:statusChanged', handleQueueUpdate);
    };
  }, [socket, activeTokens.map((t) => t.service?._id).join(',')]);

  const handleCancel = async (tokenId) => {
    try {
      setCancellingId(tokenId);
      await tokenService.cancel(tokenId);
      toast.success('Token cancelled.');
      loadData();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not cancel token.'));
    } finally {
      setCancellingId(null);
    }
  };

  const completedCount = tokens.filter((t) => t.status === 'completed').length;

  return (
    <DashboardLayout title="Customer Dashboard">
      {loading ? (
        <LoadingSpinner label="Loading your queue overview..." />
      ) : (
        <div className="space-y-6">
          {/* Welcome Banner */}
          <div className="relative overflow-hidden rounded-2xl p-6 sm:p-7 bg-gradient-to-br from-slate-900 via-brand-900 to-indigo-900 text-white shadow-elevated flex flex-col sm:flex-row sm:items-center justify-between gap-5">
            <div className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-brand-500/20 blur-2xl" />
            <div className="relative z-10">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/10 text-brand-200 text-[11px] font-semibold mb-2">
                Real-Time Queue Workspace
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                Hello, {user?.name}
              </h2>
              <p className="text-sm text-slate-300 mt-1 max-w-xl">
                Track your active queue tokens in real time, present QR passes at counters, or book
                a new spot in seconds.
              </p>
            </div>
            <div className="relative z-10 flex flex-wrap gap-3">
              <Link
                to="/generate-token"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white text-brand-700 font-semibold text-sm shadow-sm hover:bg-brand-50 transition-colors"
              >
                <PlusCircle className="h-4 w-4" />
                Generate Token
              </Link>
              <Link
                to="/live-queue"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/15 font-semibold text-sm transition-colors"
              >
                <Radio className="h-4 w-4 text-emerald-400" />
                Live Queue
              </Link>
            </div>
          </div>

          {/* Urgent Called / Serving Spotlight */}
          {calledTokens.length > 0 && (
            <div className="rounded-2xl p-4 sm:p-5 bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-fade-up">
              <div className="flex items-start gap-3.5">
                <div className="h-10 w-10 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                  <BellRing className="h-5 w-5 animate-bounce" />
                </div>
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-emerald-100">
                    Counter Calling Now
                  </p>
                  <p className="text-base sm:text-lg font-extrabold mt-0.5">
                    Token <span className="font-mono">{calledTokens[0].tokenNumber}</span> is{' '}
                    {calledTokens[0].status === 'serving' ? 'being served' : 'called'} at{' '}
                    {calledTokens[0].counter?.counterNumber || 'your counter'}!
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedQR(calledTokens[0])}
                className="px-4 py-2 rounded-xl bg-white text-emerald-700 font-semibold text-xs sm:text-sm hover:bg-emerald-50 shrink-0 shadow-xs"
              >
                Show QR Pass
              </button>
            </div>
          )}

          {/* Stats */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <StatCard
              title="Active Tokens"
              value={activeTokens.length}
              subtitle="Currently in queue or called"
              icon={Ticket}
              color="brand"
            />
            <StatCard
              title="Completed Visits"
              value={completedCount}
              subtitle={`${tokens.length} total tokens generated`}
              icon={CheckCircle2}
              color="emerald"
            />
            <StatCard
              title="Service Centers"
              value={centers.length}
              subtitle="Open for digital booking"
              icon={Building2}
              color="indigo"
            />
          </div>

          {/* Active Tokens */}
          <div>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-slate-900">Your Active Queue Tokens</h3>
              <Link
                to="/my-tokens"
                className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:text-brand-700"
              >
                View All History <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {activeTokens.length === 0 ? (
              <EmptyState
                icon={Clock}
                title="No active queue tokens"
                description="Generate a digital token for any available service center to avoid standing in physical lines."
                action={
                  <Link to="/generate-token" className="btn-primary">
                    <PlusCircle className="h-4 w-4" />
                    Book New Token
                  </Link>
                }
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {activeTokens.map((token) => (
                  <TokenCard
                    key={token._id}
                    token={token}
                    onShowQR={setSelectedQR}
                    onCancel={handleCancel}
                    cancellingId={cancellingId}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Available Service Centers */}
          <div>
            <h3 className="text-lg font-bold text-slate-900 mb-4">Available Service Centers</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {centers.map((center) => (
                <div key={center._id} className="card-interactive p-5 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold uppercase bg-brand-50 text-brand-700 border border-brand-100">
                        {center.type}
                      </span>
                      <span className="text-xs font-medium text-slate-500">
                        {center.openingTime} - {center.closingTime}
                      </span>
                    </div>
                    <h4 className="font-bold text-slate-900 mt-3">{center.name}</h4>
                    <p className="text-xs text-slate-500 mt-1">
                      {center.address}, {center.city}
                    </p>
                  </div>
                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                    <span className="text-xs text-slate-600 font-medium">
                      {center.servicesCount} Services &bull; {center.countersCount} Counters
                    </span>
                    <Link
                      to={`/generate-token?centerId=${center._id}`}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:text-brand-700"
                    >
                      Book Token <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <QRCodeModal token={selectedQR} onClose={() => setSelectedQR(null)} />
    </DashboardLayout>
  );
};

export default CustomerDashboard;
