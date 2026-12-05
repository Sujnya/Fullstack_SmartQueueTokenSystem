import { Clock, Maximize2, Minimize2, Monitor, Radio, Users } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import LoadingSpinner from '../components/LoadingSpinner';
import StatusBadge from '../components/StatusBadge';
import { useAuth } from '../hooks/useAuth';
import { useSocket } from '../hooks/useSocket';
import { useToast } from '../hooks/useToast';
import DashboardLayout from '../layouts/DashboardLayout';
import { extractErrorMessage } from '../services/api';
import { centerService } from '../services/centerService';
import { queueService } from '../services/queueService';
import { serviceService } from '../services/serviceService';

export const LiveQueuePage = () => {
  const { isAuthenticated } = useAuth();
  const { socket, connected, joinServiceRoom, leaveServiceRoom } = useSocket();
  const { toast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [centers, setCenters] = useState([]);
  const [services, setServices] = useState([]);
  const [selectedCenterId, setSelectedCenterId] = useState('');
  const [selectedServiceId, setSelectedServiceId] = useState(searchParams.get('serviceId') || '');
  const [snapshot, setSnapshot] = useState(null);
  const [loading, setLoading] = useState(true);
  const [kioskMode, setKioskMode] = useState(false);
  const [nowTime, setNowTime] = useState(() => new Date().toLocaleTimeString());

  useEffect(() => {
    const timer = setInterval(() => {
      setNowTime(new Date().toLocaleTimeString());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const loadCatalog = async () => {
      try {
        const [centersRes, servicesRes] = await Promise.all([
          centerService.getAll({ activeOnly: true }),
          serviceService.getAll({ activeOnly: true }),
        ]);
        const cList = centersRes.data || [];
        const sList = servicesRes.data || [];
        setCenters(cList);
        setServices(sList);

        const paramServiceId = searchParams.get('serviceId');
        const matchedService = sList.find((s) => s._id === paramServiceId) || sList[0];
        if (matchedService) {
          setSelectedCenterId(matchedService.serviceCenter?._id || '');
          setSelectedServiceId(matchedService._id);
        } else if (cList[0]) {
          setSelectedCenterId(cList[0]._id);
        }
      } catch (err) {
        toast.error(extractErrorMessage(err, 'Failed to load services.'));
      } finally {
        setLoading(false);
      }
    };
    loadCatalog();
  }, []);

  const fetchLiveQueue = useCallback(
    async (srvId) => {
      if (!srvId) return;
      try {
        const res = await queueService.getLive(srvId);
        setSnapshot(res.data);
      } catch (err) {
        toast.error(extractErrorMessage(err, 'Failed to load live queue.'));
      }
    },
    [toast]
  );

  useEffect(() => {
    if (!selectedServiceId) return undefined;
    fetchLiveQueue(selectedServiceId);
    joinServiceRoom(selectedServiceId);

    if (!socket) return () => leaveServiceRoom(selectedServiceId);

    const onQueueUpdated = (updatedSnapshot) => {
      if (updatedSnapshot?.service?._id === selectedServiceId) {
        setSnapshot(updatedSnapshot);
      }
    };

    const onTokenCalled = () => {
      fetchLiveQueue(selectedServiceId);
    };

    socket.on('queue:updated', onQueueUpdated);
    socket.on('token:called', onTokenCalled);

    return () => {
      leaveServiceRoom(selectedServiceId);
      socket.off('queue:updated', onQueueUpdated);
      socket.off('token:called', onTokenCalled);
    };
  }, [selectedServiceId, socket, fetchLiveQueue, joinServiceRoom, leaveServiceRoom]);

  const filteredServices = services.filter((s) => s.serviceCenter?._id === selectedCenterId);

  const handleSelectService = (srvId) => {
    setSelectedServiceId(srvId);
    setSearchParams({ serviceId: srvId });
  };

  const content = loading ? (
    <LoadingSpinner label="Connecting to live queue board..." />
  ) : (
    <div
      className={`space-y-6 ${
        kioskMode ? 'p-6 sm:p-10 bg-slate-950 min-h-screen text-white bg-grid-slate' : ''
      }`}
    >
      {/* Controls Bar */}
      <div
        className={`rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 ${
          kioskMode ? 'bg-slate-900/90 border border-slate-800 backdrop-blur-md' : 'card-surface'
        }`}
      >
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <select
            value={selectedCenterId}
            onChange={(e) => {
              const cid = e.target.value;
              setSelectedCenterId(cid);
              const first = services.find((s) => s.serviceCenter?._id === cid);
              if (first) handleSelectService(first._id);
            }}
            className={`px-3.5 py-2 rounded-xl border text-sm font-medium focus:outline-none focus:ring-2 focus:ring-brand-500/30 ${
              kioskMode
                ? 'bg-slate-800 border-slate-700 text-white'
                : 'bg-white border-slate-300 text-slate-800'
            }`}
          >
            {centers.map((c) => (
              <option key={c._id} value={c._id}>
                {c.name} ({c.city})
              </option>
            ))}
          </select>

          <select
            value={selectedServiceId}
            onChange={(e) => handleSelectService(e.target.value)}
            className={`px-3.5 py-2 rounded-xl border text-sm font-medium focus:outline-none focus:ring-2 focus:ring-brand-500/30 ${
              kioskMode
                ? 'bg-slate-800 border-slate-700 text-white'
                : 'bg-white border-slate-300 text-slate-800'
            }`}
          >
            {filteredServices.map((s) => (
              <option key={s._id} value={s._id}>
                {s.name} ({s.code})
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {kioskMode && (
            <span className="font-mono text-sm font-bold text-slate-200 px-3 py-1.5 rounded-xl bg-slate-800 border border-slate-700 tabular-nums">
              {nowTime}
            </span>
          )}

          <span
            className={`inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full ${
              connected
                ? 'bg-emerald-500/15 text-emerald-500'
                : 'bg-amber-500/15 text-amber-500'
            }`}
          >
            <Radio className="h-3.5 w-3.5 animate-pulse" />
            {connected ? 'Live Updates Active' : 'Reconnecting...'}
          </span>

          <button
            type="button"
            onClick={() => setKioskMode((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors ${
              kioskMode
                ? 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
                : 'border-slate-200 bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            {kioskMode ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
            {kioskMode ? 'Exit Display Mode' : 'Public Display Mode'}
          </button>
        </div>
      </div>

      {snapshot && (
        <>
          {/* Summary Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              {
                label: 'Currently Serving',
                val: snapshot.stats.servingCount,
                icon: Monitor,
                accent: 'text-emerald-500',
              },
              {
                label: 'Waiting in Queue',
                val: snapshot.stats.waitingCount,
                icon: Users,
                accent: 'text-amber-500',
              },
              {
                label: 'Open Counters',
                val: snapshot.stats.openCountersCount,
                icon: Radio,
                accent: 'text-brand-500',
              },
              {
                label: 'Avg Service Time',
                val: `${snapshot.stats.averageServiceMinutes} min`,
                icon: Clock,
                accent: 'text-indigo-500',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.label}
                  className={`p-5 rounded-2xl border ${
                    kioskMode
                      ? 'bg-slate-900/90 border-slate-800'
                      : 'bg-white border-slate-200/80 shadow-card'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                      {item.label}
                    </span>
                    <Icon className={`h-4 w-4 ${item.accent}`} />
                  </div>
                  <p className="text-2xl sm:text-3xl font-extrabold mt-2 tabular-nums">
                    {item.val}
                  </p>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
            {/* Now Serving Board */}
            <div
              className={`lg:col-span-3 rounded-2xl border p-6 ${
                kioskMode
                  ? 'bg-slate-900/90 border-slate-800'
                  : 'bg-white border-slate-200/80 shadow-card'
              }`}
            >
              <h2 className="text-lg font-bold flex items-center gap-2.5 mb-5">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 animate-ping" />
                Now Calling / Serving
              </h2>

              {snapshot.currentServing.length === 0 ? (
                <div className="py-12 text-center text-slate-400 text-sm rounded-2xl border border-dashed border-slate-300/40">
                  No tokens are currently being called or served for this service.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {snapshot.currentServing.map((tok) => (
                    <div
                      key={tok._id}
                      className={`p-5 rounded-2xl border-2 transition-all ${
                        tok.status === 'called'
                          ? 'border-brand-500 bg-brand-500/10 shadow-sm'
                          : 'border-emerald-500 bg-emerald-500/10 shadow-sm'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                          {tok.counter?.counterNumber || 'Counter'}
                        </span>
                        <StatusBadge status={tok.status} />
                      </div>
                      <p className="text-4xl font-extrabold font-mono mt-3 tracking-tight tabular-nums">
                        {tok.tokenNumber}
                      </p>
                      <p className="text-xs text-slate-400 mt-2">
                        {tok.counter?.name} &bull; {tok.customer?.name}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {/* Counters Strip */}
              <div className="mt-6 pt-5 border-t border-slate-200/20">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
                  Service Counters
                </h3>
                <div className="flex flex-wrap gap-2.5">
                  {snapshot.counters.map((cnt) => (
                    <div
                      key={cnt._id}
                      className={`px-3 py-2 rounded-xl border text-xs flex items-center gap-2 ${
                        kioskMode
                          ? 'bg-slate-800 border-slate-700'
                          : 'bg-slate-50 border-slate-200'
                      }`}
                    >
                      <span className="font-semibold">{cnt.counterNumber}</span>
                      <StatusBadge status={cnt.status} />
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Upcoming Waiting Queue */}
            <div
              className={`lg:col-span-2 rounded-2xl border p-6 ${
                kioskMode
                  ? 'bg-slate-900/90 border-slate-800'
                  : 'bg-white border-slate-200/80 shadow-card'
              }`}
            >
              <h2 className="text-lg font-bold mb-4">Up Next in Queue</h2>

              {snapshot.waitingQueue.length === 0 ? (
                <p className="py-10 text-center text-sm text-slate-400">
                  The waiting queue is currently empty.
                </p>
              ) : (
                <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
                  {snapshot.waitingQueue.map((item) => (
                    <div
                      key={item._id}
                      className={`flex items-center justify-between p-3.5 rounded-xl border ${
                        kioskMode
                          ? 'bg-slate-800/70 border-slate-700'
                          : 'bg-slate-50/90 border-slate-200/70'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span className="h-7 w-7 rounded-lg bg-brand-600/15 text-brand-500 font-bold text-xs flex items-center justify-center tabular-nums">
                          #{item.queuePosition}
                        </span>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-base tabular-nums">
                              {item.tokenNumber}
                            </span>
                            {item.priority !== 'normal' && <StatusBadge status={item.priority} />}
                          </div>
                          <p className="text-xs text-slate-400">{item.customer?.name}</p>
                        </div>
                      </div>
                      <span className="text-xs font-semibold text-amber-500 tabular-nums">
                        ~{item.dynamicWaitMinutes} min
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );

  if (kioskMode) {
    return content;
  }

  if (isAuthenticated) {
    return <DashboardLayout title="Live Queue Tracker">{content}</DashboardLayout>;
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="sticky top-0 z-30 bg-white/85 backdrop-blur-md border-b border-slate-200/80 h-16 px-4 sm:px-8 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2.5 font-display font-bold text-slate-900">
          <div className="h-8 w-8 rounded-xl bg-gradient-to-br from-brand-500 to-indigo-600 text-white flex items-center justify-center text-xs font-extrabold">
            SQ
          </div>
          Smart Queue Live Board
        </Link>
        <div className="flex items-center gap-3">
          <Link to="/login" className="text-sm font-semibold text-slate-700 hover:text-brand-600">
            Sign In
          </Link>
          <Link to="/register" className="btn-primary py-2">
            Book Token
          </Link>
        </div>
      </header>
      <main className="max-w-7xl mx-auto p-4 sm:p-6 lg:p-8">{content}</main>
    </div>
  );
};

export default LiveQueuePage;
