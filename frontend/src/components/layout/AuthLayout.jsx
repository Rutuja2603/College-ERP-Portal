import { GraduationCap } from "lucide-react";

export default function AuthLayout({ title, subtitle, children }) {
  return (
    <div className="min-h-screen grid lg:grid-cols-2">
      {/* Left panel - brand/signature */}
      <div className="hidden lg:flex flex-col justify-between bg-navy-900 text-white p-12 relative overflow-hidden">
        <div className="absolute inset-0 opacity-[0.07] pointer-events-none">
          <svg width="100%" height="100%">
            <defs>
              <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
                <path d="M 40 0 L 0 0 0 40" fill="none" stroke="white" strokeWidth="1" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#grid)" />
          </svg>
        </div>
        <div className="relative flex items-center gap-2">
          <div className="w-9 h-9 rounded-lg bg-amber-400 text-amber-950 flex items-center justify-center">
            <GraduationCap className="w-5 h-5" />
          </div>
          <span className="font-display font-semibold text-lg">College ERP Portal</span>
        </div>
        <div className="relative max-w-md">
          <h2 className="font-display text-3xl font-medium leading-snug mb-4">
            One portal for every record on campus.
          </h2>
          <p className="text-navy-300 text-sm leading-relaxed">
            Attendance, results, fees, and faculty coordination - built for administrators
            and students who need answers, not spreadsheets.
          </p>
        </div>
        <p className="relative text-xs text-navy-400">
          &copy; {new Date().getFullYear()} College ERP Portal. All records secured.
        </p>
      </div>

      {/* Right panel - form */}
      <div className="flex flex-col justify-center px-6 py-12 sm:px-12 lg:px-16">
        <div className="w-full max-w-sm mx-auto">
          <div className="lg:hidden flex items-center gap-2 mb-8">
            <div className="w-8 h-8 rounded-lg bg-navy-700 text-white flex items-center justify-center">
              <GraduationCap className="w-4.5 h-4.5" />
            </div>
            <span className="font-display font-semibold text-navy-900 dark:text-white">
              College ERP Portal
            </span>
          </div>
          <h1 className="font-display text-2xl font-semibold text-navy-900 dark:text-white mb-1.5">
            {title}
          </h1>
          {subtitle && <p className="text-sm text-navy-500 dark:text-navy-400 mb-7">{subtitle}</p>}
          {children}
        </div>
      </div>
    </div>
  );
}
