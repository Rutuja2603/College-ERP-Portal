export default function EmptyState({ icon: Icon, title, message, action }) {
  return (
    <div className="flex flex-col items-center text-center py-16 px-6">
      <div className="w-12 h-12 rounded-full bg-navy-50 dark:bg-navy-700 text-navy-400 flex items-center justify-center mb-4">
        {Icon && <Icon className="w-6 h-6" />}
      </div>
      <h3 className="font-medium text-navy-800 dark:text-navy-100 mb-1">{title}</h3>
      {message && <p className="text-sm text-navy-500 dark:text-navy-400 max-w-sm mb-4">{message}</p>}
      {action}
    </div>
  );
}
