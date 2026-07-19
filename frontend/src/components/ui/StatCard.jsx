export default function StatCard({ icon: Icon, label, value, accent = "navy" }) {
  const accentClasses = {
    navy: "bg-navy-50 text-navy-700 dark:bg-navy-700/40 dark:text-navy-200",
    amber: "bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300",
  };
  return (
    <div className="card p-5 flex items-center gap-4">
      <div className={`w-11 h-11 rounded-lg flex items-center justify-center shrink-0 ${accentClasses[accent]}`}>
        {Icon && <Icon className="w-5 h-5" />}
      </div>
      <div className="min-w-0">
        <p className="text-2xl font-semibold font-display text-navy-900 dark:text-white leading-tight">
          {value}
        </p>
        <p className="text-sm text-navy-500 dark:text-navy-400 truncate">{label}</p>
      </div>
    </div>
  );
}
