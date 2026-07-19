import { Outlet } from "react-router-dom";
import {
  LayoutDashboard, Users, GraduationCap, BookOpen, CalendarCheck, ClipboardList,
  Wallet, Bell, History, Settings, FileText, Calendar, CalendarDays,
} from "lucide-react";
import Sidebar from "./Sidebar";
import Navbar from "./Navbar";
import Breadcrumbs from "./Breadcrumbs";

const navItems = [
  { label: "Dashboard", to: "/admin", icon: LayoutDashboard, end: true },
  { label: "Students", to: "/admin/students", icon: Users },
  { label: "Faculty", to: "/admin/faculty", icon: GraduationCap },
  { label: "Courses", to: "/admin/courses", icon: BookOpen },
  { label: "Attendance", to: "/admin/attendance", icon: CalendarCheck },
  { label: "Results", to: "/admin/results", icon: ClipboardList },
  { label: "Assignments", to: "/admin/assignments", icon: FileText },
  { label: "Timetable", to: "/admin/timetable", icon: Calendar },
  { label: "Calendar", to: "/admin/calendar", icon: CalendarDays },
  { label: "Fees", to: "/admin/fees", icon: Wallet },
  { label: "Notifications", to: "/admin/notifications", icon: Bell },
  { label: "Activity Log", to: "/admin/activity-log", icon: History },
  { label: "Settings", to: "/admin/settings", icon: Settings },
];

export default function AdminLayout() {
  return (
    <div className="flex min-h-screen">
      <Sidebar navItems={navItems} roleLabel="Admin Panel" />
      <div className="flex-1 min-w-0">
        <Navbar title="Admin Dashboard" showSearch />
        <main className="p-5 md:p-8">
          <Breadcrumbs rootLabel="Dashboard" rootTo="/admin" />
          <Outlet />
        </main>
      </div>
    </div>
  );
}
