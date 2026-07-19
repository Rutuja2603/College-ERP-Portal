import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { toast } from "react-toastify";
import {
  BookOpen,
  FileSpreadsheet,
  FileText,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";

import Card from "../../../components/ui/Card";
import Button from "../../../components/ui/Button";
import Select from "../../../components/ui/Select";
import Badge from "../../../components/ui/Badge";
import Pagination from "../../../components/ui/Pagination";
import Spinner from "../../../components/ui/Spinner";
import EmptyState from "../../../components/ui/EmptyState";
import ConfirmDialog from "../../../components/ui/ConfirmDialog";
import { courseApi, COURSE_STATUSES } from "../../../api/courseApi";
import { DEPARTMENTS, downloadBlob } from "../../../api/studentApi";
import { useDebouncedValue } from "../../../hooks/useDebouncedValue";

const STATUS_BADGE_VARIANT = { active: "active", inactive: "inactive", completed: "graduated" };

export default function CourseList() {
  const [courses, setCourses] = useState([]);
  const [meta, setMeta] = useState({ page: 1, page_size: 10, total_items: 0, total_pages: 1 });
  const [isLoading, setIsLoading] = useState(true);
  const [isExporting, setIsExporting] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [search, setSearch] = useState("");
  const [department, setDepartment] = useState("");
  const [semester, setSemester] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);

  const debouncedSearch = useDebouncedValue(search, 400);

  const queryParams = useMemo(
    () => ({
      page,
      page_size: 10,
      ...(debouncedSearch && { search: debouncedSearch }),
      ...(department && { department }),
      ...(semester && { semester }),
      ...(status && { status }),
    }),
    [page, debouncedSearch, department, semester, status]
  );

  const fetchCourses = async () => {
    setIsLoading(true);
    try {
      const { data } = await courseApi.list(queryParams);
      setCourses(data.items);
      setMeta(data.meta);
    } catch {
      toast.error("Could not load courses");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchCourses();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryParams]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, department, semester, status]);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await courseApi.remove(deleteTarget.id);
      toast.success(`${deleteTarget.course_name} was removed`);
      setDeleteTarget(null);
      fetchCourses();
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not delete course");
    } finally {
      setIsDeleting(false);
    }
  };

  const handleExport = async (format) => {
    setIsExporting(format);
    try {
      const { page: _p, page_size: _ps, ...filterParams } = queryParams;
      const { data } =
        format === "pdf" ? await courseApi.exportPdf(filterParams) : await courseApi.exportExcel(filterParams);
      downloadBlob(data, format === "pdf" ? "courses.pdf" : "courses.xlsx");
    } catch {
      toast.error("Export failed");
    } finally {
      setIsExporting(null);
    }
  };

  const hasFilters = search || department || semester || status;

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <h2 className="font-display text-xl font-semibold text-navy-900 dark:text-white">Courses</h2>
          <p className="text-sm text-navy-500 dark:text-navy-400 mt-1">
            {meta.total_items} course{meta.total_items === 1 ? "" : "s"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" isLoading={isExporting === "pdf"} onClick={() => handleExport("pdf")}>
            <FileText className="w-4 h-4" /> PDF
          </Button>
          <Button variant="secondary" isLoading={isExporting === "excel"} onClick={() => handleExport("excel")}>
            <FileSpreadsheet className="w-4 h-4" /> Excel
          </Button>
          <Link to="/admin/courses/new">
            <Button>
              <Plus className="w-4 h-4" /> Add Course
            </Button>
          </Link>
        </div>
      </div>

      <Card className="mb-4 !p-4">
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-navy-400" />
            <input
              className="input-field pl-9"
              placeholder="Search course name or code..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Select value={department} onChange={(e) => setDepartment(e.target.value)} placeholder="All departments">
            {DEPARTMENTS.map((d) => (
              <option key={d} value={d}>
                {d}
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
          <Select value={status} onChange={(e) => setStatus(e.target.value)} placeholder="All statuses">
            {COURSE_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s[0].toUpperCase() + s.slice(1)}
              </option>
            ))}
          </Select>
        </div>
      </Card>

      <Card className="!p-0 overflow-hidden">
        {isLoading ? (
          <Spinner label="Loading courses..." />
        ) : courses.length === 0 ? (
          <EmptyState
            icon={BookOpen}
            title={hasFilters ? "No courses match your filters" : "No courses yet"}
            message={hasFilters ? "Try adjusting your search or filters." : "Add your first course to get started."}
            action={
              !hasFilters && (
                <Link to="/admin/courses/new">
                  <Button>
                    <Plus className="w-4 h-4" /> Add Course
                  </Button>
                </Link>
              )
            }
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-navy-100 dark:border-navy-700 text-left text-navy-500 dark:text-navy-400">
                    <th className="px-5 py-3 font-medium">Course</th>
                    <th className="px-5 py-3 font-medium">Department</th>
                    <th className="px-5 py-3 font-medium">Sem / Credits</th>
                    <th className="px-5 py-3 font-medium">Faculty</th>
                    <th className="px-5 py-3 font-medium">Enrollment</th>
                    <th className="px-5 py-3 font-medium">Status</th>
                    <th className="px-5 py-3 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {courses.map((c) => (
                    <tr
                      key={c.id}
                      className="border-b border-navy-50 dark:border-navy-700/60 last:border-0 hover:bg-navy-50/50 dark:hover:bg-navy-700/20 transition-colors"
                    >
                      <td className="px-5 py-3">
                        <p className="font-medium text-navy-800 dark:text-navy-100">{c.course_name}</p>
                        <p className="text-xs font-mono text-navy-400">{c.course_code}</p>
                      </td>
                      <td className="px-5 py-3 text-navy-600 dark:text-navy-300">{c.department}</td>
                      <td className="px-5 py-3 text-navy-600 dark:text-navy-300">
                        Sem {c.semester} · {c.credits} cr
                      </td>
                      <td className="px-5 py-3 text-navy-600 dark:text-navy-300">
                        {c.faculty_name || <span className="text-navy-400 italic">Unassigned</span>}
                      </td>
                      <td className="px-5 py-3 text-navy-600 dark:text-navy-300">
                        {c.enrolled_count} / {c.capacity}
                      </td>
                      <td className="px-5 py-3">
                        <Badge variant={STATUS_BADGE_VARIANT[c.status]}>{c.status}</Badge>
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <Link
                            to={`/admin/courses/${c.id}/edit`}
                            className="w-8 h-8 flex items-center justify-center rounded-lg text-navy-500 hover:bg-navy-100 dark:hover:bg-navy-700 transition-colors"
                            aria-label={`Edit ${c.course_name}`}
                          >
                            <Pencil className="w-4 h-4" />
                          </Link>
                          <button
                            onClick={() => setDeleteTarget(c)}
                            className="w-8 h-8 flex items-center justify-center rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                            aria-label={`Delete ${c.course_name}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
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

      <ConfirmDialog
        isOpen={!!deleteTarget}
        title="Delete this course?"
        message={`This will permanently remove "${deleteTarget?.course_name}" and its enrollment records. This can't be undone.`}
        isLoading={isDeleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </motion.div>
  );
}
