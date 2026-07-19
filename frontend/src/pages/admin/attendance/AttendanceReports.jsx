import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { toast } from "react-toastify";
import { BarChart3 } from "lucide-react";

import Card from "../../../components/ui/Card";
import Select from "../../../components/ui/Select";
import Spinner from "../../../components/ui/Spinner";
import EmptyState from "../../../components/ui/EmptyState";
import { attendanceApi } from "../../../api/attendanceApi";
import { courseApi } from "../../../api/courseApi";

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

function percentageColor(pct) {
  if (pct >= 75) return "text-green-600 dark:text-green-400";
  if (pct >= 50) return "text-amber-600 dark:text-amber-400";
  return "text-red-600 dark:text-red-400";
}

export default function AttendanceReports() {
  const now = new Date();
  const [courses, setCourses] = useState([]);
  const [courseId, setCourseId] = useState("");
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [report, setReport] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    courseApi.list({ page: 1, page_size: 100 }).then(({ data }) => setCourses(data.items));
  }, []);

  useEffect(() => {
    if (!courseId) {
      setReport(null);
      return;
    }
    setIsLoading(true);
    attendanceApi
      .monthlyReport(courseId, year, month)
      .then(({ data }) => setReport(data))
      .catch(() => toast.error("Could not load report"))
      .finally(() => setIsLoading(false));
  }, [courseId, year, month]);

  const years = Array.from({ length: 5 }, (_, i) => now.getFullYear() - i);

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
      <div className="mb-6">
        <h2 className="font-display text-xl font-semibold text-navy-900 dark:text-white">Monthly Attendance Report</h2>
        <p className="text-sm text-navy-500 dark:text-navy-400 mt-1">
          Per-student attendance breakdown for a course and month.
        </p>
      </div>

      <Card className="mb-4 !p-4">
        <div className="grid sm:grid-cols-3 gap-3">
          <Select value={courseId} onChange={(e) => setCourseId(e.target.value)} placeholder="Select a course">
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.course_name} ({c.course_code})
              </option>
            ))}
          </Select>
          <Select value={month} onChange={(e) => setMonth(Number(e.target.value))}>
            {MONTHS.map((m, i) => (
              <option key={m} value={i + 1}>
                {m}
              </option>
            ))}
          </Select>
          <Select value={year} onChange={(e) => setYear(Number(e.target.value))}>
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </Select>
        </div>
      </Card>

      {!courseId ? (
        <EmptyState icon={BarChart3} title="Choose a course" message="Select a course above to see its monthly attendance report." />
      ) : isLoading ? (
        <Spinner label="Loading report..." />
      ) : !report || report.students.length === 0 ? (
        <EmptyState icon={BarChart3} title="No attendance data" message="No attendance was marked for this course in the selected month." />
      ) : (
        <Card className="!p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-navy-100 dark:border-navy-700 text-left text-navy-500 dark:text-navy-400">
                  <th className="px-5 py-3 font-medium">Student</th>
                  <th className="px-5 py-3 font-medium text-center">Present</th>
                  <th className="px-5 py-3 font-medium text-center">Absent</th>
                  <th className="px-5 py-3 font-medium text-center">Late</th>
                  <th className="px-5 py-3 font-medium text-center">Excused</th>
                  <th className="px-5 py-3 font-medium text-center">Total Days</th>
                  <th className="px-5 py-3 font-medium text-right">Attendance %</th>
                </tr>
              </thead>
              <tbody>
                {report.students.map((s) => (
                  <tr key={s.student_id} className="border-b border-navy-50 dark:border-navy-700/60 last:border-0">
                    <td className="px-5 py-3">
                      <p className="font-medium text-navy-800 dark:text-navy-100">{s.student_name}</p>
                      <p className="text-xs font-mono text-navy-400">{s.roll_number}</p>
                    </td>
                    <td className="px-5 py-3 text-center text-navy-600 dark:text-navy-300">{s.present_days}</td>
                    <td className="px-5 py-3 text-center text-navy-600 dark:text-navy-300">{s.absent_days}</td>
                    <td className="px-5 py-3 text-center text-navy-600 dark:text-navy-300">{s.late_days}</td>
                    <td className="px-5 py-3 text-center text-navy-600 dark:text-navy-300">{s.excused_days}</td>
                    <td className="px-5 py-3 text-center text-navy-600 dark:text-navy-300">{s.total_days}</td>
                    <td className={`px-5 py-3 text-right font-semibold ${percentageColor(s.attendance_percentage)}`}>
                      {s.attendance_percentage}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </motion.div>
  );
}
