export const EmptyState = ({ icon: Icon, title, description, action }) => (
  <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-700/80 bg-[#0d1424]/60 px-6 py-12 text-center">
    {Icon && (
      <div className="mb-3 rounded-xl border border-slate-700 bg-slate-800/70 p-3 text-cyan-400">
        <Icon className="h-6 w-6" />
      </div>
    )}
    <h3 className="text-base font-semibold text-slate-100">{title}</h3>
    {description && <p className="mt-1 max-w-md text-sm text-slate-400">{description}</p>}
    {action && <div className="mt-5">{action}</div>}
  </div>
);
