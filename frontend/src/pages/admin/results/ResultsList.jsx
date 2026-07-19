import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { toast } from "react-toastify";
import { ClipboardList, FileSpreadsheet, FileText, Trash2 } from "lucide-react";

import Card from "../../../components/ui/Card";
import Button from "../../../components/ui/Button";
import Select from "../../../components/ui/Select";
import Pagination from "../../../components/ui/Pagination";
import Spinner from "../../../components/ui/Spinner";
import EmptyState from "../../../components/ui/EmptyState";
import ConfirmDialog from "../../../components/ui/ConfirmDialog";
import { resultApi, GRADE_COLORS } from "../../../api/resultApi";
import { courseApi } from "../../../api/courseApi";
import { DEPARTMENTS, downloadBlob } from "../../../api/studentApi";

export default function ResultsList() {
  const [results, setResults] = useState([]);
  const [courses, setCourses] = useState([]);
  const [meta, setMeta] = useState({ page: 1, page_size: 10, total_items: 0, total_pages: 1 });
  const [isLoading, setIsLoading] = useState(true);
  const [isExporting, setIsExporting] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [courseId, setCourseId] = useState("");
  const [semester, setSemester] = useState("");
  const [department, setDepartment] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);

  useEffect(() => {
    courseApi.list({ page: 1, page_size: 100 }).then(({ data }) => setCourses(data.items));
  }, []);

  const queryParams = useMemo(
    () => ({
      page,
      page_size: 10,
      ...(courseId && { course_id: courseId }),
      ...(semester && { semester }),
      ...(department && { department }),
      ...(status && { status }),
    }),
    [page, courseId, semester, department, status]
  );

  const fetchResults = async () => {
    setIsLoading(true);
    try {
      const { data } = await resultApi.list(queryParams);
      setResults(data.items);
      setMeta(data.meta);
    } catch {
      toast.error("Could not load results");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchResults();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryParams]);

  useEffect(() => {
    setPage(1);
  }, [courseId, semester, department, status]);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await resultApi.remove(deleteTarget.id);
      toast.success("Result deleted");
      setDeleteTarget(null);
      fetchResults();
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not delete result");
    } finally {
      setIsDeleting(false);
    }
  };

  const handleExport = async (format) => {
    setIsExporting(format);
    try {
      const { page: _p, page_size: _ps, ...filterParams } = queryParams;
      const { data } =
        format === "pdf" ? await resultApi.exportPdf(filterParams) : await resultApi.exportExcel(filterParams);
      downloadBlob(data, format === "pdf" ? "results.pdf" : "results.xlsx");
    } catch {
      toast.error("Export failed");
    } finally {
      setIsExporting(null);
    }
  };

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <h2 className="font-display text-xl font-semibold text-navy-900 dark:text-white">Results Records</h2>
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
          <Select value={semester} onChange={(e) => setSemester(e.target.value)} placeholder="All semesters">
            {Array.from({ length: 12 }, (_, i) => i + 1).map((s) => (
              <option key={s} value={s}>
                Semester {s}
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
          <Select value={status} onChange={(e) => setStatus(e.target.value)} placeholder="All statuses">
            <option value="pass">Pass</option>
            <option value="fail">Fail</option>
          </Select>
        </div>
      </Card>

      <Card className="!p-0 overflow-hidden">
        {isLoading ? (
          <Spinner label="Loading results..." />
        ) : results.length === 0 ? (
          <EmptyState icon={ClipboardList} title="No results yet" message="Enter marks from the 'Enter Marks' tab to see records here." />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-navy-100 dark:border-navy-700 text-left text-navy-500 dark:text-navy-400">
                    <th className="px-5 py-3 font-medium">Student</th>
                    <th className="px-5 py-3 font-medium">Course</th>
                    <th className="px-5 py-3 font-medium">Semester</th>
                    <th className="px-5 py-3 font-medium">Marks</th>
                    <th className="px-5 py-3 font-medium">Grade</th>
                    <th className="px-5 py-3 font-medium">Status</th>
                    <th className="px-5 py-3 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {results.map((r) => (
                    <tr key={r.id} className="border-b border-navy-50 dark:border-navy-700/60 last:border-0">
                      <td className="px-5 py-3">
                        <p className="font-medium text-navy-800 dark:text-navy-100">{r.student_name}</p>
                        <p className="text-xs font-mono text-navy-400">{r.roll_number}</p>
                      </td>
                      <td className="px-5 py-3 text-navy-600 dark:text-navy-300">{r.course_code}</td>
                      <td className="px-5 py-3 text-navy-600 dark:text-navy-300">{r.semester}</td>
                      <td className="px-5 py-3 text-navy-600 dark:text-navy-300">
                        {r.marks_obtained}/{r.max_marks}
                      </td>
                      <td className="px-5 py-3">
                        <span className={`font-semibold ${GRADE_COLORS[r.grade]}`}>{r.grade}</span>
                      </td>
                      <td className="px-5 py-3 capitalize text-navy-600 dark:text-navy-300">{r.status}</td>
                      <td className="px-5 py-3 text-right">
                        <button
                          onClick={() => setDeleteTarget(r)}
                          className="w-8 h-8 flex items-center justify-center rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                          aria-label={`Delete result for ${r.student_name}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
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

      <ConfirmDialog
        isOpen={!!deleteTarget}
        title="Delete this result?"
        message={`This will remove the result for ${deleteTarget?.student_name} in ${deleteTarget?.course_code}.`}
        isLoading={isDeleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </motion.div>
  );
}
