import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { BadgeCheck, BookOpen, CalendarCheck, Mail, ShieldAlert, UserX } from "lucide-react";
import Card from "../../components/ui/Card";
import StatCard from "../../components/ui/StatCard";
import Spinner from "../../components/ui/Spinner";
import Button from "../../components/ui/Button";
import EmptyState from "../../components/ui/EmptyState";
import { dashboardApi, authApi } from "../../api/authApi";
import { attendanceApi } from "../../api/attendanceApi";
import apiClient from "../../api/axiosClient";
import { useAuth } from "../../hooks/useAuth";
import { toast } from "react-toastify";

export default function StudentDashboard() {
  const { user } = useAuth();
  const [profile, setProfile] = useState(null);
  const [attendance, setAttendance] = useState(null);
  const [courses, setCourses] = useState([]);
  const [hasProfile, setHasProfile] = useState(true);
  const [isLoading, setIsLoading] = useState(true);
  const [isResending, setIsResending] = useState(false);

  useEffect(() => {
    dashboardApi
      .getStudentSummary()
      .then(({ data }) => {
        setProfile(data);
        return Promise.all([
          attendanceApi.myAttendanceSummary().then(({ data }) => setAttendance(data)),
          apiClient.get("/student/courses").then(({ data }) => setCourses(data)),
        ]);
      })
      .catch((err) => {
        if (err.response?.status === 404) setHasProfile(false);
      })
      .finally(() => setIsLoading(false));
  }, []);

  const handleResend = async () => {
    setIsResending(true);
    try {
      const { data } = await authApi.resendVerification(user.email);
      if (data.dev_url) {
        toast.info(
          <span>
            No email server configured -{" "}
            <a href={data.dev_url} className="underline font-medium">
              click here to verify
            </a>
          </span>,
          { autoClose: false }
        );
      } else {
        toast.success("Verification email sent. Please check your inbox.");
      }
    } finally {
      setIsResending(false);
    }
  };

  if (isLoading) return <Spinner label="Loading your dashboard..." />;

  if (!hasProfile) {
    return (
      <EmptyState
        icon={UserX}
        title="No student profile linked yet"
        message="Your login works, but an admin hasn't linked a student profile (roll number, department, etc.) to your account yet. Once they do, your dashboard, attendance, and courses will appear here."
      />
    );
  }

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
      <div className="mb-6">
        <h2 className="font-display text-xl font-semibold text-navy-900 dark:text-white">
          Welcome, {profile?.full_name?.split(" ")[0]}
        </h2>
        <p className="text-sm text-navy-500 dark:text-navy-400 mt-1">
          {profile?.roll_number} · {profile?.department} · Semester {profile?.semester}
        </p>
      </div>

      {!user?.is_email_verified && (
        <Card className="mb-6 border-amber-300/60 bg-amber-50/60 dark:bg-amber-900/10">
          <div className="flex items-start gap-3">
            <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="flex-1">
              <h3 className="font-medium text-navy-800 dark:text-navy-100 mb-1">Verify your email</h3>
              <p className="text-sm text-navy-500 dark:text-navy-400 mb-3">
                Please confirm {profile?.email} to unlock every feature of your student account.
              </p>
              <Button variant="secondary" isLoading={isResending} onClick={handleResend}>
                Resend verification email
              </Button>
            </div>
          </div>
        </Card>
      )}

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
        <StatCard
          icon={CalendarCheck}
          label="Overall Attendance"
          value={attendance ? `${attendance.attendance_percentage}%` : "-"}
        />
        <StatCard icon={BookOpen} label="Enrolled Courses" value={courses.length} accent="amber" />
        <StatCard icon={BadgeCheck} label="Status" value={profile?.status || "-"} />
      </div>

      <div className="grid sm:grid-cols-2 gap-4">
        <Card>
          <div className="flex items-center gap-2 mb-3">
            <BookOpen className="w-4.5 h-4.5 text-navy-500" />
            <h3 className="font-medium text-navy-800 dark:text-navy-100">My Courses</h3>
          </div>
          {courses.length === 0 ? (
            <p className="text-sm text-navy-400 italic">Not enrolled in any courses yet.</p>
          ) : (
            <ul className="space-y-2">
              {courses.map((c) => (
                <li key={c.id} className="flex justify-between text-sm">
                  <span className="text-navy-700 dark:text-navy-200">{c.course_name}</span>
                  <span className="text-navy-400 font-mono text-xs">{c.course_code}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <div className="flex items-center gap-2 mb-3">
            <Mail className="w-4.5 h-4.5 text-navy-500" />
            <h3 className="font-medium text-navy-800 dark:text-navy-100">What's coming next</h3>
          </div>
          <p className="text-sm text-navy-500 dark:text-navy-400 leading-relaxed">
            Timetable, results, fee status, and assignments will appear here as each module is
            completed in upcoming parts.
          </p>
        </Card>
      </div>
    </motion.div>
  );
}
