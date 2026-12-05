export const StatCard = ({ title, value, subtitle, icon: Icon, color = 'brand' }) => {
  const colorMap = {
    brand: 'bg-brand-50 text-brand-600 ring-brand-100',
    emerald: 'bg-emerald-50 text-emerald-600 ring-emerald-100',
    amber: 'bg-amber-50 text-amber-600 ring-amber-100',
    rose: 'bg-rose-50 text-rose-600 ring-rose-100',
    indigo: 'bg-indigo-50 text-indigo-600 ring-indigo-100',
    slate: 'bg-slate-100 text-slate-700 ring-slate-200',
  };

  return (
    <div className="card-interactive p-5 flex items-start justify-between gap-4">
      <div className="min-w-0">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 truncate">
          {title}
        </p>
        <p className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1.5 tabular-nums tracking-tight">
          {value}
        </p>
        {subtitle && <p className="text-xs text-slate-500 mt-1 truncate">{subtitle}</p>}
      </div>
      {Icon && (
        <div
          className={`p-3 rounded-xl ring-1 shrink-0 ${colorMap[color] || colorMap.brand}`}
        >
          <Icon className="h-5 w-5" />
        </div>
      )}
    </div>
  );
};

export default StatCard;
