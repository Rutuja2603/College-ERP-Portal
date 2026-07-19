import { Navigate, Route, Routes } from "react-router-dom";

import ProtectedRoute from "../components/common/ProtectedRoute";
import RoleRoute from "../components/common/RoleRoute";
import AdminLayout from "../components/layout/AdminLayout";
import StudentLayout from "../components/layout/StudentLayout";

import Login from "../pages/auth/Login";
import Signup from "../pages/auth/Signup";
import ForgotPassword from "../pages/auth/ForgotPassword";
import ResetPassword from "../pages/auth/ResetPassword";
import VerifyEmail from "../pages/auth/VerifyEmail";

import AdminDashboard from "../pages/admin/AdminDashboard";
import StudentList from "../pages/admin/students/StudentList";
import StudentForm from "../pages/admin/students/StudentForm";
import FacultyList from "../pages/admin/faculty/FacultyList";
import FacultyForm from "../pages/admin/faculty/FacultyForm";
import CourseList from "../pages/admin/courses/CourseList";
import CourseForm from "../pages/admin/courses/CourseForm";
import AttendanceLayout from "../components/layout/AttendanceLayout";
import AttendanceMark from "../pages/admin/attendance/AttendanceMark";
import AttendanceList from "../pages/admin/attendance/AttendanceList";
import AttendanceReports from "../pages/admin/attendance/AttendanceReports";
import ResultsLayout from "../components/layout/ResultsLayout";
import ResultsEntry from "../pages/admin/results/ResultsEntry";
import ResultsList from "../pages/admin/results/ResultsList";
import ResultsReports from "../pages/admin/results/ResultsReports";
import FeesLayout from "../components/layout/FeesLayout";
import FeeForm from "../pages/admin/fees/FeeForm";
import FeesList from "../pages/admin/fees/FeesList";
import FeesPendingReport from "../pages/admin/fees/FeesPendingReport";
import NotificationsLayout from "../components/layout/NotificationsLayout";
import SendNotification from "../pages/admin/notifications/SendNotification";
import NotificationsList from "../pages/admin/notifications/NotificationsList";
import ActivityHistory from "../pages/admin/activity/ActivityHistory";
import AssignmentsPage from "../pages/admin/assignments/AssignmentsPage";
import TimetablePage from "../pages/admin/schedule/TimetablePage";
import CalendarPage from "../pages/admin/schedule/CalendarPage";
import SettingsPage from "../pages/settings/SettingsPage";

import StudentDashboard from "../pages/student/StudentDashboard";
import MyCourses from "../pages/student/MyCourses";
import MyAttendance from "../pages/student/MyAttendance";
import MyResults from "../pages/student/MyResults";
import MyFees from "../pages/student/MyFees";
import MyNotifications from "../pages/student/MyNotifications";
import MyAssignments from "../pages/student/MyAssignments";
import MyTimetable from "../pages/student/MyTimetable";
import MyCalendar from "../pages/student/MyCalendar";

import NotFound from "../pages/errors/NotFound";
import Forbidden from "../pages/errors/Forbidden";
import ServerError from "../pages/errors/ServerError";

import { useAuth } from "../hooks/useAuth";

function RoleHome() {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={user.role === "admin" ? "/admin" : "/student"} replace />;
}

export default function AppRoutes() {
  return (
    <Routes>
      {/* Public */}
      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<Signup />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route path="/verify-email" element={<VerifyEmail />} />

      <Route path="/" element={<RoleHome />} />

      {/* Protected */}
      <Route element={<ProtectedRoute />}>
        <Route element={<RoleRoute allowedRoles={["admin"]} />}>
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<AdminDashboard />} />
            <Route path="students" element={<StudentList />} />
            <Route path="students/new" element={<StudentForm />} />
            <Route path="students/:id/edit" element={<StudentForm />} />
            <Route path="faculty" element={<FacultyList />} />
            <Route path="faculty/new" element={<FacultyForm />} />
            <Route path="faculty/:id/edit" element={<FacultyForm />} />
            <Route path="courses" element={<CourseList />} />
            <Route path="courses/new" element={<CourseForm />} />
            <Route path="courses/:id/edit" element={<CourseForm />} />
            <Route path="attendance" element={<AttendanceLayout />}>
              <Route index element={<Navigate to="/admin/attendance/mark" replace />} />
              <Route path="mark" element={<AttendanceMark />} />
              <Route path="records" element={<AttendanceList />} />
              <Route path="reports" element={<AttendanceReports />} />
            </Route>
            <Route path="results" element={<ResultsLayout />}>
              <Route index element={<Navigate to="/admin/results/entry" replace />} />
              <Route path="entry" element={<ResultsEntry />} />
              <Route path="records" element={<ResultsList />} />
              <Route path="reports" element={<ResultsReports />} />
            </Route>
            <Route path="assignments" element={<AssignmentsPage />} />
            <Route path="timetable" element={<TimetablePage />} />
            <Route path="calendar" element={<CalendarPage />} />
            <Route path="fees" element={<FeesLayout />}>
              <Route index element={<Navigate to="/admin/fees/add" replace />} />
              <Route path="add" element={<FeeForm />} />
              <Route path="records" element={<FeesList />} />
              <Route path="pending" element={<FeesPendingReport />} />
            </Route>
            <Route path="notifications" element={<NotificationsLayout />}>
              <Route index element={<Navigate to="/admin/notifications/send" replace />} />
              <Route path="send" element={<SendNotification />} />
              <Route path="history" element={<NotificationsList />} />
            </Route>
            <Route path="activity-log" element={<ActivityHistory />} />
            <Route path="settings" element={<SettingsPage />} />
          </Route>
        </Route>

        <Route element={<RoleRoute allowedRoles={["student"]} />}>
          <Route path="/student" element={<StudentLayout />}>
            <Route index element={<StudentDashboard />} />
            <Route path="courses" element={<MyCourses />} />
            <Route path="attendance" element={<MyAttendance />} />
            <Route path="results" element={<MyResults />} />
            <Route path="assignments" element={<MyAssignments />} />
            <Route path="timetable" element={<MyTimetable />} />
            <Route path="calendar" element={<MyCalendar />} />
            <Route path="fees" element={<MyFees />} />
            <Route path="notifications" element={<MyNotifications />} />
            <Route path="settings" element={<SettingsPage />} />
          </Route>
        </Route>
      </Route>

      {/* Errors */}
      <Route path="/403" element={<Forbidden />} />
      <Route path="/500" element={<ServerError />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
