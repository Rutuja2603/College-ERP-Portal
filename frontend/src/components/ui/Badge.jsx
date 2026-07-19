const VARIANTS = {
  active: "bg-green-50 text-green-700 dark:bg-green-900/20 dark:text-green-400",
  inactive: "bg-navy-100 text-navy-500 dark:bg-navy-700 dark:text-navy-300",
  graduated: "bg-amber-50 text-amber-700 dark:bg-amber-900/20 dark:text-amber-400",
};

export default function Badge({ children, variant = "active" }) {
  return (
    <span
      className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium capitalize ${
        VARIANTS[variant] || VARIANTS.active
      }`}
    >
      {children}
    </span>
  );
}
