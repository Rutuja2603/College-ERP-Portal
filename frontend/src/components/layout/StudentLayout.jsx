import { useEffect, useState } from "react";
import { Outlet } from "react-router-dom";
import {
  LayoutDashboard, BookOpen, CalendarCheck, GraduationCap, Wallet, Bell,
  Settings, FileText, Calendar, CalendarDays,
} from "lucide-react";
import Sidebar from "./Sidebar";
import Navbar from "./Navbar";
import Breadcrumbs from "./Breadcrumbs";
import { notificationApi } from "../../api/notificationApi";

export default function StudentLayout() {
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    notificationApi
      .myUnreadCount()
      .then(({ data }) => setUnreadCount(data.unread_count))
      .catch(() => {});
  }, []);

  const navItems = [
    { label: "Dashboard", to: "/student", icon: LayoutDashboard, end: true },
    { label: "My Courses", to: "/student/courses", icon: BookOpen },
    { label: "My Attendance", to: "/student/attendance", icon: CalendarCheck },
    { label: "My Results", to: "/student/results", icon: GraduationCap },
    { label: "Assignments", to: "/student/assignments", icon: FileText },
    { label: "Timetable", to: "/student/timetable", icon: Calendar },
    { label: "Calendar", to: "/student/calendar", icon: CalendarDays },
    { label: "My Fees", to: "/student/fees", icon: Wallet },
    { label: "Notifications", to: "/student/notifications", icon: Bell, badge: unreadCount },
    { label: "Settings", to: "/student/settings", icon: Settings },
  ];

  return (
    <div className="flex min-h-screen">
      <Sidebar navItems={navItems} roleLabel="Student Portal" />
      <div className="flex-1 min-w-0">
        <Navbar title="My Dashboard" />
        <main className="p-5 md:p-8">
          <Breadcrumbs rootLabel="Dashboard" rootTo="/student" />
          <Outlet />
        </main>
      </div>
    </div>
  );
}
