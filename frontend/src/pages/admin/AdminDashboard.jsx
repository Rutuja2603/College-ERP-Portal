import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { GraduationCap, ShieldCheck, Users, BookOpen, Wallet, CalendarCheck, AlertCircle } from "lucide-react";
import Card from "../../components/ui/Card";
import StatCard from "../../components/ui/StatCard";
import Spinner from "../../components/ui/Spinner";
import { dashboardApi } from "../../api/authApi";
import { useAuth } from "../../hooks/useAuth";

const NAVY = ["#243c5c", "#3f6293", "#5c7fb0", "#87a1c9", "#b0c1dd", "#d8891a", "#e6a52b", "#edbd52"];

function monthLabel(yyyyMm) {
  const [y, m] = yyyyMm.split("-");
  return new Date(Number(y), Number(m) - 1).toLocaleDateString(undefined, { month: "short", year: "2-digit" });
}

export default function AdminDashboard() {
  const { user } = useAuth();
  const [summary, setSummary] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    dashboardApi
      .getAdminSummary()
      .then(({ data }) => setSummary(data))
      .finally(() => setIsLoading(false));
  }, []);

  if (isLoading) return <Spinner label="Loading dashboard..." />;

  const departmentData = summary?.students_by_department ?? [];
  const admissionsData = (summary?.monthly_admissions ?? []).map((r) => ({ ...r, label: monthLabel(r.month) }));
  const courseData = summary?.course_distribution ?? [];
  const revenueData = (summary?.revenue_analytics ?? []).map((r) => ({ ...r, label: monthLabel(r.month) }));

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
      <div className="mb-6">
        <h2 className="font-display text-xl font-semibold text-navy-900 dark:text-white">
          Welcome, {user?.full_name?.split(" ")[0]}
        </h2>
        <p className="text-sm text-navy-500 dark:text-navy-400 mt-1">
          Here's a quick look at your institution today.
        </p>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard icon={Users} label="Total Students" value={summary?.total_students ?? 0} />
        <StatCard icon={GraduationCap} label="Total Faculty" value={summary?.total_faculty ?? 0} accent="amber" />
        <StatCard icon={BookOpen} label="Total Courses" value={summary?.total_courses ?? 0} />
        <StatCard icon={ShieldCheck} label="Total Admins" value={summary?.total_admins ?? 0} accent="amber" />
        <StatCard
          icon={CalendarCheck}
          label="Attendance Rate"
          value={`${summary?.overall_attendance_percentage ?? 0}%`}
        />
        <StatCard icon={AlertCircle} label="Pending Fees" value={summary?.pending_fees_count ?? 0} accent="amber" />
        <StatCard
          icon={Wallet}
          label="Fee Collection"
          value={`Rs. ${(summary?.total_fee_collection ?? 0).toLocaleString()}`}
        />
      </div>

      <div className="grid lg:grid-cols-2 gap-6 mb-6">
        <Card>
          <h3 className="font-medium text-navy-800 dark:text-navy-100 mb-4">Students by Department</h3>
          {departmentData.length === 0 ? (
            <p className="text-sm text-navy-400 italic py-8 text-center">No student data yet.</p>
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={departmentData} layout="vertical" margin={{ left: 8 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#d7e0ee" />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12, fill: "#5c7fb0" }} />
                <YAxis
                  type="category"
                  dataKey="department"
                  width={140}
                  tick={{ fontSize: 11, fill: "#3f6293" }}
                />
                <Tooltip contentStyle={{ borderRadius: 8, fontSize: 13 }} />
                <Bar dataKey="count" fill="#243c5c" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </Card>

        <Card>
          <h3 className="font-medium text-navy-800 dark:text-navy-100 mb-4">Course Distribution (by enrollment)</h3>
          {courseData.length === 0 ? (
            <p className="text-sm text-navy-400 italic py-8 text-center">No course enrollments yet.</p>
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Pie
                  data={courseData}
                  dataKey="enrolled_count"
                  nameKey="course_name"
                  cx="50%"
                  cy="50%"
                  outerRadius={90}
                  label={({ course_code, enrolled_count }) => `${course_code}: ${enrolled_count}`}
                  labelLine={false}
                  fontSize={11}
                >
                  {courseData.map((_, i) => (
                    <Cell key={i} fill={NAVY[i % NAVY.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ borderRadius: 8, fontSize: 13 }} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </Card>

        <Card>
          <h3 className="font-medium text-navy-800 dark:text-navy-100 mb-4">Monthly Admissions</h3>
          {admissionsData.length === 0 ? (
            <p className="text-sm text-navy-400 italic py-8 text-center">No admissions recorded yet.</p>
          ) : (
            <ResponsiveContainer width="100%" height={240}>
              <LineChart data={admissionsData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#d7e0ee" />
                <XAxis dataKey="label" tick={{ fontSize: 12, fill: "#5c7fb0" }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "#5c7fb0" }} />
                <Tooltip contentStyle={{ borderRadius: 8, fontSize: 13 }} />
                <Line type="monotone" dataKey="count" stroke="#243c5c" strokeWidth={2.5} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          )}
        </Card>

        <Card>
          <h3 className="font-medium text-navy-800 dark:text-navy-100 mb-4">Revenue Analytics (last 6 months)</h3>
          {revenueData.length === 0 ? (
            <p className="text-sm text-navy-400 italic py-8 text-center">No payments recorded yet.</p>
          ) : (
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={revenueData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#d7e0ee" />
                <XAxis dataKey="label" tick={{ fontSize: 12, fill: "#5c7fb0" }} />
                <YAxis tick={{ fontSize: 12, fill: "#5c7fb0" }} />
                <Tooltip contentStyle={{ borderRadius: 8, fontSize: 13 }} formatter={(v) => `Rs. ${v.toLocaleString()}`} />
                <Bar dataKey="total" fill="#d8891a" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </Card>
      </div>

      {summary?.note && (
        <p className="text-xs text-navy-400 italic">{summary.note}</p>
      )}
    </motion.div>
  );
}
