import {
  AlertCircle,
  ArrowRightLeft,
  Camera,
  CheckCircle2,
  Loader2,
  Megaphone,
  PauseCircle,
  PlayCircle,
  Power,
  QrCode,
  RotateCcw,
  Search,
  SkipForward,
  Users,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import EmptyState from '../components/EmptyState';
import LoadingSpinner from '../components/LoadingSpinner';
import QRScannerModal from '../components/QRScannerModal';
import StatCard from '../components/StatCard';
import StatusBadge from '../components/StatusBadge';
import { useAuth } from '../hooks/useAuth';
import { useSocket } from '../hooks/useSocket';
import { useToast } from '../hooks/useToast';
import DashboardLayout from '../layouts/DashboardLayout';
import { extractErrorMessage } from '../services/api';
import { counterService } from '../services/counterService';
import { queueService } from '../services/queueService';
import { tokenService } from '../services/tokenService';

export const OperatorDashboard = () => {
  const { user } = useAuth();
  const { socket, joinServiceRoom, leaveServiceRoom } = useSocket();
  const { toast } = useToast();

  const [counters, setCounters] = useState([]);
  const [activeCounter, setActiveCounter] = useState(null);
  const [selectedServiceId, setSelectedServiceId] = useState('all');
  const [serviceSnapshots, setServiceSnapshots] = useState({});
  const [dailyActivity, setDailyActivity] = useState({ sessions: [], recentTokens: [] });
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState(false);

  const [verifyInput, setVerifyInput] = useState('');
  const [verifyResult, setVerifyResult] = useState(null);
  const [verifyError, setVerifyError] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);

  const [transferTokenObj, setTransferTokenObj] = useState(null);
  const [targetCounterId, setTargetCounterId] = useState('');
  const [transferNotes, setTransferNotes] = useState('');

  const loadWorkspace = useCallback(async () => {
    try {
      const [allCountersRes, myCounterRes, activityRes] = await Promise.all([
        counterService.getAll(),
        counterService.getMyCounter(),
        queueService.getDailyActivity(),
      ]);

      const allCounters = allCountersRes.data || [];
      setCounters(allCounters);
      setDailyActivity(activityRes.data || { sessions: [], recentTokens: [] });

      let chosen = myCounterRes.data;
      if (!chosen && user?.role === 'admin' && allCounters.length > 0) {
        chosen = allCounters[0];
      }
      setActiveCounter(chosen);

      if (chosen?.services?.length > 0) {
        setSelectedServiceId((prev) => {
          if (prev === 'all' && chosen.services.length > 1) return 'all';
          if (chosen.services.some((s) => s._id === prev)) return prev;
          return chosen.services.length > 1 ? 'all' : chosen.services[0]._id;
        });
      }
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to load operator workspace.'));
    } finally {
      setLoading(false);
    }
  }, [user?.role, toast]);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  const counterServiceIds = activeCounter?.services?.map((s) => s._id).filter(Boolean) || [];

  const loadQueueSnapshots = useCallback(async (srvIds) => {
    if (!srvIds?.length) {
      setServiceSnapshots({});
      return;
    }
    try {
      const results = await Promise.all(srvIds.map((id) => queueService.getLive(id)));
      const nextMap = {};
      results.forEach((res) => {
        if (res?.data?.service?._id) {
          nextMap[res.data.service._id] = res.data;
        }
      });
      setServiceSnapshots(nextMap);
    } catch {
      // ignore transient error
    }
  }, []);

  useEffect(() => {
    if (!counterServiceIds.length) return undefined;
    loadQueueSnapshots(counterServiceIds);
    counterServiceIds.forEach((id) => joinServiceRoom(id));

    if (!socket) return () => counterServiceIds.forEach((id) => leaveServiceRoom(id));

    const onUpdate = () => {
      loadQueueSnapshots(counterServiceIds);
      loadWorkspace();
    };

    socket.on('queue:updated', onUpdate);
    socket.on('token:called', onUpdate);

    return () => {
      counterServiceIds.forEach((id) => leaveServiceRoom(id));
      socket.off('queue:updated', onUpdate);
      socket.off('token:called', onUpdate);
    };
  }, [counterServiceIds.join(','), socket, joinServiceRoom, leaveServiceRoom, loadQueueSnapshots, loadWorkspace]);

  const relevantSnapshots =
    selectedServiceId && selectedServiceId !== 'all'
      ? [serviceSnapshots[selectedServiceId]].filter(Boolean)
      : counterServiceIds.map((id) => serviceSnapshots[id]).filter(Boolean);

  const aggregatedWaiting = relevantSnapshots
    .flatMap((snap) =>
      (snap.waitingQueue || []).map((item) => ({
        ...item,
        service: item.service || snap.service,
      }))
    )
    .sort((a, b) => {
      const pDiff = (b.priorityWeight || 1) - (a.priorityWeight || 1);
      if (pDiff !== 0) return pDiff;
      return new Date(a.createdAt) - new Date(b.createdAt);
    });

  const aggregatedSkipped = relevantSnapshots
    .flatMap((snap) =>
      (snap.skippedTokens || []).map((item) => ({
        ...item,
        service: item.service || snap.service,
      }))
    )
    .sort((a, b) => new Date(b.skippedAt || 0) - new Date(a.skippedAt || 0));

  const aggregatedServing = relevantSnapshots.flatMap((snap) => snap.currentServing || []);

  const totalCompletedToday = relevantSnapshots.reduce(
    (sum, snap) => sum + (snap.session?.completedTokens ?? 0),
    0
  );

  const avgServiceMinutes = relevantSnapshots.length
    ? Math.round(
        relevantSnapshots.reduce(
          (sum, snap) => sum + (snap.stats?.averageServiceMinutes ?? 10),
          0
        ) / relevantSnapshots.length
      )
    : 10;

  const queueSnapshot = {
    waitingQueue: aggregatedWaiting,
    skippedTokens: aggregatedSkipped,
    currentServing: aggregatedServing,
    stats: {
      waitingCount: aggregatedWaiting.length,
      averageServiceMinutes: avgServiceMinutes,
    },
    session: {
      completedTokens: totalCompletedToday,
    },
  };

  const currentToken =
    activeCounter?.currentToken ||
    queueSnapshot.currentServing.find((t) => t.counter?._id === activeCounter?._id) ||
    null;

  const runQueueAction = async (fn, successMsg) => {
    try {
      setBusyAction(true);
      await fn();
      toast.success(successMsg);
      await loadWorkspace();
      if (counterServiceIds.length) await loadQueueSnapshots(counterServiceIds);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Action failed.'));
    } finally {
      setBusyAction(false);
    }
  };

  const handleToggleStatus = (status) =>
    runQueueAction(
      () => counterService.updateStatus(activeCounter._id, status),
      `Counter marked ${status}.`
    );

  const handleCallNext = () =>
    runQueueAction(
      () =>
        queueService.callNext({
          counterId: activeCounter._id,
          serviceId:
            selectedServiceId && selectedServiceId !== 'all' ? selectedServiceId : undefined,
        }),
      'Next token called!'
    );

  const handleServe = () =>
    runQueueAction(() => queueService.markServing(currentToken._id), 'Token marked as serving.');

  const handleComplete = () =>
    runQueueAction(() => queueService.complete(currentToken._id), 'Service completed!');

  const handleSkip = () =>
    runQueueAction(() => queueService.skip(currentToken._id), 'Token marked as skipped.');

  const handleRecall = (tokenId) =>
    runQueueAction(
      () => queueService.recall(tokenId, { counterId: activeCounter._id }),
      'Skipped token recalled!'
    );

  const handleTransferSubmit = async (e) => {
    e.preventDefault();
    if (!transferTokenObj || !targetCounterId) return;
    await runQueueAction(
      () =>
        queueService.transfer(transferTokenObj._id, {
          targetCounterId,
          notes: transferNotes,
        }),
      'Token transferred to target counter.'
    );
    setTransferTokenObj(null);
    setTargetCounterId('');
    setTransferNotes('');
  };

  const verifyTokenCode = useCallback(
    async (codeToVerify) => {
      const trimmed = (codeToVerify || '').trim();
      if (!trimmed) return;

      setVerifyError('');
      try {
        setVerifying(true);
        const res = await tokenService.verify(trimmed);
        setVerifyResult(res.data);

        if (res.data.valid) {
          toast.success(`Verified ${res.data.token.tokenNumber} — Valid for today!`);
        } else {
          toast.warning(
            `Token ${res.data.token.tokenNumber} is ${res.data.status} (inactive or expired).`
          );
        }
      } catch (err) {
        const msg = extractErrorMessage(err, 'Token verification failed.');
        setVerifyResult(null);
        setVerifyError(msg);
        toast.error(msg);
      } finally {
        setVerifying(false);
      }
    },
    [toast]
  );

  const handleVerify = async (e) => {
    e.preventDefault();
    await verifyTokenCode(verifyInput);
  };

  const handleScannedQRCode = useCallback(
    async (verificationCode) => {
      setScannerOpen(false);
      setVerifyInput(verificationCode);
      await verifyTokenCode(verificationCode);
    },
    [verifyTokenCode]
  );

  if (loading) {
    return (
      <DashboardLayout title="Operator Desk">
        <LoadingSpinner label="Loading assigned counter..." />
      </DashboardLayout>
    );
  }

  if (!activeCounter) {
    return (
      <DashboardLayout title="Operator Desk">
        <EmptyState
          icon={Users}
          title="No Counter Assigned"
          description="Your account does not have an assigned service counter yet. Ask an Administrator to assign you to a counter."
        />
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout title="Operator Desk">
      <div className="space-y-6">
        {/* Counter Control Header */}
        <div className="card-surface p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-4">
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h2 className="text-xl font-extrabold text-slate-900">
                  {activeCounter.counterNumber} — {activeCounter.name}
                </h2>
                <StatusBadge status={activeCounter.status} />
              </div>
              <p className="text-xs text-slate-500 mt-1">
                {activeCounter.serviceCenter?.name} &bull; Serving{' '}
                <span className="font-mono font-semibold text-slate-700">
                  {activeCounter.services?.map((s) => s.code).join(', ')}
                </span>
              </p>
            </div>

            {user?.role === 'admin' && counters.length > 1 && (
              <select
                value={activeCounter._id}
                onChange={(e) => {
                  const found = counters.find((c) => c._id === e.target.value);
                  if (found) {
                    setActiveCounter(found);
                    setSelectedServiceId(
                      found.services?.length > 1 ? 'all' : found.services?.[0]?._id || ''
                    );
                  }
                }}
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold bg-white"
              >
                {counters.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.serviceCenter?.code} - {c.counterNumber}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {activeCounter.services?.length > 1 && (
              <select
                value={selectedServiceId}
                onChange={(e) => setSelectedServiceId(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold bg-white"
              >
                <option value="all">
                  All Assigned Services (
                  {counterServiceIds.reduce(
                    (sum, id) => sum + (serviceSnapshots[id]?.stats?.waitingCount ?? 0),
                    0
                  )}{' '}
                  waiting)
                </option>
                {activeCounter.services.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.name} ({s.code}) — {serviceSnapshots[s._id]?.stats?.waitingCount ?? 0} waiting
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              disabled={busyAction}
              onClick={() => handleToggleStatus('open')}
              className={`px-3 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 border transition-colors ${
                activeCounter.status === 'open'
                  ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
              }`}
            >
              <PlayCircle className="h-3.5 w-3.5" /> Open
            </button>
            <button
              type="button"
              disabled={busyAction}
              onClick={() => handleToggleStatus('paused')}
              className={`px-3 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 border transition-colors ${
                activeCounter.status === 'paused'
                  ? 'bg-amber-500 text-white border-amber-500 shadow-xs'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
              }`}
            >
              <PauseCircle className="h-3.5 w-3.5" /> Pause
            </button>
            <button
              type="button"
              disabled={busyAction}
              onClick={() => handleToggleStatus('closed')}
              className={`px-3 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 border transition-colors ${
                activeCounter.status === 'closed'
                  ? 'bg-slate-800 text-white border-slate-800 shadow-xs'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
              }`}
            >
              <Power className="h-3.5 w-3.5" /> Close
            </button>
          </div>
        </div>

        {/* Stats Row */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            title="Waiting Customers"
            value={queueSnapshot?.stats?.waitingCount ?? 0}
            icon={Users}
            color="amber"
          />
          <StatCard
            title="Completed Today"
            value={queueSnapshot?.session?.completedTokens ?? 0}
            icon={CheckCircle2}
            color="emerald"
          />
          <StatCard
            title="Skipped Tokens"
            value={queueSnapshot?.skippedTokens?.length ?? 0}
            icon={SkipForward}
            color="rose"
          />
          <StatCard
            title="Avg Service Time"
            value={`${queueSnapshot?.stats?.averageServiceMinutes ?? 10} min`}
            icon={Megaphone}
            color="brand"
          />
        </div>

        {/* Main Workspace Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <div className="card-surface p-6">
              <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
                <h3 className="text-lg font-bold text-slate-900">Current Token Control</h3>
                <button
                  type="button"
                  disabled={busyAction || Boolean(currentToken)}
                  onClick={handleCallNext}
                  className="btn-primary"
                >
                  <Megaphone className="h-4 w-4" />
                  Call Next Token
                </button>
              </div>

              {currentToken ? (
                <div className="p-6 rounded-2xl bg-gradient-to-br from-slate-900 via-slate-900 to-indigo-950 text-white space-y-5 shadow-elevated">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <span className="text-[11px] font-semibold uppercase tracking-widest text-brand-300">
                        Active at {activeCounter.counterNumber}
                      </span>
                      <div className="flex items-center gap-3 mt-1.5 flex-wrap">
                        <span className="text-4xl font-extrabold font-mono tracking-tight">
                          {currentToken.tokenNumber}
                        </span>
                        <StatusBadge status={currentToken.status} />
                        {currentToken.priority !== 'normal' && (
                          <StatusBadge status={currentToken.priority} />
                        )}
                      </div>
                      <p className="text-sm text-slate-300 mt-2.5">
                        Customer:{' '}
                        <span className="font-semibold text-white">
                          {currentToken.customer?.name}
                        </span>{' '}
                        {currentToken.customer?.phone && `(${currentToken.customer.phone})`}
                      </p>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Service: {currentToken.service?.name}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2.5 pt-4 border-t border-white/10">
                    {currentToken.status === 'called' && (
                      <button
                        type="button"
                        disabled={busyAction}
                        onClick={handleServe}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-500 hover:bg-indigo-600 text-white text-sm font-semibold transition-colors"
                      >
                        <PlayCircle className="h-4 w-4" />
                        Mark as Serving
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={busyAction}
                      onClick={handleComplete}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold transition-colors"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      Complete Service
                    </button>

                    <button
                      type="button"
                      disabled={busyAction}
                      onClick={handleSkip}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-sm font-semibold transition-colors"
                    >
                      <SkipForward className="h-4 w-4" />
                      Skip Token
                    </button>

                    <button
                      type="button"
                      disabled={busyAction}
                      onClick={() => {
                        setTransferTokenObj(currentToken);
                        const other = counters.find((c) => c._id !== activeCounter._id);
                        setTargetCounterId(other?._id || '');
                      }}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-sm font-semibold transition-colors"
                    >
                      <ArrowRightLeft className="h-4 w-4" />
                      Transfer
                    </button>
                  </div>
                </div>
              ) : (
                <div className="p-8 rounded-2xl bg-slate-50 border border-dashed border-slate-300 text-center">
                  <p className="text-sm font-semibold text-slate-700">
                    No active token is currently assigned to this counter.
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Click &ldquo;Call Next Token&rdquo; to atomically claim the next waiting
                    customer.
                  </p>
                </div>
              )}
            </div>

            {/* QR / Code Verification */}
            <div className="card-surface p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <QrCode className="h-4 w-4 text-brand-600" />
                  Verify Customer Token / QR Code
                </h3>
                <button
                  type="button"
                  onClick={() => setScannerOpen(true)}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold shadow-xs transition-colors"
                >
                  <Camera className="h-4 w-4" />
                  Scan QR Code
                </button>
              </div>

              <form onSubmit={handleVerify} className="flex flex-col sm:flex-row gap-2.5">
                <div className="relative flex-1">
                  <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="text"
                    value={verifyInput}
                    onChange={(e) => setVerifyInput(e.target.value)}
                    placeholder="Enter verification code (SQ-...) or token number (OPD-001)"
                    className="input-field pl-10"
                  />
                </div>
                <button
                  type="submit"
                  disabled={verifying || !verifyInput.trim()}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold disabled:opacity-60 transition-colors"
                >
                  {verifying && <Loader2 className="h-4 w-4 animate-spin" />}
                  {verifying ? 'Verifying...' : 'Verify'}
                </button>
              </form>

              {verifyError && (
                <div className="mt-4 p-3.5 rounded-xl bg-rose-50 border border-rose-200 flex items-center gap-2.5 text-xs font-medium text-rose-700">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{verifyError}</span>
                </div>
              )}

              {verifyResult && (
                <div
                  className={`mt-4 p-4 rounded-xl border flex flex-wrap items-center justify-between gap-3 ${
                    verifyResult.valid
                      ? 'bg-emerald-50 border-emerald-200'
                      : 'bg-amber-50 border-amber-200'
                  }`}
                >
                  <div className="space-y-1">
                    <p className="text-sm font-bold text-slate-900">
                      {verifyResult.token.tokenNumber} — {verifyResult.token.customer?.name}
                    </p>
                    <p className="text-xs text-slate-600">
                      Service: <span className="font-medium">{verifyResult.token.service?.name}</span>{' '}
                      &bull; Code:{' '}
                      <span className="font-mono">{verifyResult.token.verificationCode}</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={verifyResult.status} />
                    <span
                      className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                        verifyResult.valid
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {verifyResult.valid ? 'VALID FOR TODAY' : 'INACTIVE / EXPIRED'}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Daily Queue Activity */}
            <div className="card-surface p-6">
              <h3 className="text-base font-bold text-slate-900 mb-3">
                Daily Queue Activity ({dailyActivity.sessionDate})
              </h3>
              {dailyActivity.recentTokens?.length === 0 ? (
                <p className="text-sm text-slate-500">No queue activity recorded today.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500 uppercase">
                        <th className="py-2.5 pr-3">Token</th>
                        <th className="py-2.5 pr-3">Customer</th>
                        <th className="py-2.5 pr-3">Service</th>
                        <th className="py-2.5 pr-3">Counter</th>
                        <th className="py-2.5">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {dailyActivity.recentTokens.slice(0, 10).map((t) => (
                        <tr key={t._id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-2.5 pr-3 font-mono font-bold text-slate-900">
                            {t.tokenNumber}
                          </td>
                          <td className="py-2.5 pr-3 text-slate-700">{t.customer?.name}</td>
                          <td className="py-2.5 pr-3 text-slate-600">{t.service?.code}</td>
                          <td className="py-2.5 pr-3 text-slate-600">
                            {t.counter?.counterNumber || '—'}
                          </td>
                          <td className="py-2.5">
                            <StatusBadge status={t.status} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          {/* Right Column */}
          <div className="space-y-6">
            <div className="card-surface p-5">
              <h3 className="text-base font-bold text-slate-900 mb-3">
                Waiting Queue ({queueSnapshot?.waitingQueue?.length || 0})
              </h3>
              {!queueSnapshot?.waitingQueue?.length ? (
                <p className="text-xs text-slate-500 py-4">No customers waiting.</p>
              ) : (
                <div className="space-y-2 max-h-72 overflow-y-auto">
                  {queueSnapshot.waitingQueue.map((w, index) => (
                    <div
                      key={w._id}
                      className="p-3 rounded-xl bg-slate-50 border border-slate-200/70 flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="h-6 w-6 rounded-lg bg-brand-50 text-brand-700 text-[11px] font-bold flex items-center justify-center shrink-0 tabular-nums">
                          #{index + 1}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono font-bold text-sm text-slate-900">
                              {w.tokenNumber}
                            </span>
                            {w.service?.code && (
                              <span className="px-1.5 py-0.5 rounded bg-slate-200/70 text-[10px] font-mono font-semibold text-slate-700">
                                {w.service.code}
                              </span>
                            )}
                            {w.priority !== 'normal' && <StatusBadge status={w.priority} />}
                          </div>
                          <p className="text-xs text-slate-500 truncate">{w.customer?.name}</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setTransferTokenObj(w);
                          const other = counters.find((c) => c._id !== activeCounter._id);
                          setTargetCounterId(other?._id || '');
                        }}
                        className="text-[11px] font-semibold text-brand-600 hover:underline shrink-0"
                      >
                        Transfer
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="card-surface p-5">
              <h3 className="text-base font-bold text-slate-900 mb-3">
                Skipped Tokens ({queueSnapshot?.skippedTokens?.length || 0})
              </h3>
              {!queueSnapshot?.skippedTokens?.length ? (
                <p className="text-xs text-slate-500 py-4">No skipped tokens.</p>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {queueSnapshot.skippedTokens.map((sk) => (
                    <div
                      key={sk._id}
                      className="p-3 rounded-xl bg-orange-50/70 border border-orange-200 flex items-center justify-between gap-2"
                    >
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="font-mono font-bold text-sm text-slate-900">
                            {sk.tokenNumber}
                          </p>
                          {sk.service?.code && (
                            <span className="px-1.5 py-0.5 rounded bg-orange-200/60 text-[10px] font-mono font-semibold text-orange-900">
                              {sk.service.code}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-600">
                          {sk.customer?.name} &bull; Recalls: {sk.recallCount}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={busyAction || Boolean(currentToken)}
                        onClick={() => handleRecall(sk._id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-50"
                      >
                        <RotateCcw className="h-3 w-3" />
                        Recall
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Transfer Modal */}
      {transferTokenObj && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
          <form
            onSubmit={handleTransferSubmit}
            className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4 animate-fade-up"
          >
            <h3 className="text-lg font-bold text-slate-900">
              Transfer Token {transferTokenObj.tokenNumber}
            </h3>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Target Counter
              </label>
              <select
                required
                value={targetCounterId}
                onChange={(e) => setTargetCounterId(e.target.value)}
                className="input-field"
              >
                <option value="">Select counter...</option>
                {counters
                  .filter((c) => c._id !== activeCounter._id)
                  .map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.serviceCenter?.name} — {c.counterNumber} ({c.name})
                    </option>
                  ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Transfer Reason / Notes
              </label>
              <input
                type="text"
                value={transferNotes}
                onChange={(e) => setTransferNotes(e.target.value)}
                placeholder="e.g. Specialist consultation required"
                className="input-field"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setTransferTokenObj(null)}
                className="px-4 py-2 rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyAction || !targetCounterId}
                className="btn-primary"
              >
                Confirm Transfer
              </button>
            </div>
          </form>
        </div>
      )}
      {/* Camera QR Scanner Modal */}
      <QRScannerModal
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onScanCode={handleScannedQRCode}
      />
    </DashboardLayout>
  );
};

export default OperatorDashboard;
