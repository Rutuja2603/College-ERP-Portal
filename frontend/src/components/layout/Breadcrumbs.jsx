import { Link, useLocation } from "react-router-dom";
import { ChevronRight, Home } from "lucide-react";

// Maps a path *segment* to a readable label. Segments not listed here
// (like a Mongo ObjectId) are either skipped or replaced with "Details".
const LABELS = {
  admin: "Dashboard",
  student: "Dashboard",
  students: "Students",
  faculty: "Faculty",
  courses: "Courses",
  attendance: "Attendance",
  results: "Results",
  fees: "Fees",
  notifications: "Notifications",
  "activity-log": "Activity History",
  settings: "Settings",
  assignments: "Assignments",
  timetable: "Timetable",
  calendar: "Calendar",
  new: "Add New",
  edit: "Edit",
  mark: "Mark Attendance",
  records: "Records",
  reports: "Reports",
  entry: "Enter Marks",
  add: "Add Fee",
  pending: "Pending Report",
  send: "Send Notification",
  history: "Sent History",
};

// A 24-char hex string is a Mongo ObjectId - don't try to label it.
const isObjectId = (segment) => /^[a-f0-9]{24}$/i.test(segment);

export default function Breadcrumbs({ rootLabel = "Dashboard", rootTo }) {
  const location = useLocation();
  const segments = location.pathname.split("/").filter(Boolean);

  if (segments.length <= 1) return null; // just /admin or /student - nothing to show

  const crumbs = segments
    .map((segment, index) => {
      if (isObjectId(segment)) return null; // skip raw IDs in the trail
      const path = "/" + segments.slice(0, index + 1).join("/");
      const isLast = index === segments.length - 1;
      const label = LABELS[segment] || segment[0].toUpperCase() + segment.slice(1);
      return { label, path, isLast };
    })
    .filter(Boolean);

  // Root crumb (Dashboard) always leads.
  const rootPath = rootTo || `/${segments[0]}`;

  return (
    <nav className="flex items-center gap-1.5 text-sm mb-5 text-navy-400" aria-label="Breadcrumb">
      <Link to={rootPath} className="flex items-center gap-1 hover:text-navy-600 dark:hover:text-navy-200 transition-colors">
        <Home className="w-3.5 h-3.5" />
        {rootLabel}
      </Link>
      {crumbs.slice(1).map((crumb) => (
        <span key={crumb.path} className="flex items-center gap-1.5">
          <ChevronRight className="w-3.5 h-3.5" />
          {crumb.isLast ? (
            <span className="text-navy-700 dark:text-navy-200 font-medium">{crumb.label}</span>
          ) : (
            <Link to={crumb.path} className="hover:text-navy-600 dark:hover:text-navy-200 transition-colors">
              {crumb.label}
            </Link>
          )}
        </span>
      ))}
    </nav>
  );
}
