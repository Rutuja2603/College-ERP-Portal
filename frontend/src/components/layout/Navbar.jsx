import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { LogOut, Moon, Settings, Sun, User } from "lucide-react";
import { useAuth } from "../../hooks/useAuth";
import { useDarkMode } from "../../hooks/useDarkMode";
import GlobalSearch from "./GlobalSearch";

export default function Navbar({ title, showSearch = false }) {
  const { user, logout } = useAuth();
  const { isDark, toggleTheme } = useDarkMode();
  const [menuOpen, setMenuOpen] = useState(false);
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate("/login", { replace: true });
  };

  const settingsPath = user?.role === "admin" ? "/admin/settings" : "/student/settings";

  const initials = user?.full_name
    ?.split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <header className="h-16 sticky top-0 z-10 flex items-center justify-between gap-4 px-5 md:px-8 border-b border-navy-100 dark:border-navy-700 bg-white/90 dark:bg-navy-900/90 backdrop-blur">
      <h1 className="font-display font-semibold text-lg text-navy-900 dark:text-white truncate shrink-0">
        {title}
      </h1>

      {showSearch && <GlobalSearch />}

      <div className="flex items-center gap-2 ml-auto">
        <button
          onClick={toggleTheme}
          aria-label="Toggle dark mode"
          className="w-9 h-9 rounded-lg flex items-center justify-center text-navy-500 hover:bg-navy-50 dark:text-navy-300 dark:hover:bg-navy-800 transition-colors"
        >
          {isDark ? <Sun className="w-4.5 h-4.5" /> : <Moon className="w-4.5 h-4.5" />}
        </button>

        <div className="relative">
          <button
            onClick={() => setMenuOpen((o) => !o)}
            className="flex items-center gap-2 pl-1 pr-3 py-1 rounded-full hover:bg-navy-50 dark:hover:bg-navy-800 transition-colors"
          >
            <span className="w-8 h-8 rounded-full bg-amber-400 text-amber-900 flex items-center justify-center text-xs font-semibold">
              {initials || <User className="w-4 h-4" />}
            </span>
            <span className="hidden sm:block text-sm font-medium text-navy-700 dark:text-navy-200">
              {user?.full_name}
            </span>
          </button>

          {menuOpen && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
              <div className="absolute right-0 mt-2 w-48 card p-1.5 z-20">
                <div className="px-3 py-2 border-b border-navy-100 dark:border-navy-700 mb-1">
                  <p className="text-sm font-medium text-navy-800 dark:text-navy-100 truncate">
                    {user?.full_name}
                  </p>
                  <p className="text-xs text-navy-400 truncate">{user?.email}</p>
                </div>
                <Link
                  to={settingsPath}
                  onClick={() => setMenuOpen(false)}
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-navy-600 dark:text-navy-300 hover:bg-navy-50 dark:hover:bg-navy-700 transition-colors"
                >
                  <Settings className="w-4 h-4" />
                  Settings
                </Link>
                <button
                  onClick={handleLogout}
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                  Log out
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
