import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { toast } from "react-toastify";
import { CalendarCheck } from "lucide-react";

import Card from "../../components/ui/Card";
import Select from "../../components/ui/Select";
import Badge from "../../components/ui/Badge";
import Pagination from "../../components/ui/Pagination";
import Spinner from "../../components/ui/Spinner";
import EmptyState from "../../components/ui/EmptyState";
import { STATUS_META } from "../../api/attendanceApi";
import apiClient from "../../api/axiosClient";

export default function MyAttendance() {
  const [courses, setCourses] = useState([]);
  const [courseId, setCourseId] = useState("");
  const [summary, setSummary] = useState(null);
  const [records, setRecords] = useState([]);
  const [meta, setMeta] = useState({ page: 1, page_size: 10, total_items: 0, total_pages: 1 });
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    apiClient.get("/student/courses").then(({ data }) => setCourses(data));
  }, []);

  const queryParams = useMemo(
    () => ({ page, page_size: 15, ...(courseId && { course_id: courseId }) }),
    [page, courseId]
  );

  useEffect(() => {
    setIsLoading(true);
    Promise.all([
      apiClient.get("/student/attendance/summary", { params: courseId ? { course_id: courseId } : {} }),
      apiClient.get("/student/attendance", { params: queryParams }),
    ])
      .then(([summaryRes, listRes]) => {
        setSummary(summaryRes.data);
        setRecords(listRes.data.items);
        setMeta(listRes.data.meta);
      })
      .catch(() => toast.error("Could not load your attendance"))
      .finally(() => setIsLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryParams]);

  useEffect(() => {
    setPage(1);
  }, [courseId]);

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
      <div className="mb-6">
        <h2 className="font-display text-xl font-semibold text-navy-900 dark:text-white">My Attendance</h2>
        <p className="text-sm text-navy-500 dark:text-navy-400 mt-1">
          Your attendance history across all courses.
        </p>
      </div>

      <Card className="mb-4 !p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="max-w-xs w-full">
            <Select value={courseId} onChange={(e) => setCourseId(e.target.value)} placeholder="All courses">
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.course_name}
                </option>
              ))}
            </Select>
          </div>
          {summary && (
            <div className="text-right">
              <p className="text-2xl font-display font-semibold text-navy-900 dark:text-white">
                {summary.attendance_percentage}%
              </p>
              <p className="text-xs text-navy-400">
                {summary.present_days} present / {summary.total_days} total days
              </p>
            </div>
          )}
        </div>
      </Card>

      <Card className="!p-0 overflow-hidden">
        {isLoading ? (
          <Spinner label="Loading attendance..." />
        ) : records.length === 0 ? (
          <EmptyState icon={CalendarCheck} title="No attendance records yet" message="Once your instructor marks attendance, it will show up here." />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-navy-100 dark:border-navy-700 text-left text-navy-500 dark:text-navy-400">
                    <th className="px-5 py-3 font-medium">Date</th>
                    <th className="px-5 py-3 font-medium">Course</th>
                    <th className="px-5 py-3 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {records.map((r) => (
                    <tr key={r.id} className="border-b border-navy-50 dark:border-navy-700/60 last:border-0">
                      <td className="px-5 py-3 text-navy-600 dark:text-navy-300">{r.date}</td>
                      <td className="px-5 py-3 text-navy-600 dark:text-navy-300">
                        {r.course_name} <span className="text-xs font-mono text-navy-400">({r.course_code})</span>
                      </td>
                      <td className="px-5 py-3">
                        <Badge variant={STATUS_META[r.status].badge}>{STATUS_META[r.status].label}</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="px-5 pb-4">
              <Pagination
                page={meta.page}
                totalPages={meta.total_pages}
                totalItems={meta.total_items}
                pageSize={meta.page_size}
                onPageChange={setPage}
              />
            </div>
          </>
        )}
      </Card>
    </motion.div>
  );
}
