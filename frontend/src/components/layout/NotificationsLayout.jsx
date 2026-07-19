import { NavLink, Outlet } from "react-router-dom";

const TABS = [
  { label: "Send Notification", to: "/admin/notifications/send" },
  { label: "Sent History", to: "/admin/notifications/history" },
];

export default function NotificationsLayout() {
  return (
    <div>
      <div className="flex gap-1 border-b border-navy-100 dark:border-navy-700 mb-6">
        {TABS.map((tab) => (
          <NavLink
            key={tab.to}
            to={tab.to}
            className={({ isActive }) =>
              `px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
                isActive
                  ? "border-navy-700 text-navy-800 dark:text-white dark:border-navy-300"
                  : "border-transparent text-navy-400 hover:text-navy-600 dark:hover:text-navy-200"
              }`
            }
          >
            {tab.label}
          </NavLink>
        ))}
      </div>
      <Outlet />
    </div>
  );
}
