import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { toast } from "react-toastify";
import {
  FileSpreadsheet,
  FileText,
  Pencil,
  Plus,
  Search,
  Trash2,
  Users,
} from "lucide-react";

import Card from "../../../components/ui/Card";
import Button from "../../../components/ui/Button";
import Select from "../../../components/ui/Select";
import Badge from "../../../components/ui/Badge";
import Pagination from "../../../components/ui/Pagination";
import Spinner from "../../../components/ui/Spinner";
import EmptyState from "../../../components/ui/EmptyState";
import ConfirmDialog from "../../../components/ui/ConfirmDialog";
import { facultyApi, DESIGNATIONS, FACULTY_STATUSES } from "../../../api/facultyApi";
import { DEPARTMENTS } from "../../../api/studentApi";
import { downloadBlob } from "../../../api/studentApi";
import { useDebouncedValue } from "../../../hooks/useDebouncedValue";

const STATUS_LABELS = { active: "Active", on_leave: "On Leave", resigned: "Resigned" };
const STATUS_BADGE_VARIANT = { active: "active", on_leave: "graduated", resigned: "inactive" };

export default function FacultyList() {
  const [facultyList, setFacultyList] = useState([]);
  const [meta, setMeta] = useState({ page: 1, page_size: 10, total_items: 0, total_pages: 1 });
  const [isLoading, setIsLoading] = useState(true);
  const [isExporting, setIsExporting] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [search, setSearch] = useState("");
  const [department, setDepartment] = useState("");
  const [designation, setDesignation] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);

  const debouncedSearch = useDebouncedValue(search, 400);

  const queryParams = useMemo(
    () => ({
      page,
      page_size: 10,
      ...(debouncedSearch && { search: debouncedSearch }),
      ...(department && { department }),
      ...(designation && { designation }),
      ...(status && { status }),
    }),
    [page, debouncedSearch, department, designation, status]
  );

  const fetchFaculty = async () => {
    setIsLoading(true);
    try {
      const { data } = await facultyApi.list(queryParams);
      setFacultyList(data.items);
      setMeta(data.meta);
    } catch {
      toast.error("Could not load faculty");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchFaculty();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryParams]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, department, designation, status]);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await facultyApi.remove(deleteTarget.id);
      toast.success(`${deleteTarget.full_name} was removed`);
      setDeleteTarget(null);
      fetchFaculty();
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not delete faculty member");
    } finally {
      setIsDeleting(false);
    }
  };

  const handleExport = async (format) => {
    setIsExporting(format);
    try {
      const { page: _p, page_size: _ps, ...filterParams } = queryParams;
      const { data } =
        format === "pdf" ? await facultyApi.exportPdf(filterParams) : await facultyApi.exportExcel(filterParams);
      downloadBlob(data, format === "pdf" ? "faculty.pdf" : "faculty.xlsx");
    } catch {
      toast.error("Export failed");
    } finally {
      setIsExporting(null);
    }
  };

  const hasFilters = search || department || designation || status;

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <h2 className="font-display text-xl font-semibold text-navy-900 dark:text-white">Faculty</h2>
          <p className="text-sm text-navy-500 dark:text-navy-400 mt-1">
            {meta.total_items} faculty member{meta.total_items === 1 ? "" : "s"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" isLoading={isExporting === "pdf"} onClick={() => handleExport("pdf")}>
            <FileText className="w-4 h-4" /> PDF
          </Button>
          <Button variant="secondary" isLoading={isExporting === "excel"} onClick={() => handleExport("excel")}>
            <FileSpreadsheet className="w-4 h-4" /> Excel
          </Button>
          <Link to="/admin/faculty/new">
            <Button>
              <Plus className="w-4 h-4" /> Add Faculty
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
              placeholder="Search name, email, ID..."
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
          <Select value={designation} onChange={(e) => setDesignation(e.target.value)} placeholder="All designations">
            {DESIGNATIONS.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </Select>
          <Select value={status} onChange={(e) => setStatus(e.target.value)} placeholder="All statuses">
            {FACULTY_STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABELS[s]}
              </option>
            ))}
          </Select>
        </div>
      </Card>

      <Card className="!p-0 overflow-hidden">
        {isLoading ? (
          <Spinner label="Loading faculty..." />
        ) : facultyList.length === 0 ? (
          <EmptyState
            icon={Users}
            title={hasFilters ? "No faculty match your filters" : "No faculty yet"}
            message={
              hasFilters ? "Try adjusting your search or filters." : "Add your first faculty member to get started."
            }
            action={
              !hasFilters && (
                <Link to="/admin/faculty/new">
                  <Button>
                    <Plus className="w-4 h-4" /> Add Faculty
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
                    <th className="px-5 py-3 font-medium">Faculty</th>
                    <th className="px-5 py-3 font-medium">Employee ID</th>
                    <th className="px-5 py-3 font-medium">Department</th>
                    <th className="px-5 py-3 font-medium">Designation</th>
                    <th className="px-5 py-3 font-medium">Status</th>
                    <th className="px-5 py-3 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {facultyList.map((f) => (
                    <tr
                      key={f.id}
                      className="border-b border-navy-50 dark:border-navy-700/60 last:border-0 hover:bg-navy-50/50 dark:hover:bg-navy-700/20 transition-colors"
                    >
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          {f.photo_url ? (
                            <img
                              src={f.photo_url}
                              alt={f.full_name}
                              className="w-9 h-9 rounded-full object-cover shrink-0"
                            />
                          ) : (
                            <div className="w-9 h-9 rounded-full bg-navy-100 dark:bg-navy-700 text-navy-500 dark:text-navy-300 flex items-center justify-center text-xs font-semibold shrink-0">
                              {f.full_name
                                .split(" ")
                                .filter((p) => !["Dr.", "Prof."].includes(p))
                                .map((p) => p[0])
                                .slice(0, 2)
                                .join("")
                                .toUpperCase()}
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="font-medium text-navy-800 dark:text-navy-100 truncate">{f.full_name}</p>
                            <p className="text-xs text-navy-400 truncate">{f.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3 font-mono text-xs text-navy-600 dark:text-navy-300">
                        {f.employee_id}
                      </td>
                      <td className="px-5 py-3 text-navy-600 dark:text-navy-300">{f.department}</td>
                      <td className="px-5 py-3 text-navy-600 dark:text-navy-300">{f.designation}</td>
                      <td className="px-5 py-3">
                        <Badge variant={STATUS_BADGE_VARIANT[f.status]}>{STATUS_LABELS[f.status]}</Badge>
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <Link
                            to={`/admin/faculty/${f.id}/edit`}
                            className="w-8 h-8 flex items-center justify-center rounded-lg text-navy-500 hover:bg-navy-100 dark:hover:bg-navy-700 transition-colors"
                            aria-label={`Edit ${f.full_name}`}
                          >
                            <Pencil className="w-4 h-4" />
                          </Link>
                          <button
                            onClick={() => setDeleteTarget(f)}
                            className="w-8 h-8 flex items-center justify-center rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                            aria-label={`Delete ${f.full_name}`}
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
        title="Delete this faculty member?"
        message={`This will permanently remove ${deleteTarget?.full_name}'s record. This can't be undone.`}
        isLoading={isDeleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </motion.div>
  );
}
