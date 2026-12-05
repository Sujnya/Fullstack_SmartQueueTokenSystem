import { Building2, Clock, QrCode, Radio, Users, XCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import StatusBadge from './StatusBadge';

const ACCENT_TOP = {
  waiting: 'from-amber-400 to-orange-400',
  called: 'from-brand-500 to-indigo-600',
  serving: 'from-emerald-500 to-teal-500',
  completed: 'from-slate-300 to-slate-400',
  skipped: 'from-orange-400 to-rose-400',
  cancelled: 'from-rose-400 to-rose-500',
};

export const TokenCard = ({ token, onShowQR, onCancel, cancellingId }) => {
  const isActive = ['waiting', 'called', 'serving'].includes(token.status);
  const canCancel = ['waiting', 'called', 'skipped'].includes(token.status);
  const topBar = ACCENT_TOP[token.status] || 'from-slate-300 to-slate-400';

  return (
    <div className="card-interactive overflow-hidden flex flex-col justify-between">
      <div className={`h-1.5 w-full bg-gradient-to-r ${topBar}`} />

      <div className="p-5 flex-1 flex flex-col justify-between gap-4">
        <div>
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-2xl font-extrabold font-mono text-slate-900 tracking-tight tabular-nums">
                  {token.tokenNumber}
                </span>
                {token.priority !== 'normal' && <StatusBadge status={token.priority} />}
              </div>
              <p className="text-sm font-semibold text-slate-800 mt-1">{token.service?.name}</p>
              <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                <Building2 className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                <span className="truncate">{token.serviceCenter?.name}</span>
              </p>
            </div>
            <StatusBadge status={token.status} />
          </div>

          {isActive && (
            <div className="grid grid-cols-2 gap-2.5 mt-4 bg-slate-50/90 p-3 rounded-xl border border-slate-200/70">
              <div className="flex items-center gap-2">
                <div className="h-8 w-8 rounded-lg bg-brand-50 text-brand-600 flex items-center justify-center shrink-0">
                  <Users className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-[11px] text-slate-500">Ahead</p>
                  <p className="text-sm font-bold text-slate-900 tabular-nums">
                    {token.status === 'waiting' ? `${token.peopleAhead ?? 0} people` : 'Your turn!'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <div className="h-8 w-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                  <Clock className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-[11px] text-slate-500">
                    {token.status === 'waiting' ? 'Est. Wait' : 'Counter'}
                  </p>
                  <p className="text-sm font-bold text-slate-900 tabular-nums">
                    {token.status === 'waiting'
                      ? `${token.estimatedWaitMinutes ?? 0} min`
                      : token.counter?.counterNumber || 'Assigned'}
                  </p>
                </div>
              </div>
            </div>
          )}

          {token.counter && (
            <div className="mt-3 text-xs font-semibold text-indigo-700 bg-indigo-50 border border-indigo-100 px-3 py-1.5 rounded-lg inline-flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-indigo-600" />
              {token.counter.counterNumber} ({token.counter.name})
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-3.5 border-t border-dashed border-slate-200">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onShowQR?.(token)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
            >
              <QrCode className="h-3.5 w-3.5" />
              QR Pass
            </button>
            <Link
              to={`/live-queue?serviceId=${token.service?._id}`}
              className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-brand-50 hover:bg-brand-100 text-brand-700 transition-colors"
            >
              <Radio className="h-3.5 w-3.5" />
              Track Live
            </Link>
          </div>

          {canCancel && onCancel && (
            <button
              type="button"
              disabled={cancellingId === token._id}
              onClick={() => onCancel(token._id)}
              className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1.5 rounded-lg text-rose-600 hover:bg-rose-50 disabled:opacity-50 transition-colors"
            >
              <XCircle className="h-3.5 w-3.5" />
              {cancellingId === token._id ? 'Cancelling...' : 'Cancel'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default TokenCard;
