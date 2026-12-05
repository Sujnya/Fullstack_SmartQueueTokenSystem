import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { useToast } from '../hooks/useToast';

const ICONS = {
  success: <CheckCircle2 className="h-5 w-5 text-emerald-500 shrink-0" />,
  error: <AlertCircle className="h-5 w-5 text-rose-500 shrink-0" />,
  warning: <AlertTriangle className="h-5 w-5 text-amber-500 shrink-0" />,
  info: <Info className="h-5 w-5 text-brand-500 shrink-0" />,
};

const STYLES = {
  success: 'border-emerald-200 border-l-4 border-l-emerald-500 bg-white',
  error: 'border-rose-200 border-l-4 border-l-rose-500 bg-white',
  warning: 'border-amber-200 border-l-4 border-l-amber-500 bg-white',
  info: 'border-brand-200 border-l-4 border-l-brand-500 bg-white',
};

export const ToastContainer = () => {
  const { toasts, removeToast } = useToast();

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2.5 max-w-sm w-full px-4 sm:px-0 pointer-events-none">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`pointer-events-auto flex items-start gap-3 p-4 rounded-xl border shadow-elevated animate-fade-up ${
            STYLES[t.type] || STYLES.info
          }`}
        >
          {ICONS[t.type] || ICONS.info}
          <div className="flex-1 min-w-0">
            {t.title && <p className="text-sm font-semibold text-slate-900">{t.title}</p>}
            <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">{t.message}</p>
          </div>
          <button
            type="button"
            onClick={() => removeToast(t.id)}
            className="text-slate-400 hover:text-slate-600 p-0.5 rounded-lg"
            aria-label="Close notification"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  );
};

export default ToastContainer;
