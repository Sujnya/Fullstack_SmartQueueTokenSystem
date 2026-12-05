import {
  Building2,
  CheckCircle2,
  Clock,
  Download,
  Loader2,
  PlusCircle,
  QrCode,
  ShieldAlert,
  Users,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import LoadingSpinner from '../components/LoadingSpinner';
import StatusBadge from '../components/StatusBadge';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import DashboardLayout from '../layouts/DashboardLayout';
import { extractErrorMessage } from '../services/api';
import { centerService } from '../services/centerService';
import { serviceService } from '../services/serviceService';
import { tokenService } from '../services/tokenService';

export const GenerateTokenPage = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [searchParams] = useSearchParams();

  const [centers, setCenters] = useState([]);
  const [services, setServices] = useState([]);
  const [selectedCenterId, setSelectedCenterId] = useState(searchParams.get('centerId') || '');
  const [selectedServiceId, setSelectedServiceId] = useState('');
  const [priority, setPriority] = useState('normal');
  const [priorityReason, setPriorityReason] = useState('');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [generatedResult, setGeneratedResult] = useState(null);

  const canUsePriority =
    ['admin', 'operator'].includes(user?.role) || Boolean(user?.isPriorityEligible);

  useEffect(() => {
    const fetchCatalog = async () => {
      try {
        const [centersRes, servicesRes] = await Promise.all([
          centerService.getAll({ activeOnly: true }),
          serviceService.getAll({ activeOnly: true }),
        ]);
        const cList = centersRes.data || [];
        const sList = servicesRes.data || [];
        setCenters(cList);
        setServices(sList);

        const initialCenter = searchParams.get('centerId') || cList[0]?._id || '';
        setSelectedCenterId(initialCenter);
        const firstService = sList.find((s) => s.serviceCenter?._id === initialCenter);
        if (firstService) setSelectedServiceId(firstService._id);
      } catch (err) {
        toast.error(extractErrorMessage(err, 'Failed to load service catalog.'));
      } finally {
        setLoading(false);
      }
    };
    fetchCatalog();
  }, [searchParams, toast]);

  const filteredServices = services.filter(
    (s) => s.serviceCenter?._id === selectedCenterId
  );

  const selectedService = filteredServices.find((s) => s._id === selectedServiceId);

  const handleCenterChange = (centerId) => {
    setSelectedCenterId(centerId);
    const firstSrv = services.find((s) => s.serviceCenter?._id === centerId);
    setSelectedServiceId(firstSrv ? firstSrv._id : '');
  };

  const handleGenerate = async (e) => {
    e.preventDefault();
    if (!selectedServiceId) {
      return toast.warning('Please select a service category.');
    }

    try {
      setGenerating(true);
      const res = await tokenService.generate({
        serviceId: selectedServiceId,
        priority,
        priorityReason: priority !== 'normal' ? priorityReason : '',
        notes,
      });
      setGeneratedResult(res.data);
      toast.success(`Token ${res.data.token.tokenNumber} generated successfully!`);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not generate token.'));
    } finally {
      setGenerating(false);
    }
  };

  const handleDownloadQR = () => {
    const qrUrl = generatedResult?.token?.qrCodeDataUrl;
    if (!qrUrl) return;
    const link = document.createElement('a');
    link.href = qrUrl;
    link.download = `${generatedResult.token.tokenNumber || 'token'}-qr.png`;
    link.click();
  };

  return (
    <DashboardLayout title="Generate Digital Token">
      {loading ? (
        <LoadingSpinner label="Loading service centers and categories..." />
      ) : generatedResult ? (
        <div className="max-w-lg mx-auto card-surface overflow-hidden animate-fade-up">
          <div className="bg-slate-900 text-white p-6 text-center">
            <div className="h-12 w-12 rounded-2xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto">
              <CheckCircle2 className="h-7 w-7" />
            </div>
            <h2 className="text-xl font-bold mt-3">Digital Token Confirmed!</h2>
            <p className="text-xs text-slate-300 mt-1">
              {generatedResult.token.service?.name} &bull;{' '}
              {generatedResult.token.serviceCenter?.name}
            </p>

            <div className="mt-5 py-3.5 px-7 rounded-2xl bg-white/10 border border-white/15 inline-block">
              <p className="text-[10px] uppercase tracking-widest text-brand-200 font-semibold">
                Your Token Number
              </p>
              <p className="text-4xl font-extrabold font-mono mt-1 tracking-tight">
                {generatedResult.token.tokenNumber}
              </p>
            </div>
          </div>

          <div className="p-6 sm:p-8 text-center">
            <div className="flex flex-col items-center">
              <img
                src={generatedResult.token.qrCodeDataUrl}
                alt="Token QR Code"
                className="w-48 h-48 rounded-2xl border border-slate-200 p-2.5 bg-white shadow-xs"
              />
              <p className="text-xs font-mono text-slate-500 mt-2.5">
                Verification Code: {generatedResult.token.verificationCode}
              </p>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200 text-left">
              <div className="flex items-center gap-2.5">
                <Users className="h-5 w-5 text-brand-600 shrink-0" />
                <div>
                  <p className="text-xs text-slate-500">People Ahead</p>
                  <p className="text-base font-bold text-slate-900 tabular-nums">
                    {generatedResult.queueInfo?.peopleAhead ?? 0}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2.5">
                <Clock className="h-5 w-5 text-amber-600 shrink-0" />
                <div>
                  <p className="text-xs text-slate-500">Estimated Wait</p>
                  <p className="text-base font-bold text-slate-900 tabular-nums">
                    {generatedResult.queueInfo?.estimatedWaitMinutes ?? 0} min
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap justify-center gap-2.5">
              <Link
                to={`/live-queue?serviceId=${generatedResult.token.service?._id}`}
                className="btn-primary"
              >
                Track Live Queue
              </Link>
              <button type="button" onClick={handleDownloadQR} className="btn-secondary">
                <Download className="h-4 w-4" />
                Save QR
              </button>
              <Link to="/my-tokens" className="btn-secondary">
                My Tokens
              </Link>
              <button
                type="button"
                onClick={() => setGeneratedResult(null)}
                className="px-4 py-2.5 rounded-xl text-slate-500 hover:bg-slate-100 text-sm font-medium"
              >
                Book Another
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Visual 3-Step Indicator */}
          <div className="card-surface p-4 flex flex-wrap items-center justify-between gap-4">
            {[
              { num: 1, label: 'Select Center', done: Boolean(selectedCenterId) },
              { num: 2, label: 'Choose Service', done: Boolean(selectedServiceId) },
              { num: 3, label: 'Confirm & Get QR', done: false },
            ].map((step, idx) => (
              <div key={step.num} className="flex items-center gap-2.5">
                <span
                  className={`h-7 w-7 rounded-full text-xs font-bold flex items-center justify-center ${
                    step.done
                      ? 'bg-emerald-500 text-white'
                      : idx === 2 && selectedServiceId
                        ? 'bg-brand-600 text-white'
                        : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {step.done ? '✓' : step.num}
                </span>
                <span className="text-xs sm:text-sm font-semibold text-slate-800">
                  {step.label}
                </span>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <form onSubmit={handleGenerate} className="lg:col-span-2 card-surface p-6 space-y-6">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Select Service Center & Category
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Each user can hold one active token per service per daily session.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-2">
                  1. Service Center
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {centers.map((center) => (
                    <button
                      key={center._id}
                      type="button"
                      onClick={() => handleCenterChange(center._id)}
                      className={`p-4 rounded-xl border text-left transition-all ${
                        selectedCenterId === center._id
                          ? 'border-brand-600 bg-brand-50/60 ring-2 ring-brand-500/20 shadow-xs'
                          : 'border-slate-200 hover:border-slate-300 bg-white'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-semibold uppercase text-brand-700">
                          {center.type}
                        </span>
                        <span className="text-[11px] font-mono text-slate-400">{center.code}</span>
                      </div>
                      <p className="font-semibold text-sm text-slate-900 mt-1.5 flex items-center gap-1.5">
                        <Building2 className="h-4 w-4 text-slate-400 shrink-0" />
                        {center.name}
                      </p>
                      <p className="text-xs text-slate-500 mt-1">{center.city}</p>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-2">
                  2. Service Category
                </label>
                {filteredServices.length === 0 ? (
                  <p className="text-sm text-slate-500 p-4 rounded-xl bg-slate-50 border border-slate-200">
                    No active services found for this center.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {filteredServices.map((srv) => (
                      <button
                        key={srv._id}
                        type="button"
                        onClick={() => setSelectedServiceId(srv._id)}
                        className={`p-4 rounded-xl border text-left transition-all ${
                          selectedServiceId === srv._id
                            ? 'border-brand-600 bg-brand-50/60 ring-2 ring-brand-500/20 shadow-xs'
                            : 'border-slate-200 hover:border-slate-300 bg-white'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                            {srv.code}
                          </span>
                          <span className="text-xs text-amber-700 font-semibold tabular-nums">
                            {srv.waitingCount || 0} waiting
                          </span>
                        </div>
                        <p className="font-semibold text-sm text-slate-900 mt-2">{srv.name}</p>
                        <p className="text-xs text-slate-500 mt-1">
                          ~{srv.averageServiceMinutes} min/token &bull; Max {srv.maxDailyTokens}/day
                        </p>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    3. Queue Priority
                  </label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value)}
                    className="input-field"
                  >
                    <option value="normal">Normal Queue</option>
                    <option value="priority" disabled={!canUsePriority}>
                      Priority Lane {!canUsePriority ? '(Authorization Required)' : ''}
                    </option>
                    <option value="emergency" disabled={!canUsePriority}>
                      Emergency {!canUsePriority ? '(Authorization Required)' : ''}
                    </option>
                  </select>
                  {!canUsePriority && (
                    <p className="text-[11px] text-slate-500 mt-1.5 flex items-center gap-1">
                      <ShieldAlert className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                      Authorized priority status is granted by an Administrator.
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Notes / Reason <span className="text-slate-400 font-normal">(optional)</span>
                  </label>
                  <input
                    type="text"
                    value={priority !== 'normal' ? priorityReason : notes}
                    onChange={(e) =>
                      priority !== 'normal'
                        ? setPriorityReason(e.target.value)
                        : setNotes(e.target.value)
                    }
                    placeholder={
                      priority !== 'normal'
                        ? 'Priority reason (e.g. Senior Citizen)'
                        : 'Any visit note'
                    }
                    className="input-field"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={generating || !selectedServiceId}
                className="btn-primary w-full sm:w-auto px-6 py-3"
              >
                {generating ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <PlusCircle className="h-4 w-4" />
                )}
                {generating ? 'Generating Token...' : 'Generate Digital Token'}
              </button>
            </form>

            {/* Service Summary Card */}
            <div className="card-surface p-6 h-fit space-y-4 lg:sticky lg:top-24">
              <div className="flex items-center gap-2 text-brand-600">
                <QrCode className="h-5 w-5" />
                <h3 className="font-bold text-slate-900">Live Queue Preview</h3>
              </div>
              {selectedService ? (
                <div className="space-y-3 text-sm">
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/70">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Selected Service
                    </p>
                    <p className="font-bold text-slate-900 mt-1">{selectedService.name}</p>
                    {selectedService.description && (
                      <p className="text-xs text-slate-600 mt-1">{selectedService.description}</p>
                    )}
                  </div>
                  <div className="flex items-center justify-between py-2 border-b border-slate-100">
                    <span className="text-slate-500">Waiting in queue</span>
                    <span className="font-bold text-slate-900 tabular-nums">
                      {selectedService.waitingCount || 0} people
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-2 border-b border-slate-100">
                    <span className="text-slate-500">Currently serving</span>
                    <span className="font-bold text-emerald-600 tabular-nums">
                      {selectedService.servingCount || 0} counters
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-2 border-b border-slate-100">
                    <span className="text-slate-500">Est. service pace</span>
                    <span className="font-bold text-slate-900 tabular-nums">
                      ~{selectedService.averageServiceMinutes} min/token
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-2">
                    <span className="text-slate-500">Priority Lane</span>
                    <StatusBadge status={selectedService.priorityEnabled ? 'open' : 'closed'} />
                  </div>
                </div>
              ) : (
                <p className="text-sm text-slate-500">
                  Select a service category to inspect queue status.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
};

export default GenerateTokenPage;
