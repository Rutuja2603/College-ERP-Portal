import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { toast } from "react-toastify";
import { CalendarCheck, FileSpreadsheet, FileText } from "lucide-react";

import Card from "../../../components/ui/Card";
import Button from "../../../components/ui/Button";
import Select from "../../../components/ui/Select";
import Badge from "../../../components/ui/Badge";
import Pagination from "../../../components/ui/Pagination";
import Spinner from "../../../components/ui/Spinner";
import EmptyState from "../../../components/ui/EmptyState";
import { attendanceApi, STATUS_META, ATTENDANCE_STATUSES } from "../../../api/attendanceApi";
import { courseApi } from "../../../api/courseApi";
import { DEPARTMENTS, downloadBlob } from "../../../api/studentApi";

export default function AttendanceList() {
  const [records, setRecords] = useState([]);
  const [courses, setCourses] = useState([]);
  const [meta, setMeta] = useState({ page: 1, page_size: 10, total_items: 0, total_pages: 1 });
  const [isLoading, setIsLoading] = useState(true);
  const [isExporting, setIsExporting] = useState(null);
  const [savingId, setSavingId] = useState(null);

  const [courseId, setCourseId] = useState("");
  const [department, setDepartment] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [page, setPage] = useState(1);

  useEffect(() => {
    courseApi.list({ page: 1, page_size: 100 }).then(({ data }) => setCourses(data.items));
  }, []);

  const queryParams = useMemo(
    () => ({
      page,
      page_size: 10,
      ...(courseId && { course_id: courseId }),
      ...(department && { department }),
      ...(fromDate && { from_date: fromDate }),
      ...(toDate && { to_date: toDate }),
    }),
    [page, courseId, department, fromDate, toDate]
  );

  const fetchRecords = async () => {
    setIsLoading(true);
    try {
      const { data } = await attendanceApi.list(queryParams);
      setRecords(data.items);
      setMeta(data.meta);
    } catch {
      toast.error("Could not load attendance records");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchRecords();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryParams]);

  useEffect(() => {
    setPage(1);
  }, [courseId, department, fromDate, toDate]);

  const handleStatusChange = async (record, status) => {
    setSavingId(record.id);
    try {
      await attendanceApi.update(record.id, status);
      setRecords((prev) => prev.map((r) => (r.id === record.id ? { ...r, status } : r)));
      toast.success("Updated");
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not update record");
    } finally {
      setSavingId(null);
    }
  };

  const handleExport = async (format) => {
    setIsExporting(format);
    try {
      const { page: _p, page_size: _ps, ...filterParams } = queryParams;
      const { data } =
        format === "pdf" ? await attendanceApi.exportPdf(filterParams) : await attendanceApi.exportExcel(filterParams);
      downloadBlob(data, format === "pdf" ? "attendance.pdf" : "attendance.xlsx");
    } catch {
      toast.error("Export failed");
    } finally {
      setIsExporting(null);
    }
  };

  const hasFilters = courseId || department || fromDate || toDate;

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <h2 className="font-display text-xl font-semibold text-navy-900 dark:text-white">Attendance Records</h2>
          <p className="text-sm text-navy-500 dark:text-navy-400 mt-1">
            {meta.total_items} record{meta.total_items === 1 ? "" : "s"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" isLoading={isExporting === "pdf"} onClick={() => handleExport("pdf")}>
            <FileText className="w-4 h-4" /> PDF
          </Button>
          <Button variant="secondary" isLoading={isExporting === "excel"} onClick={() => handleExport("excel")}>
            <FileSpreadsheet className="w-4 h-4" /> Excel
          </Button>
        </div>
      </div>

      <Card className="mb-4 !p-4">
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <Select value={courseId} onChange={(e) => setCourseId(e.target.value)} placeholder="All courses">
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.course_name}
              </option>
            ))}
          </Select>
          <Select value={department} onChange={(e) => setDepartment(e.target.value)} placeholder="All departments">
            {DEPARTMENTS.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </Select>
          <input type="date" className="input-field" value={fromDate} onChange={(e) => setFromDate(e.target.value)} placeholder="From date" />
          <input type="date" className="input-field" value={toDate} onChange={(e) => setToDate(e.target.value)} placeholder="To date" />
        </div>
      </Card>

      <Card className="!p-0 overflow-hidden">
        {isLoading ? (
          <Spinner label="Loading attendance..." />
        ) : records.length === 0 ? (
          <EmptyState
            icon={CalendarCheck}
            title="No attendance records"
            message={hasFilters ? "Try adjusting your filters." : "Mark attendance for a course to see records here."}
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-navy-100 dark:border-navy-700 text-left text-navy-500 dark:text-navy-400">
                    <th className="px-5 py-3 font-medium">Date</th>
                    <th className="px-5 py-3 font-medium">Student</th>
                    <th className="px-5 py-3 font-medium">Course</th>
                    <th className="px-5 py-3 font-medium">Department</th>
                    <th className="px-5 py-3 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {records.map((r) => (
                    <tr key={r.id} className="border-b border-navy-50 dark:border-navy-700/60 last:border-0">
                      <td className="px-5 py-3 text-navy-600 dark:text-navy-300">{r.date}</td>
                      <td className="px-5 py-3">
                        <p className="font-medium text-navy-800 dark:text-navy-100">{r.student_name}</p>
                        <p className="text-xs font-mono text-navy-400">{r.roll_number}</p>
                      </td>
                      <td className="px-5 py-3 text-navy-600 dark:text-navy-300">{r.course_code}</td>
                      <td className="px-5 py-3 text-navy-600 dark:text-navy-300">{r.department}</td>
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-2">
                          <select
                            className="text-xs font-medium border border-navy-200 dark:border-navy-600 rounded-md px-2 py-1 bg-transparent"
                            value={r.status}
                            disabled={savingId === r.id}
                            onChange={(e) => handleStatusChange(r, e.target.value)}
                          >
                            {ATTENDANCE_STATUSES.map((s) => (
                              <option key={s} value={s}>
                                {STATUS_META[s].label}
                              </option>
                            ))}
                          </select>
                          <Badge variant={STATUS_META[r.status].badge}>{STATUS_META[r.status].label}</Badge>
                        </div>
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
