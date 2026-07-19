import { NavLink } from "react-router-dom";
import { GraduationCap } from "lucide-react";

export default function Sidebar({ navItems, roleLabel }) {
  return (
    <aside className="hidden md:flex md:flex-col w-64 shrink-0 h-screen sticky top-0 border-r border-navy-100 dark:border-navy-700 bg-white dark:bg-navy-900">
      <div className="h-16 flex items-center gap-2 px-5 border-b border-navy-100 dark:border-navy-700">
        <div className="w-8 h-8 rounded-lg bg-navy-700 text-white flex items-center justify-center">
          <GraduationCap className="w-4.5 h-4.5" />
        </div>
        <div className="leading-tight">
          <p className="font-display font-semibold text-sm text-navy-900 dark:text-white">College ERP</p>
          <p className="text-[11px] uppercase tracking-wide text-navy-400">{roleLabel}</p>
        </div>
      </div>
      <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
        {navItems.map(({ label, to, icon: Icon, end, badge }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                isActive
                  ? "bg-navy-700 text-white"
                  : "text-navy-600 dark:text-navy-300 hover:bg-navy-50 dark:hover:bg-navy-800"
              }`
            }
          >
            <Icon className="w-4.5 h-4.5 shrink-0" />
            <span className="flex-1">{label}</span>
            {!!badge && (
              <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-amber-400 text-amber-950 text-[11px] font-semibold flex items-center justify-center">
                {badge > 9 ? "9+" : badge}
              </span>
            )}
          </NavLink>
        ))}
      </nav>
    </aside>
  );
}
