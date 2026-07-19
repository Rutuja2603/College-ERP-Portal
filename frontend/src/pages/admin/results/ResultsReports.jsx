import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { toast } from "react-toastify";
import { Download, GraduationCap, Search } from "lucide-react";

import Card from "../../../components/ui/Card";
import Select from "../../../components/ui/Select";
import Button from "../../../components/ui/Button";
import Spinner from "../../../components/ui/Spinner";
import EmptyState from "../../../components/ui/EmptyState";
import { resultApi, GRADE_COLORS } from "../../../api/resultApi";
import { studentApi, downloadBlob } from "../../../api/studentApi";
import { useDebouncedValue } from "../../../hooks/useDebouncedValue";

export default function ResultsReports() {
  const [search, setSearch] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [semester, setSemester] = useState(1);
  const [report, setReport] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const debouncedSearch = useDebouncedValue(search, 350);

  useEffect(() => {
    if (!debouncedSearch) {
      setSearchResults([]);
      return;
    }
    studentApi.list({ page: 1, page_size: 8, search: debouncedSearch }).then(({ data }) => setSearchResults(data.items));
  }, [debouncedSearch]);

  useEffect(() => {
    if (!selectedStudent) {
      setReport(null);
      return;
    }
    setIsLoading(true);
    resultApi
      .semesterReport(selectedStudent.id, semester)
      .then(({ data }) => setReport(data))
      .catch(() => toast.error("Could not load report"))
      .finally(() => setIsLoading(false));
  }, [selectedStudent, semester]);

  const handleDownload = async () => {
    setIsDownloading(true);
    try {
      const { data } = await resultApi.marksheetPdf(selectedStudent.id, semester);
      downloadBlob(data, `marksheet_${selectedStudent.roll_number}_sem${semester}.pdf`);
    } catch {
      toast.error("Could not download marksheet");
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
      <div className="mb-6">
        <h2 className="font-display text-xl font-semibold text-navy-900 dark:text-white">Semester Reports</h2>
        <p className="text-sm text-navy-500 dark:text-navy-400 mt-1">
          Look up a student's semester results, SGPA, and download their marksheet.
        </p>
      </div>

      <Card className="mb-4 !p-4">
        <div className="grid sm:grid-cols-2 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-navy-400" />
            <input
              className="input-field pl-9"
              placeholder="Search student by name or roll number..."
              value={selectedStudent ? selectedStudent.full_name : search}
              onChange={(e) => {
                setSelectedStudent(null);
                setSearch(e.target.value);
              }}
            />
            {searchResults.length > 0 && !selectedStudent && (
              <div className="absolute z-10 mt-1 w-full border border-navy-100 dark:border-navy-700 rounded-lg bg-white dark:bg-navy-800 shadow-card max-h-56 overflow-y-auto">
                {searchResults.map((s) => (
                  <button
                    key={s.id}
                    className="w-full text-left px-4 py-2.5 hover:bg-navy-50 dark:hover:bg-navy-700/40 transition-colors"
                    onClick={() => {
                      setSelectedStudent(s);
                      setSearch("");
                      setSearchResults([]);
                    }}
                  >
                    <p className="text-sm font-medium text-navy-800 dark:text-navy-100">{s.full_name}</p>
                    <p className="text-xs text-navy-400">{s.roll_number} · {s.department}</p>
                  </button>
                ))}
              </div>
            )}
          </div>
          <Select value={semester} onChange={(e) => setSemester(Number(e.target.value))}>
            {Array.from({ length: 12 }, (_, i) => i + 1).map((s) => (
              <option key={s} value={s}>
                Semester {s}
              </option>
            ))}
          </Select>
        </div>
      </Card>

      {!selectedStudent ? (
        <EmptyState icon={GraduationCap} title="Search for a student" message="Find a student above to see their semester report." />
      ) : isLoading ? (
        <Spinner label="Loading report..." />
      ) : !report || report.results.length === 0 ? (
        <EmptyState icon={GraduationCap} title="No results for this semester" message="This student has no results recorded for the selected semester yet." />
      ) : (
        <Card className="!p-0 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-navy-100 dark:border-navy-700">
            <div>
              <p className="font-medium text-navy-800 dark:text-navy-100">{report.student_name}</p>
              <p className="text-xs text-navy-400 font-mono">{report.roll_number} · Semester {report.semester}</p>
            </div>
            <div className="flex items-center gap-4">
              <div className="text-right">
                <p className="text-xl font-display font-semibold text-navy-900 dark:text-white">{report.sgpa}</p>
                <p className="text-xs text-navy-400">SGPA</p>
              </div>
              <span
                className={`text-xs font-semibold uppercase px-3 py-1.5 rounded-md ${
                  report.overall_status === "pass"
                    ? "bg-green-50 text-green-700 dark:bg-green-900/20 dark:text-green-400"
                    : "bg-red-50 text-red-700 dark:bg-red-900/20 dark:text-red-400"
                }`}
              >
                {report.overall_status}
              </span>
              <Button variant="secondary" isLoading={isDownloading} onClick={handleDownload}>
                <Download className="w-4 h-4" /> Marksheet
              </Button>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-navy-100 dark:border-navy-700 text-left text-navy-500 dark:text-navy-400">
                  <th className="px-5 py-3 font-medium">Course</th>
                  <th className="px-5 py-3 font-medium text-center">Credits</th>
                  <th className="px-5 py-3 font-medium text-center">Marks</th>
                  <th className="px-5 py-3 font-medium text-center">Grade</th>
                  <th className="px-5 py-3 font-medium text-center">Grade Point</th>
                </tr>
              </thead>
              <tbody>
                {report.results.map((r) => (
                  <tr key={r.id} className="border-b border-navy-50 dark:border-navy-700/60 last:border-0">
                    <td className="px-5 py-3">
                      <p className="text-navy-800 dark:text-navy-100">{r.course_name}</p>
                      <p className="text-xs font-mono text-navy-400">{r.course_code}</p>
                    </td>
                    <td className="px-5 py-3 text-center text-navy-600 dark:text-navy-300">{r.credits}</td>
                    <td className="px-5 py-3 text-center text-navy-600 dark:text-navy-300">
                      {r.marks_obtained}/{r.max_marks}
                    </td>
                    <td className={`px-5 py-3 text-center font-semibold ${GRADE_COLORS[r.grade]}`}>{r.grade}</td>
                    <td className="px-5 py-3 text-center text-navy-600 dark:text-navy-300">{r.grade_point}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="px-5 py-3 border-t border-navy-100 dark:border-navy-700 text-sm text-navy-500 dark:text-navy-400">
            Total Credits: <span className="font-medium text-navy-700 dark:text-navy-200">{report.total_credits}</span>
          </div>
        </Card>
      )}
    </motion.div>
  );
}
